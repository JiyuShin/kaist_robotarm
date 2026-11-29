// ─────────────────────────────────────────────────────────────
// MockRobot — 가짜 로봇 (AGX + 팔 두 대 + 손목 카메라 + 프린터 + 보드 카메라)
// 그리고 '가짜 세상' (방문객이 메모를 붙이고 옮기는 일)도 여기서 흘려보낸다.
//
// 나중에 진짜 AGX와 연결할 때는 이 파일만 바꿔 끼우면 된다.
//   - 들어오는 것: bus가 배달하는 { to: "agx", type: "command" | "simulate" } 메시지
//   - 나가는 것:   onEvent({ from: "agx", type: "status" | "seen" | "detect" | ... })
// ─────────────────────────────────────────────────────────────

// chaos.on 이 false면 무작위 실패와 가짜 방문객의 저절로 반응이 꺼진다 (장면 모드 데모용).
export function createMockRobot({ scenario, clock, bus, chaos = { on: true } }) {
  const R = scenario.robot;
  const emit = (type, data, from = "agx") => bus.onEvent({ from, to: "web", type, data });

  let gen = 0; // 처음부터 다시 할 때마다 1씩 올라감. 예전 작업은 이 값이 다르면 스스로 멈춘다.
  let arms = {};
  let world = {};

  function resetInternal() {
    gen++;
    arms = {};
    for (const a of scenario.board.arms) {
      arms[a.id] = { id: a.id, x: a.home.x, y: a.home.y, state: "idle", yRange: a.yRange, home: a.home, cmd: null, personBelow: false };
    }
    world = { paperOut: false, failNext: false };
  }
  resetInternal();

  // ── 상태 보내기 ──
  function setArm(arm, state, x = arm.x, y = arm.y) {
    Object.assign(arm, { state, x, y });
    emit("status", { arm: arm.id, state, x: Math.round(x), y: Math.round(y) });
  }

  // ── 배경 타임라인 (아무도 앱을 안 만져도 일어나는 일) ──
  function playBackground(e) {
    const d = e.data ?? {};
    const arm = arms[d.arm];
    // 팔이 명령을 수행 중이면, 그 팔의 '대본 속 움직임'은 건너뛴다 (명령이 우선)
    if (e.type === "status" && arm?.cmd) return;
    if (e.type === "detect" && arm) arm.personBelow = !!d.below;
    if (e.type === "contact" && arm && d.pushed && arm.cmd) arm.cmd.aborted = "pushed";
    bus.onEvent({ from: e.from, to: e.to ?? "web", type: e.type, data: d });
  }

  // 세션 시각 fromT 이후의 배경 메시지를 시계에 예약
  function scheduleFrom(fromT) {
    for (const e of scenario.background) {
      if (e.t > fromT) clock.at(e.t, () => playBackground(e));
    }
  }

  // 점프할 때: toT까지의 배경 메시지를 한꺼번에 흘려보내 상태를 맞춘다
  function replayUntil(toT) {
    for (const e of scenario.background) if (e.t <= toT) {
      const d = e.data ?? {};
      if (e.type === "detect" && arms[d.arm]) arms[d.arm].personBelow = !!d.below;
      if (e.type === "status" && arms[d.arm]) Object.assign(arms[d.arm], { x: d.x, y: d.y, state: d.state });
      bus.onEvent({ from: e.from, to: e.to ?? "web", type: e.type, data: d, t: e.t });
    }
  }

  // ── 명령 받기 ──
  function receive(msg) {
    if (msg.type === "command") run(msg.data);
    if (msg.type === "simulate") simulate(msg.data);
  }

  // 사람이 앱에 낸 '결정'은 팔도 안다 (메모를 받아 가면 들고 있던 손을 놓는다)
  bus.listen((m) => {
    if (m.type === "decision") {
      for (const a of Object.values(arms)) if (a.cmd?.noteId === m.data.noteId) a.cmd.decided = m.data.choice;
    }
  });

  function result(commandId, ok, error) {
    emit("result", error ? { commandId, ok, error } : { commandId, ok });
  }

  function armForY(y) {
    return Object.values(arms).find((a) => y >= a.yRange[0] && y <= a.yRange[1]) ?? Object.values(arms)[0];
  }
  const clampY = (arm, y) => Math.min(arm.yRange[1] - 60, Math.max(arm.yRange[0] + 60, y));

  async function run({ commandId, action, args = {} }) {
    const myGen = gen;
    // 아주 잠깐의 통신 지연
    await clock.wait(0.2);
    if (myGen !== gen) return;

    if (action === "home") {
      for (const arm of Object.values(arms)) {
        if (arm.cmd) arm.cmd.aborted = "home";
        setArm(arm, "moving");
      }
      await clock.wait(R.homeSec);
      if (myGen !== gen) return;
      for (const arm of Object.values(arms)) setArm(arm, "idle", arm.home.x, arm.home.y);
      return result(commandId, true);
    }

    let arm = action === "lookAt" ? arms[args.arm] ?? arms.upper ?? Object.values(arms)[0] : armForY(args.to?.y ?? 0);
    if (action === "place") {
      // 그 메모를 들고 있는 팔이 붙인다. 아직 들고 기다리는 중이면 기다림을 끝내고 이어서
      const holder = Object.values(arms).find((a) => a.carrying === args.noteId);
      if (holder) {
        arm = holder;
        if (arm.cmd?.action === "retrieve") arm.cmd.decided = "handoff";
        let waited = 0;
        while (arm.cmd && waited < 10) { await clock.wait(0.1); waited += 0.1; if (myGen !== gen) return; }
      }
    }
    if (!arm) return result(commandId, false, "noArm");
    if (arm.cmd) return result(commandId, false, "busy");

    const cmd = (arm.cmd = { commandId, action, noteId: args.noteId, aborted: null, decided: null });
    try {
      if (action === "lookAt") await doLookAt(arm, cmd, args, myGen);
      else if (action === "bringBack") await doBringBack(arm, cmd, args, myGen);
      else if (action === "retrieve") await doRetrieve(arm, cmd, args, myGen);
      else if (action === "place") await doPlace(arm, cmd, args, myGen);
      else throw new Error("unknownAction");
      if (myGen !== gen) return;
      arm.cmd = null;
      result(commandId, true);
    } catch (err) {
      if (myGen !== gen) return;
      arm.cmd = null;
      const error = err.message;
      if (error === "pushed") {
        // phact: 밀리면 부드럽게 물러난다
        setArm(arm, "retreating", arm.x, arm.id === "upper" ? arm.yRange[0] + 120 : arm.yRange[1] - 120);
        clock.after(2, () => { if (myGen === gen && !arm.cmd) setArm(arm, "idle"); });
      } else {
        setArm(arm, "idle");
      }
      result(commandId, false, error);
    }
  }

  // 한 걸음씩 기다리면서, 사람이 아래 있으면 멈추고, 밀리면 그만둔다
  async function step(arm, cmd, sec, myGen) {
    let left = sec;
    while (left > 0) {
      const dt = Math.min(0.25, left);
      await clock.wait(dt);
      if (myGen !== gen) throw new Error("reset");
      if (cmd.aborted) throw new Error(cmd.aborted);
      if (cmd.decided && arm.state === "holding") return;
      if (arm.personBelow) await waitForClear(arm, cmd, myGen);
      left -= dt;
    }
  }

  async function waitForClear(arm, cmd, myGen) {
    const before = arm.state;
    setArm(arm, "waiting");
    let waited = 0;
    while (arm.personBelow) {
      await clock.wait(0.25);
      if (myGen !== gen) throw new Error("reset");
      if (cmd.aborted) throw new Error(cmd.aborted);
      waited += 0.25;
      if (waited > 20) throw new Error("personBelow"); // 너무 오래 기다리면 포기
    }
    setArm(arm, before);
  }

  async function moveTo(arm, cmd, x, y, myGen) {
    const dist = Math.hypot(x - arm.x, y - arm.y);
    const sec = Math.max(0.6, dist / R.moveMmPerSec);
    const from = { x: arm.x, y: arm.y };
    setArm(arm, "moving", arm.x, arm.y);
    // 움직이는 동안 위치를 몇 번 나눠서 알려 준다
    const n = Math.max(1, Math.ceil(sec / 1));
    for (let i = 1; i <= n; i++) {
      await step(arm, cmd, sec / n, myGen);
      const k = i / n;
      setArm(arm, "moving", from.x + (x - from.x) * k, from.y + (y - from.y) * k);
    }
  }

  async function doLookAt(arm, cmd, args, myGen) {
    const board = bus.state; // 로봇의 보드 카메라는 보드 위 메모 위치를 안다
    let points = [];
    if (args.clusterIds) {
      for (const id of args.clusterIds) {
        const c = board.clusters[id];
        if (!c || !c.noteIds.length) continue;
        const ns = c.noteIds.map((nid) => board.notes[nid]);
        points.push({
          x: ns.reduce((s, n) => s + n.x, 0) / ns.length,
          y: ns.reduce((s, n) => s + n.y, 0) / ns.length,
          noteIds: c.noteIds,
        });
      }
    } else if (args.x != null) points = [{ x: args.x, y: args.y, noteIds: [] }];

    for (const p of points) {
      await moveTo(arm, cmd, p.x, clampY(arm, p.y), myGen);
      setArm(arm, "reading");
      await step(arm, cmd, R.readSec, myGen);
      // 묶음 안의 메모를 다시 읽는다
      for (const nid of p.noteIds.slice(0, 3)) {
        const n = board.notes[nid];
        emit("seen", { arm: arm.id, noteId: nid, text: n.text, confidence: 0.9 });
      }
      await step(arm, cmd, R.readSec, myGen);
    }
    setArm(arm, "idle");
  }

  // 이번 동작이 실패할지 (촬영 패널의 '다음 명령 실패' 또는 무작위)
  const fail = () => world.failNext || (chaos.on && Math.random() < R.failChance);

  async function doBringBack(arm, cmd, args, myGen) {
    const method = args.method;
    const note = bus.state.notes[args.noteId];

    if (method === "reprint") {
      if (world.paperOut) { await clock.wait(1); throw new Error("paperOut"); }
      setArm(arm, "printing");
      await step(arm, cmd, R.printSec, myGen);
      if (fail()) { world.failNext = false; throw new Error("printJam"); }
      await moveTo(arm, cmd, args.to.x, clampY(arm, args.to.y), myGen);
    } else {
      // highlight: 메모 위로 가서 링 라이트로 비춘다
      await moveTo(arm, cmd, note?.x ?? args.to.x, clampY(arm, note?.y ?? args.to.y), myGen);
      if (fail()) { world.failNext = false; throw new Error("lostSight"); }
    }

    // 사람들 앞에서 내밀고 기다린다
    setArm(arm, "holding");
    fakeVisitorResponse(arm, cmd, args, myGen);
    await step(arm, cmd, args.holdSec ?? R.holdSecDefault, myGen);

    setArm(arm, "retreating");
    await step(arm, cmd, 1.5, myGen);
    setArm(arm, "idle");
  }

  // 보류함의 메모를 떼어 와서 사람들 앞에 들고 기다린다 (어디에 붙일지 물을 동안)
  async function doRetrieve(arm, cmd, args, myGen) {
    const note = bus.state.notes[args.noteId];
    if (!note) throw new Error("noNote");
    await moveTo(arm, cmd, note.x, clampY(arm, note.y), myGen);
    setArm(arm, "reading");                 // 손목 카메라로 확인하고 포크로 감아 든다
    await step(arm, cmd, R.readSec + 0.5, myGen);
    if (fail()) { world.failNext = false; throw new Error("gripSlip"); }
    arm.carrying = args.noteId;
    emit("boardChange", { change: "lifted", noteId: args.noteId });
    await moveTo(arm, cmd, args.to.x, clampY(arm, args.to.y), myGen);
    setArm(arm, "holding");
    // 가짜 세상 (자동 재생일 때만): 방문객이 가끔 묶음 하나를 골라 말해 준다
    if (chaos.on && Math.random() < 0.7) {
      clock.after(3 + Math.random() * 6, () => {
        if (myGen !== gen || arm.cmd !== cmd || cmd.decided) return;
        const cs = Object.values(bus.state.clusters).filter((c) => c.noteIds.length);
        const c = cs[Math.floor(Math.random() * cs.length)];
        if (c) bus.onEvent({ from: "human", to: "web", type: "say", data: { text: c.label, answer: { noteId: args.noteId, clusterId: c.id } } });
      });
    }
    await step(arm, cmd, args.holdSec ?? 20, myGen);
    // 끝나도 메모는 여전히 들고 있다 (다음 'place' 명령이 붙이거나 돌려놓는다)
    if (cmd.decided === "placed") { arm.carrying = null; setArm(arm, "retreating"); await step(arm, cmd, 1.2, myGen); setArm(arm, "idle"); }
  }

  // 들고 있는 메모를 정해진 곳에 굴려 붙인다 (묶음 자리 / 보류함)
  async function doPlace(arm, cmd, args, myGen) {
    await moveTo(arm, cmd, args.to.x, clampY(arm, args.to.y), myGen);
    setArm(arm, "placing");
    await step(arm, cmd, R.rollSec, myGen);
    arm.carrying = null;
    emit("boardChange", { change: "moved", noteId: args.noteId, x: Math.round(args.to.x), y: Math.round(args.to.y), ...(args.toClusterId ? { toClusterId: args.toClusterId } : {}), ...(args.toHold ? { toHold: true } : {}) });
    setArm(arm, "retreating");
    await step(arm, cmd, 1.2, myGen);
    setArm(arm, "idle");
  }

  // 가짜 세상: 로봇이 메모를 내밀면 방문객이 가끔 받아 붙이거나 '나중에'라고 한다
  function fakeVisitorResponse(arm, cmd, args, myGen) {
    if (!chaos.on) return;            // 장면 모드: 화면의 버튼으로 사람이 직접 고른다
    if (Math.random() > 0.75) return; // 아무도 반응하지 않을 때도 있다
    const hold = args.holdSec ?? R.holdSecDefault;
    const after = hold * (0.35 + Math.random() * 0.4);
    clock.after(after, () => {
      if (myGen !== gen || arm.cmd !== cmd || cmd.decided) return;
      bus.onEvent({
        from: "human", to: "web", type: "decision",
        data: { noteId: args.noteId, choice: Math.random() < 0.65 ? "placed" : "hold" },
      });
    });
  }

  // ── 촬영 패널 / 테스트용: 세상에 일 일으키기 ──
  function simulate({ event, arm: armId, on, noteId, toClusterId }) {
    const arm = arms[armId] ?? Object.values(arms)[0];
    if (event === "personBelow") {
      arm.personBelow = on;
      emit("detect", { arm: arm.id, person: on, below: on, zone: [arm.x - 200, arm.x + 200] });
      if (on && !arm.cmd) setArm(arm, "waiting");
      if (!on && !arm.cmd && arm.state === "waiting") setArm(arm, "idle");
    }
    if (event === "push") {
      emit("contact", { arm: arm.id, forceN: 7, pushed: true });
      if (arm.cmd) arm.cmd.aborted = "pushed";
      else {
        setArm(arm, "retreating");
        const g = gen;
        clock.after(2, () => { if (g === gen && !arm.cmd) setArm(arm, "idle"); });
      }
    }
    if (event === "paperOut") world.paperOut = on;
    // 사람이 보드에서 메모를 묶음으로 옮김 (보드 카메라가 본 것)
    if (event === "moveNote") emit("boardChange", { change: "moved", noteId, toClusterId });
    if (event === "failNext") world.failNext = true;
  }

  return {
    receive,
    scheduleFrom,
    replayUntil,
    reset: resetInternal,
    get world() { return world; },
  };
}
