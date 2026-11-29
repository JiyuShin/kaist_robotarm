// ─────────────────────────────────────────────────────────────
// 두뇌 (웹앱 = 로봇의 머리)
// 보드에서 일어나는 일을 읽고, 로봇이 다음에 무엇을 할지 '스스로' 정한다.
//   - 지금 단계 읽어 내기 (사람이 버튼으로 바꾸지 않는다)
//   - 놓친 메모를 다시 가져오기
//   - 애매한 메모 하나 묻기
//   - 사람이 준 방향대로 다시 보기
//   - 가끔 사실만 말하기 ("메모가 느려졌어요")
//
// 중요한 UX 원칙: 사람은 이 화면을 '안 만져도' 된다.
// 화면의 버튼은 전부 선택 사항이고, 사람이 보드에서 하는 행동(붙이기, 옮기기)만으로도 흐름이 이어진다.
// ─────────────────────────────────────────────────────────────
import { fill } from "./scenario.js";

export function createBrain({ scenario, clock, bus }) {
  const S = scenario;
  const copy = S.copy.robot;
  const stageIds = S.stages.map((s) => s.id);
  const has = (id) => stageIds.includes(id);
  const idx = (id) => stageIds.indexOf(id);
  const expectedAt = (id) => S.stages.find((s) => s.id === id)?.expectedAt ?? Infinity;
  const dur = S.meta.durationSec;

  // 시나리오 길이에 맞춰 늘었다 줄었다 하는 기준 시간
  const NEGLECT_AGE = Math.max(12, dur * 0.12);   // 이만큼 아무도 안 보면 '놓친 메모'
  const BRING_COOLDOWN = Math.max(30, dur * 0.3); // 다시 가져오기 사이 간격
  const MAX_BRINGS = 2;
  const HOLD_AGE = Math.max(15, dur * 0.08);     // 보류함에 이만큼 있으면 '잊혀지는 중'
  const PLACE_WAIT = 20;                          // 어디에 붙일지 묻고 기다리는 시간

  let b;
  const resetInternal = () => {
    b = {
      seq: 0,
      lastTick: -1,
      brings: 0,
      lastBringAt: -Infinity,
      bring: null,          // { commandId, noteId, method }
      brought: new Set(),   // 이미 한 번 가져온 메모 (같은 메모를 또 가져오지 않는다)
      askDone: false,
      place: null,          // 보류함 메모 가져오기 { noteId, retrieveId, placeId, options, answer }
      placeCount: 0,
      lastPlaceAt: -Infinity,
      ask: null,            // { noteId, options, at }
      askedNoteId: null,
      suggested: false,
      slowingAt: -Infinity,
      aiQuietUntil: 0,
      ended: false,
      waitingTranscript: null,
    };
  };
  resetInternal();

  const id = (p) => `${p}-${++b.seq}`;
  const send = (to, type, data) => bus.onEvent({ from: "web", to, type, data });
  const say = (key, vars, ttl = 6) => {
    const tpl = copy[key];
    if (!tpl) return;
    send("ui", "utter", { key, text: fill(tpl, vars), ttl });
  };
  const sayText = (text, ttl = 7, key = "ai") => text && send("ui", "utter", { key, text, ttl });
  const request = (kind, input) => {
    const requestId = id("req");
    send("claude", "request", { requestId, kind, input });
    return requestId;
  };
  const command = (action, args) => {
    const commandId = id("cmd");
    send("agx", "command", { commandId, action, args });
    return commandId;
  };
  const pendingAI = (kind) => Object.values(bus.state.pending).some((p) => p.kind === "request" && p.ai === kind);

  // ── 메시지에 반응하기 ──
  bus.listen((m, st) => {
    if (bus.replaying) return;
    const d = m.data ?? {};

    if (m.type === "response") onResponse(d, st);
    if (m.type === "result" && b.place) onPlaceResult(d, st);
    if (m.type === "result") onResult(d, st);

    if (m.type === "contact" && d.pushed) say("pushed", {}, 4);

    if (m.type === "decision" && b.place && d.noteId === b.place.noteId && d.choice === "placed") {
      b.place.answer = { self: true };
      say("placedBy", {}, 5);
    }
    if (m.type === "decision" && b.bring && d.noteId === b.bring.noteId) {
      b.bring.decided = d.choice;
      say(d.choice === "placed" ? "placed" : "held", {}, 5);
    }

    // 사람이 묶음에 메모를 옮겼다 → 로봇이 물어본 메모라면, 사람의 선택을 그대로 받아들인다
    if (m.type === "boardChange" && d.change === "moved" && d.noteId === b.askedNoteId && d.toClusterId) {
      const c = st.clusters[d.toClusterId];
      closeAsk();
      b.askedNoteId = null;
      say("accepted", { note: st.notes[d.noteId].text, a: c?.label ?? "" }, 6);
    }

    // 말하기 버튼을 뗐다 → 받아쓰기 요청
    if (m.type === "voice" && d.phase === "end") {
      b.waitingTranscript = request("transcribe", { durationSec: d.durationSec });
    }

    // 사람이 로봇에게 말했다
    if (m.type === "say" && m.from === "human") onSay(d, st);
  });

  function onSay(d, st) {
    const text = (d.text || "").toLowerCase();
    // 보류함 메모를 어디에 붙일지 답한 경우 (화면 선택지)
    if (d.answer && b.place && d.answer.noteId === b.place.noteId && !b.place.answer) {
      answerPlace(d.answer.clusterId, st);
      return;
    }
    // 화면의 선택지를 눌러 답한 경우
    if (d.answer && b.ask) {
      const c = st.clusters[d.answer.clusterId];
      closeAsk();
      say("accepted", { note: st.notes[d.answer.noteId].text, a: c?.label ?? "" }, 6);
      return;
    }
    // 사람이 말을 시작하면 질문은 조용히 접는다 (사람이 우선)
    if (b.ask) closeAsk();

    // "놓친 거 있어?" → 놓친 메모 찾기
    const missWords = S.ai.pickNeglected.match ?? [];
    if (missWords.some((w) => text.includes(w.toLowerCase()))) {
      if (!b.bring) askNeglected(st, true);
      return;
    }
    // 묶음이 있으면 → 그 방향대로 다시 보기
    const clusterIds = Object.keys(st.clusters).filter((k) => st.clusters[k].noteIds.length);
    if (clusterIds.length) request("readDirection", { text: d.text, clusterIds });
    else request("suggestCriterion", { clusters: [] });
  }

  function onResponse(d, st) {
    if (!d.ok || !d.output) {
      if (d.kind === "pickNeglected" || d.kind === "askAmbiguous") send("ui", "focus", { mode: null });
      return;
    }
    const o = d.output;
    switch (d.kind) {
      case "pickNeglected": {
        if (b.bring || b.ended) return;
        startBringBack(o.noteId, o.line, st);
        break;
      }
      case "askAmbiguous": {
        if (b.bring || b.ended) return;
        b.ask = { noteId: o.noteId, options: o.options, at: clock.now() };
        b.askedNoteId = o.noteId;
        send("ui", "focus", { mode: "ask", noteId: o.noteId, question: o.question, options: o.options });
        break;
      }
      case "suggestCriterion":
        sayText(o.line, 8, "suggest");
        break;
      case "askPlacement": {
        if (b.bring || b.ended || b.place) return;
        startPlace(o, st);
        break;
      }
      case "readDirection": {
        send("ui", "focus", { mode: "direction", criterion: o.criterion, order: o.order, line: o.line });
        command("lookAt", { arm: "upper", clusterIds: o.order });
        break;
      }
      case "transcribe":
        if (d.requestId !== b.waitingTranscript) return;
        b.waitingTranscript = null;
        bus.onEvent({ from: "human", to: "web", type: "say", data: { text: o.text, via: "voice" } });
        break;
    }
  }

  function onResult(d, st) {
    // 다시 가져오기가 끝났거나 실패
    if (b.bring && d.commandId === b.bring.commandId) {
      const bring = b.bring;
      b.bring = null;
      b.lastBringAt = clock.now();
      send("ui", "focus", { mode: null });
      if (d.ok) {
        if (!bring.decided) say("held", {}, 4);
        return;
      }
      if (d.error === "paperOut") {
        // 종이가 없으면 빛으로 비추기로 바꿔서 바로 다시
        say("paperOut", {}, 4);
        b.paperOut = true;
        startBringBack(bring.noteId, bring.line, st, "highlight");
      } else if (d.error === "busy") {
        say("busy", {}, 4);
        b.lastBringAt = clock.now() - BRING_COOLDOWN + 8; // 8초 뒤 다시 시도
      } else if (d.error === "pushed") {
        // 밀렸다는 말은 contact에서 이미 했다
      } else if (d.error !== "personBelow") {
        say("failed", {}, 5);
      }
      return;
    }
    // 방향대로 다시 보기가 끝남
    if (st.focus?.mode === "direction" && !Object.values(st.pending).some((p) => p.action === "lookAt")) {
      clock.after(3, () => { if (bus.state.focus?.mode === "direction") send("ui", "focus", { mode: null }); });
    }
  }

  // ── 보류함 메모: 떼어 와서 어디에 붙일지 묻기 ──
  const HOLD_KEY = "__hold";
  function startPlace(o, st) {
    const note = st.notes[o.noteId];
    if (!note) return;
    const people = [...st.attention].reverse().find((a) => clock.now() - a.t < 60);
    const to = { x: people?.x ?? S.board.widthMm / 2, y: note.y };
    const arm = S.board.arms.find((a) => to.y >= a.yRange[0] && to.y <= a.yRange[1])?.id ?? S.board.arms[0].id;
    const retrieveId = command("retrieve", { noteId: o.noteId, to, holdSec: PLACE_WAIT });
    b.place = { noteId: o.noteId, retrieveId, placeId: null, options: o.options, answer: null };
    b.placeCount++;
    send("ui", "focus", { mode: "place", noteId: o.noteId, line: o.line, question: o.question, options: o.options, arm, waitSec: PLACE_WAIT });
  }
  // 사람이 고른 곳으로 (묶음 / 다시 보류함)
  function answerPlace(clusterId, st) {
    const p = b.place;
    const note = st.notes[p.noteId];
    const c = st.clusters[clusterId];
    if (c) {
      p.answer = { clusterId };
      p.placeId = command("place", { noteId: p.noteId, to: { x: c.x ?? note.x, y: note.y }, toClusterId: clusterId });
      say("placingTo", { note: note.text, a: c.label }, 6);
      send("ui", "focus", { ...st.focus, mode: "place", target: { clusterId, label: c.label } });
    } else {
      p.answer = { hold: true };
      putBackOnHold(st, "backOnHold");
    }
  }
  function putBackOnHold(st, key) {
    const p = b.place;
    const h = S.board.holdArea;
    const note = st.notes[p.noteId];
    p.placeId = command("place", { noteId: p.noteId, to: { x: h.x + h.w / 2, y: note.y }, toHold: true });
    say(key, { note: note.text }, 6);
    send("ui", "focus", { ...st.focus, mode: "place", target: { hold: true } });
  }
  function onPlaceResult(d, st) {
    const p = b.place;
    if (d.commandId === p.retrieveId) {
      if (!d.ok) {
        // 떼어 오다 실패: 들고 있으면 돌려놓고, 아니면 그냥 접기
        if (st.notes[p.noteId]?.carried && !p.placeId) putBackOnHold(st, "backOnHold");
        else { b.place = null; b.lastPlaceAt = clock.now(); send("ui", "focus", { mode: null }); if (d.error !== "pushed" && d.error !== "personBelow") say("failed", {}, 4); }
        return;
      }
      if (p.answer?.self) { b.place = null; b.lastPlaceAt = clock.now(); send("ui", "focus", { mode: null }); return; }
      // 기다려도 답이 없었다 → 조용히 다시 보류함으로
      if (!p.answer) { p.answer = { timeout: true }; putBackOnHold(st, "backOnHold"); }
      return;
    }
    if (d.commandId === p.placeId) {
      b.place = null;
      b.lastPlaceAt = clock.now();
      clock.after(2.5, () => { if (bus.state.focus?.mode === "place") send("ui", "focus", { mode: null }); });
    }
  }
  function maybePlace(st, t) {
    if (!S.board.holdArea || !S.ai.askPlacement || b.place || b.placeCount >= 1) return;
    const clusters = Object.values(st.clusters).filter((c) => c.noteIds.length);
    if (clusters.length < 2 || pendingAI("askPlacement")) return;
    const lastCluster = Math.max(...clusters.map((c) => c.createdAt));
    const lastSayAt = st.lastSay?.t ?? -Infinity;
    if (t - lastCluster < 20 || t - lastSayAt < 12 || t - b.lastPlaceAt < 30) return;
    const held = Object.values(st.notes)
      .filter((n) => n.onBoard && n.held && !n.carried && !st.broughtBack.includes(n.id))
      .filter((n) => t - Math.max(n.lastTouchedAt ?? 0, n.lastSeenAt ?? 0) > HOLD_AGE)
      .sort((a, c) => (a.lastTouchedAt ?? 0) - (c.lastTouchedAt ?? 0));
    if (!held.length) return;
    request("askPlacement", {
      note: { noteId: held[0].id, text: held[0].text },
      clusters: clusters.map((c) => ({ id: c.id, label: c.label })),
    });
  }

  function startBringBack(noteId, line, st, forceMethod) {
    const note = st.notes[noteId];
    if (!note) return;
    const method = forceMethod ?? (b.paperOut ? "highlight" : S.meta.options.bringBackMethod);
    // 출력한 메모는 사람들이 모여 있는 곳 앞으로, 비추기는 메모 자리에서
    const people = [...st.attention].reverse().find((a) => clock.now() - a.t < 60);
    const to = method === "reprint" && people
      ? { x: people.x, y: note.y }
      : { x: note.x, y: note.y };
    const commandId = command("bringBack", { noteId, method, to, holdSec: S.robot.holdSecDefault });
    // 어느 팔이 갈지 (메모 높이로 정해진다) — 화면이 그 팔을 따라 빛을 옮긴다
    const arm = S.board.arms.find((a) => to.y >= a.yRange[0] && to.y <= a.yRange[1])?.id ?? S.board.arms[0].id;
    b.bring = { commandId, noteId, method, line };
    if (!forceMethod) b.brings++;
    b.brought.add(noteId);
    send("ui", "focus", { mode: "offer", noteId, method, line, arm });
  }

  function askNeglected(st, asked = false) {
    const candidates = Object.values(st.notes)
      .filter((n) => n.onBoard && !b.brought.has(n.id))
      .map((n) => ({ noteId: n.id, text: n.text, addedAt: n.addedAt, lastSeenAt: n.lastSeenAt, lastLookedAt: n.lastLookedAt, lastTouchedAt: n.lastTouchedAt }))
      .filter((c) => asked || clock.now() - Math.max(c.addedAt ?? 0, c.lastSeenAt ?? 0, c.lastLookedAt ?? 0, c.lastTouchedAt ?? 0) >= NEGLECT_AGE);
    if (!candidates.length) return;
    request("pickNeglected", { candidates });
    send("ui", "focus", { mode: "thinking", for: "pickNeglected" });
  }

  function closeAsk() {
    b.ask = null;
    if (bus.state.focus?.mode === "ask") send("ui", "focus", { mode: null });
  }

  // ── 단계 읽어 내기 ──
  function inferStage(st, t) {
    const onBoard = Object.values(st.notes).filter((n) => n.onBoard).length;
    const clusters = Object.keys(st.clusters).length;
    let target = stageIds[0];
    if (onBoard > 0 && has("write")) target = "write";
    const crowd = st.attention.some((a) => a.people >= 3);
    const quiet = st.lastAddedAt != null && t - st.lastAddedAt > 20;
    if (has("follow") && (crowd || (onBoard >= 3 && quiet && t >= expectedAt("follow")))) target = "follow";
    if (has("bringBack") && (b.bring || b.brings > 0) && idx(target) < idx("bringBack")) target = "bringBack";
    if (has("synthesis") && clusters > 0) target = "synthesis";
    if (has("nextRound") && clusters > 0 && (t >= expectedAt("nextRound") || b.ended)) target = "nextRound";
    return target;
  }

  // ── 0.5초마다 상황 보기 ──
  function tick() {
    if (bus.replaying) return;
    const t = clock.now();
    if (t - b.lastTick < 0.5) return;
    b.lastTick = t;
    const st = bus.state;

    // 1) 단계: 앞으로만 간다 (놓친 메모 가져오기는 어느 단계에서든 일어날 수 있다)
    const next = inferStage(st, t);
    if (next && idx(next) > idx(st.stage)) send("ui", "stage", { id: next });

    // 2) AI가 답하지 않음 → 조용히 접고 하던 일로
    for (const [rid, p] of Object.entries(st.pending)) {
      if (p.kind !== "request") continue;
      if (t - p.at > S.aiDelay.maxSec + 3) {
        bus.onEvent({ from: "web", to: "web", type: "expire", data: { id: rid, reason: "aiTimeout" } });
        // 사람이 이미 다른 걸로 넘어갔으면 굳이 말하지 않는다
        if (p.ai !== "transcribe" && (!st.focus || st.focus.mode === "thinking")) say("noAnswer", {}, 4);
        if (st.focus?.mode === "thinking") send("ui", "focus", { mode: null });
        if (rid === b.waitingTranscript) b.waitingTranscript = null;
        b.aiQuietUntil = t + 10;
      }
    }
    // 로봇 명령이 너무 오래 끝나지 않음 (연결 끊김 등)
    for (const [cid, p] of Object.entries(st.pending)) {
      if (p.kind === "command" && t - p.at > 60) {
        bus.onEvent({ from: "web", to: "web", type: "expire", data: { id: cid, reason: "robotTimeout" } });
        if (b.bring?.commandId === cid) { b.bring = null; send("ui", "focus", { mode: null }); say("failed", {}, 4); }
      }
    }

    // 3) 세션 끝 → 쉬는 자리로
    if (!b.ended && t >= dur + 5) {
      b.ended = true;
      if (b.ask) closeAsk();
      b.place = null;
      command("home", {});
      say("home", {}, 999);
      send("ui", "end", {});
      if (has("nextRound") && st.stage !== "nextRound") send("ui", "stage", { id: "nextRound" });
      return;
    }
    if (b.ended) return;

    const aiBusy = Object.values(st.pending).some((p) => p.kind === "request"); // AI가 무언가 생각 중이면 다른 일을 겹쳐 시작하지 않는다
    const busyFace = b.bring || b.ask || b.place || st.focus || aiBusy;
    const someoneBelow = Object.values(st.arms).some((a) => a.personBelow);
    const onBoard = Object.values(st.notes).filter((n) => n.onBoard);
    const clusters = Object.values(st.clusters);

    // 4) 사실만 말하기: 메모가 붙는 속도가 느려졌다
    if (st.stage === "write" && onBoard.length >= 4 && st.lastAddedAt != null && t - st.lastAddedAt > 12 && t - b.slowingAt > 60 && !busyFace) {
      b.slowingAt = t;
      say("slowing", {}, 5);
    }

    if (someoneBelow || t < b.aiQuietUntil) return;

    // 5) 놓친 메모 다시 가져오기
    // 스스로 가져오는 건 '읽고 따라보기 ~ 놓친 메모' 단계에서만 (묶는 중엔 끼어들지 않는다).
    // 사람이 "놓친 거 있어?"라고 물으면 어느 단계에서든 가져온다.
    const groupingSoon = has("synthesis") && t > expectedAt("synthesis") - 10;
    const followStarted = (idx(st.stage) >= idx("follow") || t >= expectedAt("bringBack")) && !Object.keys(st.clusters).length && !groupingSoon;
    if (followStarted && !busyFace && b.brings < MAX_BRINGS && t - b.lastBringAt > BRING_COOLDOWN && !pendingAI("pickNeglected")) {
      const lastCluster = Math.max(-Infinity, ...clusters.map((c) => c.createdAt));
      if (t - lastCluster > 15) askNeglected(st); // 사람이 막 묶는 중이면 끼어들지 않는다
    }

    // 6) 애매한 메모 하나 묻기 (묶음이 두 개 이상 생긴 뒤 한 번)
    if (!b.askDone && !busyFace && clusters.length >= 2 && !pendingAI("askAmbiguous")) {
      const lastCluster = Math.max(...clusters.map((c) => c.createdAt));
      if (t - lastCluster > 4) {
        b.askDone = true;
        request("askAmbiguous", {
          notes: onBoard.filter((n) => !n.clusterId).map((n) => ({ noteId: n.id, text: n.text })),
          clusters: clusters.map((c) => ({ id: c.id, label: c.label })),
        });
      }
    }
    // 질문은 오래 붙잡지 않는다
    if (b.ask && t - b.ask.at > 18) {
      closeAsk();
      say("letGo", {}, 4);
    }

    // 7) 보류함에서 잊혀지는 메모를 떼어 와 어디에 붙일지 묻기 (묶음이 생긴 뒤, 조용할 때)
    if (!busyFace) maybePlace(st, t);

    // 8) 묶는 기준 가볍게 제안 (사람들이 한동안 조용할 때 한 번)
    const lastSayAt = st.lastSay?.t ?? -Infinity;
    if (!b.suggested && !busyFace && clusters.length >= 2 && t - Math.max(...clusters.map((c) => c.createdAt)) > 30 && t - lastSayAt > 30) {
      b.suggested = true;
      request("suggestCriterion", { clusters: clusters.map((c) => ({ id: c.id, label: c.label })) });
    }
  }

  // 시간을 건너뛴 뒤: 건너뛴 구간에서 이미 지나갔을 '한 번만 하는 행동'은 한 것으로 친다
  function afterSeek(st) {
    if (Object.keys(st.clusters).length >= 2) { b.askDone = true; b.suggested = true; }
  }

  return { tick, reset: resetInternal, afterSeek };
}
