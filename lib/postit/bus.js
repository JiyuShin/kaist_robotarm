// 이벤트 버스 + 앱 상태
// 규칙: 모든 메시지는 onEvent(message) 한 곳을 지난다.
//   1) 기록(log)에 남기고
//   2) 상태(state)를 바꾸고
//   3) 듣고 있는 쪽(두뇌, 가짜 로봇)에게 알려 주고
//   4) 받는 쪽(to)이 agx / claude 이면 그쪽으로 배달한다
//   5) 화면은 바뀐 상태만 다시 읽는다
//
// 메시지 모양: { t, from, to, type, data }  — GUIDE.md 4장

export function createBus({ scenario, clock }) {
  const listeners = new Set(); // 메시지를 듣는 쪽 (두뇌, MockRobot 등)
  const views = new Set();     // 상태가 바뀌면 다시 그리는 쪽 (화면)
  const routes = {};           // to → 배달 함수 ("agx" → MockRobot, "claude" → MockAI)
  const queue = [];
  let draining = false;
  let state = initialState(scenario);

  // 점프(seek)할 때 과거 메시지를 한꺼번에 다시 흘려보내는 중인지.
  // 이때는 두뇌가 새 행동을 시작하지 않는다.
  let replaying = false;

  function onEvent(msg) {
    queue.push({ ...msg, t: round(msg.t ?? clock.now()) });
    if (draining) return; // 메시지 처리 중에 생긴 메시지는 줄을 서서 차례로
    draining = true;
    while (queue.length) {
      const m = queue.shift();
      state.log.push(m);
      if (state.log.length > 400) state.log.shift();
      reduce(state, m, scenario);
      for (const l of listeners) l(m, state);
      const deliver = routes[m.to];
      if (deliver && !replaying) deliver(m);
    }
    draining = false;
    for (const v of views) v(state);
  }

  return {
    onEvent,
    get state() { return state; },
    get replaying() { return replaying; },
    setReplaying(v) { replaying = v; },
    listen(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    subscribe(fn) { views.add(fn); fn(state); return () => views.delete(fn); },
    route(to, fn) { routes[to] = fn; },
    reset() {
      queue.length = 0;
      state = initialState(scenario);
      for (const v of views) v(state);
    },
    // 화면이 시간에 따라 바뀌는 부분(카운트다운 등)을 위해 강제로 다시 그리기
    refresh() { for (const v of views) v(state); },
  };
}

const round = (t) => Math.round(t * 10) / 10;

function initialState(scenario) {
  const notes = {};
  for (const n of scenario.notes) {
    notes[n.id] = {
      ...n,
      onBoard: false,
      addedAt: null,
      lastSeenAt: null,    // 손목 카메라가 마지막으로 읽은 시각
      lastLookedAt: null,  // 사람들이 그 근처를 마지막으로 본 시각
      lastTouchedAt: null, // 사람이 마지막으로 붙이거나 옮긴 시각
      readCount: 0,
      clusterId: null,
      held: false,         // 보류함에 있는지
      carried: false,      // 로봇 팔이 들고 있는지
    };
  }
  const arms = {};
  for (const a of scenario.board.arms) {
    arms[a.id] = { id: a.id, state: "idle", x: a.home.x, y: a.home.y, since: 0, personNear: false, personBelow: false, pushedAt: null };
  }
  return {
    notes,
    clusters: {},       // 사람이 만든 묶음
    arms,               // 팔 상태
    attention: [],      // 사람들이 모인 곳
    stage: scenario.stages[0]?.id ?? null, // 현재 단계 (두뇌가 읽어 내서 알려 줌)
    pending: {},        // 기다리는 명령 / AI 요청
    focus: null,        // 지금 로봇이 하고 있는 '큰 일' (offer / ask / direction)
    utter: null,        // 로봇이 방금 한 말
    lastSeen: null,
    lastSay: null,
    lastAddedAt: null,
    broughtBack: [],    // 로봇이 다시 가져온 메모들 (마지막 화면에 나옴)
    holdArea: scenario.board.holdArea ?? null, // 보드의 보류함 영역 { x, y, w, h } (mm)
    listening: false,   // 말하기 버튼을 누르고 있는지
    ended: false,
    log: [],            // 모든 메시지 기록
  };
}

// 메시지 하나가 상태를 어떻게 바꾸는지
function reduce(s, m, scenario) {
  const d = m.data ?? {};
  const note = d.noteId ? s.notes[d.noteId] : null;

  switch (m.type) {
    // ── 로봇(AGX) → 앱 ──
    case "status": {
      const a = s.arms[d.arm];
      if (!a) break;
      if (a.state !== d.state) a.since = m.t;
      Object.assign(a, { state: d.state, x: d.x ?? a.x, y: d.y ?? a.y });
      break;
    }
    case "seen":
      if (note) {
        note.lastSeenAt = m.t;
        note.readCount++;
        s.lastSeen = { noteId: d.noteId, arm: d.arm, t: m.t };
      }
      break;
    case "detect": {
      const a = s.arms[d.arm];
      if (a) { a.personNear = !!d.person; a.personBelow = !!d.below; }
      break;
    }
    case "contact": {
      const a = s.arms[d.arm];
      if (a && d.pushed) a.pushedAt = m.t;
      break;
    }
    case "attention": {
      s.attention.push({ ...d, t: m.t });
      if (s.attention.length > 20) s.attention.shift();
      // 사람들이 본 곳 근처 메모는 '누가 본 메모'로 친다
      for (const n of Object.values(s.notes)) {
        if (n.onBoard && Math.hypot(n.x - d.x, n.y - d.y) < 300) n.lastLookedAt = m.t;
      }
      break;
    }
    case "boardChange":
      if (d.change === "added" && note) {
        Object.assign(note, { onBoard: true, x: d.x ?? note.x, y: d.y ?? note.y, addedAt: m.t, lastTouchedAt: m.t });
        note.held = inHold(s, note.x, note.y);
        s.lastAddedAt = m.t;
      } else if (d.change === "moved" && note) {
        Object.assign(note, { x: d.x ?? note.x, y: d.y ?? note.y, lastTouchedAt: m.t, carried: false });
        if (d.toHold) {
          // 보류함으로: 묶음에서 빠지고 보류함 안 자리로
          setCluster(s, note, null);
          note.held = true;
          if (d.x == null) Object.assign(note, holdSlot(s, note.id));
          layoutClusters(s, scenario);
        } else if (d.toClusterId) {
          note.held = false;
          setCluster(s, note, d.toClusterId); layoutClusters(s, scenario);
        } else note.held = inHold(s, note.x, note.y);
        s.lastMove = { noteId: d.noteId, toClusterId: d.toClusterId, toHold: !!d.toHold, t: m.t };
      } else if (d.change === "lifted" && note) {
        // 로봇 팔이 메모를 떼어 들었다 (보드 카메라가 본 것)
        Object.assign(note, { carried: true, lastTouchedAt: m.t });
      } else if (d.change === "cluster") {
        s.clusters[d.clusterId] = { id: d.clusterId, label: d.label, noteIds: [], createdAt: m.t };
        for (const id of d.noteIds) if (s.notes[id]) setCluster(s, s.notes[id], d.clusterId);
        layoutClusters(s, scenario);
      } else if (d.change === "removed" && note) {
        // (촬영 패널의 '보드 비우기'용) 메모가 떼어짐
        setCluster(s, note, null);
        Object.assign(note, { onBoard: false });
        layoutClusters(s, scenario);
      }
      break;

    // ── 사람 → 앱 ──
    case "say":
      s.lastSay = { text: d.text, t: m.t, via: d.via };
      break;
    case "decision":
      if (note) note.lastTouchedAt = m.t;
      s.lastDecision = { ...d, t: m.t };
      break;
    case "voice":
      s.listening = d.phase === "start";
      break;

    // ── 앱 → 로봇 / AI, 그리고 답 ──
    case "command":
      s.pending[d.commandId] = { kind: "command", action: d.action, args: d.args, at: m.t };
      if (d.action === "bringBack" && !s.broughtBack.includes(d.args.noteId)) s.broughtBack.push(d.args.noteId);
      break;
    case "result":
      delete s.pending[d.commandId];
      break;
    case "request":
      s.pending[d.requestId] = { kind: "request", ai: d.kind, at: m.t };
      break;
    case "response":
      delete s.pending[d.requestId];
      break;
    case "expire":
      delete s.pending[d.id];
      break;

    // ── 앱(두뇌) → 화면 ──
    case "stage":
      s.stage = d.id;
      break;
    case "focus":
      s.focus = d.mode ? { ...d, at: m.t } : null;
      break;
    case "utter":
      s.utter = { ...d, at: m.t };
      break;
    case "end":
      s.ended = true;
      break;
  }
}

function setCluster(s, note, clusterId) {
  if (note.clusterId && s.clusters[note.clusterId]) {
    const c = s.clusters[note.clusterId];
    c.noteIds = c.noteIds.filter((id) => id !== note.id);
  }
  note.clusterId = clusterId;
  if (clusterId && s.clusters[clusterId]) s.clusters[clusterId].noteIds.push(note.id);
}

// 사람이 메모를 묶으면 보드 위에서 실제로 한곳에 모인다.
// 시나리오에는 묶은 뒤의 위치가 없어서, 묶음 순서대로 보드를 나눠 자리를 정해 준다.
function layoutClusters(s, scenario) {
  const W = scenario.board.widthMm, H = scenario.board.heightMm;
  const order = [];
  for (const e of scenario.background) {
    const id = e.type === "boardChange" && (e.data.clusterId ?? e.data.toClusterId);
    if (id && !order.includes(id)) order.push(id);
  }
  for (const id of Object.keys(s.clusters)) if (!order.includes(id)) order.push(id);
  const n = Math.max(order.length, 1);
  order.forEach((id, i) => {
    const c = s.clusters[id];
    if (!c) return;
    const cx = (W * (i + 0.5)) / n, cy = H * 0.5;
    const cols = 2, rows = Math.ceil(c.noteIds.length / cols);
    const gap = Math.min(170, H / (rows + 1));
    c.noteIds.forEach((nid, k) => {
      const note = s.notes[nid];
      note.x = Math.round(cx + ((k % cols) - 0.5) * 170);
      note.y = Math.round(cy + (Math.floor(k / cols) - (rows - 1) / 2) * gap);
    });
    c.x = cx; c.y = cy;
  });
}

// 보류함 안에 있는지
function inHold(s, x, y) {
  const h = s.holdArea;
  return !!h && x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h;
}
// 보류함 안의 빈자리 (id에 따라 조금씩 다른 곳)
function holdSlot(s, id) {
  const h = s.holdArea;
  if (!h) return {};
  const k = [...id].reduce((a, c) => a + c.charCodeAt(0), 0);
  return { x: Math.round(h.x + h.w * (0.3 + 0.4 * ((k % 5) / 4))), y: Math.round(h.y + h.h * (0.25 + 0.5 * ((k % 3) / 2))) };
}
