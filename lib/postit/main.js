// 시작점: 시나리오를 읽고, 시계·버스·가짜 로봇·가짜 AI·두뇌·장면 넘기기·화면을 연결한다.
import { loadScenario, scenarioIdFromUrl } from "./scenario.js";
import { createClock } from "./clock.js";
import { createBus } from "./bus.js";
import { createMockRobot } from "./mock/MockRobot.js";
import { createMockAI } from "./mock/MockAI.js";
import { createBrain } from "./brain.js";
import { createStepper } from "./stepper.js";
import { createLightGL } from "./ui/lightGL.js";
import { createLight2D } from "./ui/light2d.js";
import { createFace } from "./ui/face.js";
import { uiText } from "./ui/text.js";

let params;
const on = (k) => params.get(k) === "1" || params.get(k) === "";
let startedOnce = false;

export function startPostit() {
  if (startedOnce) return;
  startedOnce = true;
  params = new URLSearchParams(location.search);
  return start();
}

async function start() {
  const scenarioId = scenarioIdFromUrl();
  let scenario;
  try {
    scenario = await loadScenario(scenarioId);
  } catch (e) {
    document.querySelector("[data-main]").innerHTML = `<h1 class="headline">Scenario “${scenarioId}” not found.</h1>`;
    return;
  }
  const ui = uiText(scenario);
  document.title = ui.appName;
  document.querySelector("[data-title]").textContent = ui.appName;
  const talkLabel = document.querySelector("[data-talk-label]");
  Object.assign(talkLabel.dataset, { base: ui.holdToTalk, listening: ui.listening, thinking: ui.thinking });
  talkLabel.textContent = ui.holdToTalk;

  const clock = createClock();
  const bus = createBus({ scenario, clock });
  // 무작위 실패 켜기/끄기: 자동 재생일 때만 켠다 (장면 모드는 매번 같은 흐름으로 보여 주려고)
  const chaos = { on: false };
  const robot = createMockRobot({ scenario, clock, bus, chaos });
  const ai = createMockAI({ scenario, clock, bus, chaos });
  const brain = createBrain({ scenario, clock, bus });

  // 받는 쪽(to)에 따라 배달
  bus.route("agx", robot.receive);
  bus.route("claude", ai.receive);

  // ── 세션 조작 (처음부터 / 특정 시점으로) ──
  function seek(toT) {
    clock.reset(0);
    bus.reset();
    robot.reset();
    ai.reset();
    brain.reset();
    // toT까지 일어난 일을 한꺼번에 흘려보내 상태를 맞춘다
    bus.setReplaying(true);
    robot.replayUntil(toT);
    bus.setReplaying(false);
    brain.afterSeek(bus.state);
    clock.reset(toT);
    robot.scheduleFrom(toT);
  }
  const stepper = createStepper({ scenario, clock, bus, seek });
  stepper.onChange((p) => { chaos.on = p.mode === "auto"; });

  // 화면에서 사람이 한 일 → 메시지로 버스에 (가짜 로봇·AI를 직접 부르지 않는다)
  const human = (type, data) => bus.onEvent({ from: "human", to: "web", type, data });
  const light = makeLight();
  const face = createFace({
    root: document.querySelector("#face"),
    scenario, ui, light,
    onAction(action, p) {
      if (action === "decision") human("decision", { noteId: p.noteId, choice: p.choice });
      if (action === "answer") human("say", { text: p.text, answer: { noteId: p.noteId, clusterId: p.clusterId } });
      // 모의: 사람이 보드에서 메모를 옮김 → 보드 카메라(가짜 로봇)가 보게
      if (action === "moveNote") {
        bus.onEvent({ from: "web", to: "agx", type: "simulate", data: { event: "moveNote", noteId: p.noteId, toClusterId: p.toClusterId } });
      }
      if (action === "next") stepper.next();
    },
  });

  const session = {
    scenario, clock, bus, seek, stepper,
    // 콘솔에서 직접 메시지를 넣어 볼 수 있다: postit.send({ from:"agx", to:"web", type:"seen", data:{...} })
    send: (m) => bus.onEvent(m),
    simulate: (to, data) => bus.onEvent({ from: "web", to, type: "simulate", data }),
  };
  window.postit = session;

  setupTalk(human, bus);

  // 보드 뷰 패널(?panel=1)·촬영용 패널(?director=1)은 원본 아티팩트에 파일이 포함되지 않아 빠져 있다
  const panel = null;

  // 시작: ?t=120 이 있으면 그 시각부터 자유 재생, ?auto=1 이면 처음부터 자유 재생, 아니면 장면 모드
  const startT = Number(params.get("t"));
  if (startT > 0) { seek(startT); stepper.free(); clock.play(); }
  else if (on("auto")) { seek(0); stepper.play(); }
  else stepper.reset();

  // ── 매 프레임 ──
  let lastReal = performance.now();
  function loop(now) {
    const dtReal = Math.min((now - lastReal) / 1000, 0.1);
    lastReal = now;
    clock.advance(now);
    brain.tick();
    stepper.tick();
    face.render(bus.state, clock.now(), stepper);
    panel?.render(bus.state, clock.now());
    light.frame(dtReal, now / 1000);
    // 자유 재생일 때: 세션이 끝나고 잠시 뒤 처음부터 (설치 작품이라 계속 돈다)
    if (stepper.mode === "auto" && bus.state.ended && clock.now() > scenario.meta.durationSec + 30 && clock.playing) seek(0);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  keepAwake();
}

// 빛: WebGL 셰이더로 그리고, 안 되면 2D 캔버스로 (?gl=0 으로 2D 강제)
function makeLight() {
  let canvas = document.querySelector("#light");
  if (params.get("gl") !== "0") {
    const gl = createLightGL(canvas);
    if (gl) { document.body.classList.add("gl"); return gl; }
    // WebGL 문맥을 이미 잡은 캔버스는 2D로 못 쓰니 새 캔버스로 바꾼다
    const fresh = canvas.cloneNode();
    canvas.replaceWith(fresh);
    canvas = fresh;
  }
  return createLight2D(canvas);
}

// 말하기 버튼: 누르고 있는 동안 듣기 → 떼면 받아쓰기 요청
function setupTalk(human, bus) {
  const btn = document.querySelector("[data-talk]");
  let downAt = null;
  const end = () => {
    if (downAt == null) return;
    const durationSec = (performance.now() - downAt) / 1000;
    downAt = null;
    btn.classList.remove("on");
    // 너무 짧게 누르면 말한 게 아니라고 본다
    human("voice", { phase: durationSec > 0.5 ? "end" : "cancel", durationSec: Math.round(durationSec * 10) / 10 });
  };
  btn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    btn.setPointerCapture?.(e.pointerId);
    downAt = performance.now();
    btn.classList.add("on");
    human("voice", { phase: "start" });
  });
  btn.addEventListener("pointerup", end);
  btn.addEventListener("pointercancel", end);
  btn.addEventListener("contextmenu", (e) => e.preventDefault());

  // 라벨: 듣는 중 / 생각 중
  const label = document.querySelector("[data-talk-label]");
  bus.subscribe((st) => {
    const thinking = Object.values(st.pending).some((p) => p.ai === "transcribe" || p.ai === "readDirection");
    label.textContent = st.listening ? label.dataset.listening : thinking ? label.dataset.thinking : label.dataset.base;
  });
}

// 화면이 꺼지지 않게 (태블릿 / 부스 화면)
async function keepAwake() {
  try {
    await navigator.wakeLock?.request("screen");
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") navigator.wakeLock?.request("screen").catch(() => {});
    });
  } catch (e) { /* 지원하지 않으면 그냥 넘어간다 */ }
}