// 장면 넘기기 (플레이어)
// 세션을 '장면(step)' 단위로 나눠서, 한 장면이 끝나면 멈추고 다음 버튼을 기다린다.
// 장면 목록은 시나리오의 "steps" 칸에서 온다 (없으면 stages로 만든다).
//   { id, at: 시작 시각, until: 멈출 시각, action: 다음으로 넘어가는 모의 행동(영문, 화면), desc: 상황 설명(국문, 패널) }
//
// 두 가지 모드
//   step  장면마다 멈춘다 (메인 링크 기본)
//   auto  멈추지 않고 끝까지 흐른다 (패널의 ▶)
//
// 장면 안에서 로봇이 사람의 반응을 기다리면 (메모를 내밀거나 질문할 때) 거기서도 멈춘다.
// 사람이 화면에서 무언가 하면 잠깐 다시 흘러서 로봇이 답할 시간을 준다.

export function createStepper({ scenario, clock, bus, seek }) {
  const steps = scenario.steps?.length
    ? scenario.steps
    : scenario.stages.map((s, i, all) => ({ id: s.id, at: s.expectedAt, until: all[i + 1]?.expectedAt ?? scenario.meta.durationSec, action: scenario.copy.stages[all[i + 1]?.id] ?? "", desc: s.id }));

  const listeners = new Set();
  const p = {
    steps,
    index: 0,
    mode: "step",
    waiting: null,   // "next" (장면 끝, 다음 버튼 기다림) | "human" (로봇이 사람 반응 기다림) | null
    hidePill: false,
    graceUntil: 0,
  };
  const changed = () => listeners.forEach((fn) => fn(p));

  // 사람이 무언가 하면 잠깐 흐르게
  bus.listen((m) => {
    // 사람의 행동, 또는 모의로 일으킨 세상의 일(보드에서 메모 옮기기 등)
    if (bus.replaying || p.mode !== "step" || (m.from !== "human" && m.type !== "simulate")) return;
    if (m.type === "voice" && m.data.phase === "start") p.graceUntil = Infinity;
    else p.graceUntil = clock.now() + 6;
    if (!clock.playing) { clock.play(); p.waiting = null; changed(); }
  });

  function goTo(i, { force = false } = {}) {
    i = Math.max(0, Math.min(steps.length - 1, i));
    const s = steps[i];
    const t = clock.now();
    // 바로 다음 장면이 코앞이면 되감지 않고 그대로 이어 간다 (로봇이 기억하는 것을 지키려고)
    const continuous = !force && i === p.index + 1 && s.at >= t - 0.5 && s.at - t < 3;
    p.index = i;
    p.mode = "step";
    p.waiting = null;
    // 이어 갈 때: 로봇이 사람을 기다리던 중이었어도 다음 장면 시작까지는 멈추지 않고 흐른다
    p.graceUntil = continuous ? s.at + 0.5 : 0;
    if (!continuous) seek(s.at);
    clock.play();
    changed();
  }

  function tick() {
    const t = clock.now();
    if (p.mode === "auto") {
      let i = 0;
      steps.forEach((s, n) => { if (s.at <= t + 0.05) i = n; });
      if (i !== p.index) { p.index = i; changed(); }
      return;
    }
    if (!clock.playing || bus.replaying) return;
    if (t < p.graceUntil) return;
    const st = bus.state;
    const f = st.focus;
    // 로봇이 사람을 기다리는 중 → 멈춤
    const holding = (f?.mode === "offer" || (f?.mode === "place" && !f.target)) && st.arms[f.arm]?.state === "holding";
    if (holding || f?.mode === "ask") {
      clock.pause(); p.waiting = "human"; changed(); return;
    }
    // 장면 끝 → 멈춤 (로봇이 하던 일은 마치고)
    const busy = f && f.mode !== "direction";
    if (t >= steps[p.index].until && !busy) {
      clock.pause(); p.waiting = "next"; changed();
    }
  }

  return Object.assign(p, {
    tick,
    goTo,
    onChange: (fn) => (listeners.add(fn), () => listeners.delete(fn)),
    next() { p.index >= steps.length - 1 ? this.reset() : goTo(p.index + 1); },
    prev() { goTo(p.index - 1, { force: true }); },
    reset() { p.index = 0; goTo(0, { force: true }); },
    end() { goTo(steps.length - 1, { force: true }); },
    play() { p.mode = "auto"; p.waiting = null; clock.play(); changed(); },
    pause() { clock.pause(); changed(); },
    // 촬영 패널에서 직접 시간을 옮겼을 때: 자유 재생으로
    free() { p.mode = "auto"; p.waiting = null; changed(); },
  });
}
