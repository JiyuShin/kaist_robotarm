// ─────────────────────────────────────────────────────────────
// MockAI — 가짜 AI (진짜 작품에서는 Claude API 자리)
// 시나리오의 "ai" 칸에 써 둔 재료로, 1~3초 뒤에 AI가 답한 것처럼 돌려준다.
// 가끔은 아예 답하지 않는다 (aiDelay.timeoutChance).
//
//   - 들어오는 것: { to: "claude", type: "request", data: { requestId, kind, input } }
//   - 나가는 것:   { from: "claude", type: "response", data: { requestId, kind, ok, output } }
//
// 나중에 진짜 AI와 연결할 때는 이 파일만 바꿔 끼우면 된다.
// ─────────────────────────────────────────────────────────────
import { fill, pick } from "../scenario.js";

// chaos.on 이 false면 무작위로 답을 안 하는 일은 없다 (장면 모드 데모용). 촬영 패널의 'AI won't answer'는 언제나 동작.
export function createMockAI({ scenario, clock, bus, chaos = { on: true } }) {
  const A = scenario.ai;
  const D = scenario.aiDelay;
  let gen = 0;
  let silentNext = false; // 촬영 패널: 다음 요청에 답하지 않기

  function receive(msg) {
    if (msg.type === "simulate" && msg.data.event === "aiSilent") { silentNext = true; return; }
    if (msg.type !== "request") return;
    const { requestId, kind, input } = msg.data;

    // 응답 없음 (네트워크가 끊기거나 AI가 멈춘 상황)
    if (silentNext || (chaos.on && Math.random() < D.timeoutChance)) { silentNext = false; return; }

    const myGen = gen;
    const delay = D.minSec + Math.random() * (D.maxSec - D.minSec);
    clock.after(delay, () => {
      if (myGen !== gen) return;
      let output = null;
      try { output = answer(kind, input); } catch (e) { output = null; }
      bus.onEvent({ from: "claude", to: "web", type: "response", data: { requestId, kind, ok: !!output, output } });
    });
  }

  function answer(kind, input) {
    switch (kind) {
      // 놓친 메모 고르기: 한 번도 안 읽힌 메모 → 마지막으로 읽히거나 만져진 지 가장 오래된 메모
      case "pickNeglected": {
        const c = [...input.candidates].sort((a, b) => lastTime(a) - lastTime(b))[0];
        if (!c) return null;
        return { noteId: c.noteId, line: fill(pick(A.pickNeglected.lines), { note: c.text }) };
      }
      // 애매한 메모 하나 묻기
      case "askAmbiguous": {
        const free = new Set(input.notes.map((n) => n.noteId));
        const labels = Object.fromEntries(input.clusters.map((c) => [c.id, c.label]));
        const options = A.askAmbiguous.candidates.filter((c) => free.has(c.noteId) && c.options.every((k) => labels[k]));
        const c = pick(options);
        if (!c) return null;
        const text = input.notes.find((n) => n.noteId === c.noteId).text;
        return {
          noteId: c.noteId,
          question: fill(pick(A.askAmbiguous.questions), { note: text, a: labels[c.options[0]], b: labels[c.options[1]] }),
          options: c.options,
        };
      }
      // 보류함 메모: 어디에 붙일지 묻기 (선택지는 지금 있는 묶음들)
      case "askPlacement": {
        const A2 = A.askPlacement;
        const text = input.note.text;
        return {
          noteId: input.note.noteId,
          line: fill(pick(A2.lines), { note: text }),
          question: fill(pick(A2.questions), { note: text }),
          options: input.clusters.map((c) => c.id),
        };
      }
      // 묶는 기준 제안 (가볍게)
      case "suggestCriterion": {
        const c = pick(A.suggestCriterion.criteria);
        return c ? { criterion: c.criterion, line: c.line } : null;
      }
      // 사람이 준 방향 읽기
      case "readDirection": {
        const text = (input.text || "").toLowerCase();
        const rule = A.readDirection.rules.find((r) => r.match.some((w) => text.includes(w.toLowerCase())));
        if (!rule) return { criterion: null, order: input.clusterIds, line: A.readDirection.fallback.line };
        const order = rule.order.filter((k) => input.clusterIds.includes(k));
        return { criterion: rule.criterion, order: order.length ? order : input.clusterIds, line: rule.line };
      }
      // 말하기 버튼: 들은 말을 글로 (가짜 받아쓰기)
      case "transcribe": {
        const text = pick(A.transcribe?.samples);
        return text ? { text } : null;
      }
    }
    return null;
  }

  const lastTime = (c) => {
    const ts = [c.lastSeenAt, c.lastLookedAt, c.lastTouchedAt].filter((x) => x != null);
    // 한 번도 안 읽힌 메모는 가장 먼저
    return c.lastSeenAt == null ? -1e9 + (c.addedAt ?? 0) : Math.max(...ts);
  };

  return {
    receive,
    reset() { gen++; silentNext = false; },
  };
}
