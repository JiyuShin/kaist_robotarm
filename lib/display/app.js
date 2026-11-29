// Robot Arm Display — the artifact's original script, run once the page markup is mounted.
let startedOnce = false;

export function startDisplay() {
if (startedOnce) return;
startedOnce = true;
// ───────── 슬라이드 (Figma: 에이전트의 얼굴 · 앰비언트 화면) ─────────
// 위치는 Figma 프레임(1194×834) 기준 비율. L = 빛: x,y 위치 / sx,sy 크기 / k 색(0 주황, 1 보라, 2 파랑) / i 밝기 / cap 가로 캡슐
// pulse = 테두리 펄스: p 주기(초) / a 세기 / v 목소리 반응
const X = (px) => (px / 1194) * 100 + "%";
const Y = (px) => (px / 834) * 100 + "%";
const core = (o = {}) => ({ id: "core", x: 0.5, y: 0.55, sx: 0.42, sy: 0.42, k: 0, i: 0.75, cap: 0.6, breath: 1, ...o });

// 왼쪽 정렬 제목 (위: 작은 상태 줄, 아래: 큰 문장)
const H = (t, sub, size = "t-l") => `<div class="a" style="left:${X(121)};top:${Y(170)};width:min(46vw,520px)">${sub ? `<p class="t-xs" style="margin-bottom:10px">${sub}</p>` : ""}<p class="${size}">${t}</p></div>`;
// 방금 읽은 메모 / 사람들이 보는 곳 카드
const CARD = (x, y, label, text) => `<div class="ncap" style="left:${X(x)};top:${Y(y)}"><em>${label}</em><button class="pill ghost">${text}</button></div>`;

const SLIDES = [
  { part: 1, label: "Waiting", status: "", horizon: 1, soft: 0.7, hint: "The robot will say hello when you come closer", blob: { x: 0.5, y: 0.8, r: 1.9, m: 0 },
    pulse: { p: 7.7, a: 0.3, v: 0 }, ring: { w: 0.11, s: 0.9 },
    L: [],
    html: `<div class="c" style="top:${Y(380)}"><p class="t-l">Step up to the board</p><p class="t-s sub" style="color:var(--mute)">Share ideas with the robot on post-its</p></div>` },

  { part: 1, label: "Listening", status: "Listening", listening: true, blob: { x: 0.5, y: 0.145, r: 0.757, m: 1.1 },
    pulse: { p: 5.0, a: 0.45, v: 1 }, ring: { w: 0.145, s: 1 },
    L: [core()],
    intro: "listen",
    html: `<div class="c" data-k="q" style="top:${Y(390)}"><p class="t-l">What shall we talk about today?</p></div>
      <div class="row" style="top:${Y(476)}"><span class="lead" data-k="topic">Seoul, 2030</span><button class="pill" data-go="+1">Purpose: ideas about rest</button><button class="pill" data-go="+1">4 people, 30 min</button><button class="pill ghost">+ Add context</button></div>` },

  // 주제 구체화: 블롭은 아래에서 웨이브, 들은 말을 적은 캡슐들은 공중에 둥둥
  { part: 1, label: "Refine", status: "Listening", listening: true, intro: "refine", horizon: 0.55, line: 1, soft: 0.15, blob: { x: 0.5, y: 0.84, r: 6, m: 0 },
    pulse: { p: 6.0, a: 0.35, v: 1 }, ring: { w: 0.075, s: 0.95 },
    L: [],
    html: `<div class="c" style="top:${Y(196)}"><p class="t-l">What would you like to talk about on this topic?</p></div>
      <div class="c" style="top:${Y(250)}"><p class="t-s" style="color:var(--mute)">Whose rest is it? What scene comes to mind? Just say it freely</p></div>
      <div class="field float"><button class="pill" style="left:35%;top:${Y(390)}">Commute</button><button class="pill" style="left:62%;top:${Y(390)}">Lunch break</button><button class="pill" style="left:42%;top:${Y(500)}">Hardly anywhere to rest</button><button class="pill keeper" style="left:70%;top:${Y(500)}">Plants &amp; nature</button></div>` },

  // 하나였던 구가 끈적하게 늘어나며 두 개로 갈라진다 (Figma: 듣기화면 예시 4)
  { part: 1, label: "Reading", status: "Reading", blob: { x: 0.1, y: -0.56, r: 0.515, m: 1.0 }, blob2: { x: 1.0, y: 0.17, r: 0.58 }, blobFirst: { x: 0.3, y: -0.12, r: 0.694, m: 1.0 }, splitAt: 3800,
    pulse: { p: 5.9, a: 0.3, v: 0 }, ring: { w: 0.13, s: 1 },
    L: [],
    html: `<div class="a" data-k="lt" style="left:${X(121)};top:${Y(204)}"><p class="t-l">Reading the left board</p></div>
      <div class="row left" style="left:${X(121)};top:${Y(292)}"><span class="lead" data-k="ls">Seoul,</span><button class="pill" data-k="lp1">Too few places to rest</button><button class="pill rev" data-k="lp2">What gets in the way of rest</button></div>
      <div class="a later" style="right:${X(104)};top:${Y(523)};text-align:right"><p class="t-l">Where the team is reading</p></div>
      <div class="row right later" style="right:${X(104)};top:${Y(614)}"><button class="pill">Urban plants &amp; healing</button><button class="pill ghost alt">+ Adding notes</button></div>` },

  // ── 이후 흐름: ccid-postit 데모의 장면 순서를 한 단계에 한 장면씩, 앞부분과 같은 화면 언어로 (Rest in Seoul, 2030) ──
  // 쓰고 붙이기: 블롭은 Refine처럼 아래에 잔잔하게 깔리고, 방금 읽은 메모 카드가 뜬다
  { part: 2, label: "Notes", status: "Write & stick", horizon: 0.55, line: 1, soft: 0.15, blob: { x: 0.5, y: 0.84, r: 6, m: 0 },
    pulse: { p: 6.0, a: 0.3, v: 0 }, ring: { w: 0.075, s: 0.95 },
    L: [],
    html: `${H("Rest in Seoul, 2030", "")}
      <div class="a count2" style="left:${X(121)};top:${Y(230)}"><span class="num">9</span><span class="t-s" style="color:var(--mute)">notes read</span></div>
      ${CARD(620, 500, "Just read · Bottom left", "Checking the weather app")}` },

  { part: 2, label: "Pushed", status: "Upper arm", horizon: 1, soft: 0.7, blob: { x: 0.5, y: 0.8, r: 1.9, m: 0 },
    pulse: { p: 7.7, a: 0.3, v: 0 }, ring: { w: 0.11, s: 0.9 },
    L: [],
    html: `${H("Okay, backing off.", "Upper arm")}` },

  // 읽고 따라보기: 로봇이 읽는 곳과 사람들이 모인 곳
  { part: 2, label: "Follow", status: "Look around", horizon: 0.55, line: 1, soft: 0.15, blob: { x: 0.5, y: 0.84, r: 6, m: 0 },
    pulse: { p: 6.0, a: 0.3, v: 0 }, ring: { w: 0.075, s: 0.95 },
    L: [{ id: "people", x: 0.72, y: 0.55, sx: 0.2, sy: 0.16, k: 1, i: 0.7 }],
    html: `${H("Looking at the right", "9 of 9 read")}
      ${CARD(860, 470, "Where you're looking · Middle right", "3 people here")}` },

  // 놓친 메모: Reading과 같은 배경, 메모 카드가 위에서 내려온다
  { part: 2, label: "Missed", status: "Bring back", blob: { x: 0.1, y: -0.56, r: 0.515, m: 1.0 }, blob2: { x: 1.0, y: 0.17, r: 0.58 },
    pulse: { p: 5.9, a: 0.3, v: 0 }, ring: { w: 0.13, s: 1 }, L: [],
    html: `${H("‘Reading reviews’ hasn’t been seen in a while.", "Lighting up ‘Reading reviews’")}
      <div class="memo" style="left:auto;right:${X(260)};top:${Y(330)}"><span>Reading reviews</span></div>` },

  { part: 2, label: "Offer", status: "Bring back", blob: { x: 0.1, y: -0.56, r: 0.515, m: 1.0 }, blob2: { x: 1.0, y: 0.17, r: 0.58 },
    pulse: { p: 5.9, a: 0.4, v: 0 }, ring: { w: 0.13, s: 1 }, L: [],
    html: `${H("‘Reading reviews’ hasn’t been seen in a while.", "Holding it out")}
      <div class="memo" style="left:auto;right:${X(260)};top:${Y(330)}"><span>Reading reviews</span></div>
      <div class="row left" style="left:${X(121)};top:${Y(330)}"><button class="pill ghost" data-go="+1">I'll take it</button><button class="pill ghost" data-go="+1">Not now</button></div>` },

  // 묶기: 블롭이 두 묶음으로
  { part: 2, label: "Group", status: "Group", blob: { x: 0.1, y: -0.56, r: 0.515, m: 1.0 }, blob2: { x: 1.0, y: 0.17, r: 0.58 },
    pulse: { p: 5.6, a: 0.35, v: 0 }, ring: { w: 0.12, s: 1 }, L: [],
    html: `${H("Rest in Seoul, 2030", "")}
      <div class="row left" style="left:${X(121)};top:${Y(330)}"><button class="pill">Waiting can be rest<em class="cnt">3</em></button><button class="pill">Rest on the move<em class="cnt">4</em></button></div>` },

  { part: 2, label: "Ask", status: "Group", blob: { x: 0.1, y: -0.56, r: 0.515, m: 1.0 }, blob2: { x: 1.0, y: 0.17, r: 0.58 },
    pulse: { p: 5.0, a: 0.4, v: 0 }, ring: { w: 0.13, s: 1 }, L: [],
    html: `${H("Is ‘Checking the weather app’ closer to Waiting can be rest or Rest on the move?", "No rush, I'll wait")}
      <div class="row left" style="left:${X(121)};top:${Y(420)}"><button class="pill ghost" data-go="+1">Waiting can be rest</button><button class="pill ghost" data-go="+1">Rest on the move</button><button class="pill ghost alt" data-go="+1">Move it on the board</button></div>` },

  { part: 2, label: "Answered", status: "Group", blob: { x: 0.1, y: -0.56, r: 0.515, m: 1.0 }, blob2: { x: 1.0, y: 0.17, r: 0.58 },
    pulse: { p: 5.6, a: 0.35, v: 0 }, ring: { w: 0.12, s: 1 }, L: [],
    html: `${H("Okay, ‘Checking the weather app’ is with Rest on the move.", "")}` },

  // 사람이 방향을 준다 → 그 순서대로 다시 본다
  { part: 2, label: "Heard", status: "Listening", listening: true, intro: "heard", blob: { x: 0.1, y: -0.56, r: 0.515, m: 1.0 }, blob2: { x: 1.0, y: 0.17, r: 0.58 },
    pulse: { p: 5.0, a: 0.45, v: 1 }, ring: { w: 0.13, s: 1 }, L: [],
    html: `${H("“Can you look at the everyday ones first?”", "Heard")}` },

  { part: 2, label: "Direction", status: "Group", blob: { x: 0.16, y: -0.34, r: 0.38, m: 1.0 }, blob2: { x: 0.95, y: 0.02, r: 0.3 }, blob3: { x: 0.6, y: 0.6, r: 0.24 },
    pulse: { p: 5.6, a: 0.35, v: 0 }, ring: { w: 0.13, s: 1 }, L: [],
    html: `${H("Looking at the everyday ones first.", "")}
      <div class="row left" style="left:${X(121)};top:${Y(330)}"><button class="pill"><b class="idx">1</b>Waiting can be rest</button><button class="pill"><b class="idx">2</b>Rest on the move</button></div>` },

  // 보류함 메모: 떼어 와서 → 묻고 → 붙인다
  { part: 2, label: "On hold", status: "Group", blob: { x: 0.1, y: -0.56, r: 0.515, m: 1.0 }, blob2: { x: 1.0, y: 0.17, r: 0.58 },
    pulse: { p: 5.9, a: 0.3, v: 0 }, ring: { w: 0.13, s: 1 }, L: [],
    html: `${H("‘Time spent getting lost’ has been waiting on hold.", "Picking up ‘Time spent getting lost’ from the hold pile")}
      <div class="memo" style="left:auto;right:${X(260)};top:${Y(330)}"><span>Time spent getting lost</span></div>` },

  { part: 2, label: "Place", status: "Group", blob: { x: 0.1, y: -0.56, r: 0.515, m: 1.0 }, blob2: { x: 1.0, y: 0.17, r: 0.58 },
    pulse: { p: 5.0, a: 0.4, v: 0 }, ring: { w: 0.13, s: 1 }, L: [],
    html: `${H("Where does ‘Time spent getting lost’ go now?", "No rush, I'll wait")}
      <div class="memo" style="left:auto;right:${X(260)};top:${Y(330)}"><span>Time spent getting lost</span></div>
      <div class="row left" style="left:${X(121)};top:${Y(400)}"><button class="pill ghost" data-go="+1">Waiting can be rest</button><button class="pill ghost" data-go="+1">Rest on the move</button><button class="pill ghost" data-go="+1">Keep it on hold</button></div>` },

  { part: 2, label: "Placed", status: "Group", blob: { x: 0.1, y: -0.56, r: 0.515, m: 1.0 }, blob2: { x: 1.0, y: 0.17, r: 0.58 },
    pulse: { p: 5.6, a: 0.35, v: 0 }, ring: { w: 0.12, s: 1 }, L: [],
    html: `${H("Okay, it goes with Rest on the move.", "")}` },

  // 끝: 가장 밝아지고, 사람들이 만든 묶음이 남는다
  { part: 2, label: "Done", status: "", blob: { x: 0.4, y: -0.04, r: 0.95, m: 0.9 },
    pulse: { p: 8.4, a: 0.3, v: 0 }, ring: { w: 0.2, s: 1.1, bright: 1 },
    L: [core({ y: 0.55, sx: 0.42, sy: 0.32, cap: 0.75, i: 0.7 })],
    html: `${H("Done for now.", "‘Reading reviews’ got a second look today.", "t-xl")}
      <div class="row left" style="left:${X(121)};top:${Y(380)}"><button class="pill">Waiting can be rest<em class="cnt">3</em></button><button class="pill">Rest on the move<em class="cnt">4</em></button></div>
      <div class="row left" style="left:${X(121)};top:${Y(470)}"><button class="pill ghost" data-go="0">Pass it to the next group →</button></div>` },
];

const $ = (id) => document.getElementById(id);
let now = 0;

// ───────── 게이지 바 ─────────
function renderSteps() {
  const btn = (s, i) => `<button data-go="${i}" class="${i < now ? "done" : ""}" ${i === now ? 'aria-current="step"' : ""} title="${s.label}">${s.label}</button>`;
  const p1 = SLIDES.map((s, i) => s.part === 1 ? btn(s, i) : "").join("");
  const p2 = SLIDES.map((s, i) => s.part === 2 ? btn(s, i) : "").join("");
  $("steps").innerHTML = `<div class="part">${p1}</div><span class="gap"></span><div class="part">${p2}</div>`;
}

// ───────── 페이지 전환: 모든 것이 이어지며 바뀐다 (바로 생기거나 사라지는 것 없음) ─────────
// 1) 나가기: 캡슐은 끝에서부터 하나씩 점으로 줄어 사라지고, 글자는 흐려지며 사라진다
// 2) 이어지는 요소(data-k가 같은 것)는 사라지지 않고 새 자리·크기로 흘러간다
// 3) 들어오기: 글자는 흐림 → 또렷, 캡슐은 점 → 캡슐(빛나는 테두리) → 안정, 메모는 점 → 캡슐 → 사각형 → 포스트잇
const EASE = "cubic-bezier(.3,.7,.2,1)";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let token = 0, started = false, busy = false, enteredAt = 0;

// ───────── ccid-postit 앱 (postit/index.html) ─────────

// ccid-postit 화면을 앞부분(Waiting~With team)의 스타일로 맞추는 덮어쓰기
const APP_CSS = `
.top{visibility:hidden}.sim{display:none!important}
:root{--base:#14161D;--plum:#4A3550;--navy:#1C2747;--blue:#2E6FC9;--periwinkle:#8FB0FF;--pink:#F7A3C6;--salmon:#FFB392;--coral:#FF7D5A;--amber:#FF9D6B;--rim:#FF8A5C;--ink:#F5F3F8;--ink-2:rgba(245,243,248,.6);--ink-3:rgba(245,243,248,.38);
  --font:"Wanted Sans",system-ui,sans-serif}
:root{color-scheme:dark}html,body{background:transparent!important}#light,.grain{display:none!important}
.headline{font-weight:400;letter-spacing:-.01em;text-shadow:none}
.headline .w{animation-duration:1s}
.eyebrow{text-transform:none;letter-spacing:0;font-size:14px;color:var(--ink-2)}
.eyebrow .dot{display:none}
.sub{font-size:clamp(15px,1.6vw,19px)}
.count .num{font-weight:400;background:linear-gradient(180deg,#fff 30%,#F7C9DC 70%,#FFB392);-webkit-background-clip:text;background-clip:text;color:transparent}
/* 캡슐: 어두운 몸통이 가장 넓고, 오른쪽 끝에서 파랑 → 분홍 → 흰빛 → 주황으로 번진다 */
.pill{padding:0 28px;font-weight:400;
  background:linear-gradient(90deg,#05060c 0%,#05060c 46%,#0c3d86 60%,#1f6fd0 70%,#c58bd0 80%,#f7bdd8 87%,#fff0f3 93%,#ffb392 98%,#ff8a5c 100%);
  box-shadow:0 0 22px -6px rgba(247,163,198,.55),inset 0 0 0 1px rgba(255,255,255,.06)}
.pill::after{display:none}
.pill em{background:rgba(255,255,255,.12)}
.pill .idx{color:#FFB392}
.pill.ghost{color:var(--ink);background:linear-gradient(#1b1e2a,#1b1e2a) padding-box,linear-gradient(90deg,rgba(255,255,255,.3),#f6a8c8 70%,#ff8a5c) border-box;border:2px solid transparent;box-shadow:0 0 18px -6px rgba(255,138,92,.5)}
.pill.primary{color:#24223b;font-weight:500;background:linear-gradient(90deg,#fff 0%,#fff4f7 45%,#f8d6e4 100%);box-shadow:0 0 22px -6px rgba(247,163,198,.6)}
.pillar-label{background:rgba(20,22,29,.55)}
/* 메모 카드: 연분홍 빛 */
.note-card{border-radius:14px;background:linear-gradient(165deg,rgba(255,214,228,.16),rgba(255,190,170,.05) 55%),rgba(20,22,29,.45)}
.note-card[data-color="blue"]{background:linear-gradient(165deg,rgba(143,176,255,.16),rgba(143,176,255,.04) 55%),rgba(20,22,29,.45)}
.meter-fill{background:linear-gradient(90deg,rgba(12,61,134,.7),rgba(197,139,208,.75) 55%,rgba(255,240,243,.95) 88%,#ffb392)}
/* 말하기: 원 없이 막대만 (앞부분의 Speak to enter와 같은 모양) */
.voice-orb{width:auto;height:40px;background:none!important;box-shadow:none!important}
.voice-orb::before,.voice-orb::after{display:none}
.voice-orb .bars i{width:2px;height:12px;box-shadow:none}
.voice-orb .bars i:nth-child(2){height:20px}
.talk{padding:6px 12px;color:var(--ink);font-size:15px}
.talk.on .voice-orb{transform:none;box-shadow:none}
.talk.on .bars i{width:4px;background:linear-gradient(180deg,#ffb392,#f7a3c6 45%,#5b8dff);box-shadow:0 0 12px rgba(247,163,198,.6)}
`;
const app = { el: null, ready: null, syncing: false };
function appWin() { try { return app.el?.contentWindow?.postit ?? null; } catch (e) { return null; } }
function loadApp() {
  if (app.ready) return app.ready;
  const f = document.createElement("iframe");
  f.id = "app"; f.title = "Post-it with a Robot"; f.src = "/postit?scenario=multicultural";
  document.body.appendChild(f);
  app.el = f;
  app.ready = new Promise((res) => {
    f.addEventListener("load", () => {
      try {   // 위쪽 막대(로고·제목)는 이 화면의 것을 쓴다
        const st = f.contentDocument.createElement("style");
        // 글꼴(Wanted Sans)은 _app에서 모든 페이지에 이미 실린다. 색·버튼·말하기를 앞부분과 같은 모양으로
        st.textContent = APP_CSS;
        f.contentDocument.head.appendChild(st);
      } catch (e) {}
      const t0 = performance.now();
      const poll = () => (appWin()?.stepper || performance.now() - t0 > 8000 ? res() : setTimeout(poll, 60));
      poll();
    });
  });
  return app.ready;
}
async function showApp(k) {
  await loadApp();
  const p = appWin();
  const sl = SLIDES[now];
  // 앱 장면이 원하는 순간(예: 메모를 내밀 때)이 올 때까지는 앱 글자를 감춰 둔다 (중간 화면이 휙 지나가지 않게)
  if (sl.waitFocus) document.body.classList.remove("app-on");
  if (p?.stepper && p.stepper.index !== k) p.stepper.goTo(k, { force: true });
  if (sl.waitFocus) {
    const t0 = performance.now();
    while (p?.bus?.state?.focus?.mode !== sl.waitFocus && performance.now() - t0 < 20000) {
      await wait(120);
      if (SLIDES[now] !== sl) return;
    }
  }
  document.body.classList.add("app-on");
}
function hideApp() { document.body.classList.remove("app-on"); }
// 앱 안에서 Simulate 버튼으로 넘기면 게이지도 따라간다. 끝에서 처음으로 돌아가면 이 화면도 처음으로.
setInterval(() => {
  if (!document.body.classList.contains("app-on")) return;
  const p = appWin(); if (!p?.stepper) return;
  const i = SLIDES.findIndex((sl) => sl.app === p.stepper.index);
  if (i >= 0 && i !== now) { now = i; renderSteps(); }
  if (i < 0 && p.stepper.index < SLIDES.find((sl) => sl.app != null).app) { hideApp(); go(0); }
}, 250);

async function go(i) {
  const target = Math.max(0, Math.min(SLIDES.length - 1, i));
  if (started && target === now) return;
  const tok = ++token;
  const s = SLIDES[target];
  if (s.app != null) {                       // ccid-postit 장면으로
    const fromApp = SLIDES[now]?.app != null;
    now = target; renderSteps();
    if (!fromApp && started) { busy = true; await exitLayer($("layer"), new Set()); busy = false; $("layer").innerHTML = ""; }
    if (tok !== token) return;
    started = true;
    showApp(s.app);
    return;
  }
  if (SLIDES[now]?.app != null) hideApp();
  const layer = $("layer");
  // 이어지는 요소의 지금 자리 기억
  const shared = {};
  layer.querySelectorAll("[data-k]").forEach((el) => (shared[el.dataset.k] = { rect: el.getBoundingClientRect(), text: el.textContent }));
  const keep = new Set([...s.html.matchAll(/data-k="([^"]+)"/g)].map((m) => m[1]));
  if (started && SLIDES[now].horizon >= 1 && !busy) {          // 지평선이 먼저 환하게 밝아진 뒤 넘어간다
    wakeAt = performance.now();
    busy = true; await wait(750); busy = false;
    if (tok !== token) return;
  }
  now = target;            // 배경(블롭·빛)은 바로 다음 모양으로 흘러가기 시작
  renderSteps();
  $("status").textContent = s.status;
  $("listen").classList.toggle("on", !!s.listening);
  $("hint").textContent = s.hint ?? $("hint").textContent;
  $("hint").style.opacity = s.hint ? 1 : 0;
  $("listen").style.opacity = s.hint ? 0 : 1;
  if (started && !busy) { busy = true; await exitLayer(layer, keep); busy = false; }
  if (tok !== token) return;
  started = true;
  layer.innerHTML = s.html;
  enteredAt = performance.now();
  enterLayer(layer, shared, s, tok);
}

function fadeOut(el, delay = 0) {
  return el.animate([{ opacity: getComputedStyle(el).opacity, filter: "blur(0px)" }, { opacity: 0, filter: "blur(10px)", translate: "0 -6px" }],
    { duration: 480, delay, easing: EASE, fill: "forwards" }).finished.catch(() => {});
}
function fadeIn(el, delay = 0, dur = 800) {
  return el.animate([{ opacity: 0, filter: "blur(12px)", translate: "0 10px" }, { opacity: 1, filter: "blur(0px)", translate: "0 0" }],
    { duration: dur, delay, easing: EASE, fill: "backwards" }).finished.catch(() => {});
}
// 줄(.row·.pills)의 폭과 시작점을 고정해서 캡슐이 자라고 줄어들 때 다른 것이 밀리지 않게 한다
function lockRows(root) {
  root.querySelectorAll(".row,.pills").forEach((c) => {
    if (c.style.width.endsWith("px")) return;
    c.style.width = "max-content";                     // 내용만큼의 폭을 재고
    c.style.width = c.getBoundingClientRect().width + "px";
    c.style.justifyContent = "flex-start";
  });
}
function wrapLabel(p) { if (!p.querySelector(".lbl")) p.innerHTML = `<span class="lbl">${p.innerHTML}</span>`; return p.querySelector(".lbl"); }

async function shrinkPill(p, delay) {
  await wait(delay);
  wrapLabel(p).style.opacity = 0;
  const w = p.offsetWidth, h = p.offsetHeight;
  p.style.padding = "0";
  await p.animate([{ width: w + "px" }, { width: h + "px" }], { duration: 420, easing: EASE, fill: "forwards" }).finished.catch(() => {});
  await p.animate([{ scale: 1, opacity: 1 }, { scale: 0, opacity: 0 }], { duration: 320, easing: "cubic-bezier(.5,0,.8,.4)", fill: "forwards" }).finished.catch(() => {});
}
async function growPill(p, full, delay) {
  const lbl = wrapLabel(p), h = p.offsetHeight;
  p.style.width = h + "px"; p.style.padding = "0"; p.style.opacity = 0; lbl.style.opacity = 0;
  await wait(delay);
  p.style.opacity = "";
  p._born = performance.now();
  p.animate([{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], { duration: 420, easing: EASE, fill: "backwards" });
  await wait(300);
  p.style.width = full + "px"; p.style.padding = "";
  p.animate([{ width: h + "px" }, { width: full + "px" }], { duration: 650, easing: EASE });
  setTimeout(() => (lbl.style.opacity = 1), 380);
}

// 보이스 비주얼라이저: 'Speak to enter'가 사라지고 막대가 커져 색으로 일렁이며 'Listening…'으로, 그리고 돌아온다
// Refine: 들은 말이 다 뜬 뒤 → 'Speak to enter'가 Listening으로 변했다 돌아오고 → 하나(keeper)만 남기고 나머지는 흐려진다
async function refineMoment(tok, delay) {
  await voiceMoment(tok, delay, 2400);
  if (tok !== token) return;
  await wait(500); if (tok !== token) return;
  document.querySelectorAll("#layer .field .pill:not(.keeper)").forEach((p, i) =>
    p.animate([{ opacity: 1, filter: "blur(0px)" }, { opacity: 0, filter: "blur(8px)" }], { duration: 1200, delay: i * 140, easing: EASE, fill: "forwards" }));
}

async function voiceMoment(tok, delay, dur) {
  const box = $("listen");
  await wait(delay); if (tok !== token) return;
  box.classList.add("voicing");          // 막대가 커지고 색이 번지며, 문구가 Listening…으로 겹쳐 바뀐다
  await wait(dur);
  box.classList.remove("voicing");       // 같은 길로 천천히 돌아온다
}

// 메모 카드: 화면 밖 위에서 내려와 살짝 흔들리며 자리 잡는다 / 나갈 때는 다시 위로
async function growMemo(m, delay) {
  const lines = [...m.children];
  const from = -(m.getBoundingClientRect().bottom + 60);
  m.style.opacity = 0;
  await wait(delay);
  m.style.opacity = "";
  m.animate([
    { translate: `0 ${from}px`, rotate: "-14deg" },
    { translate: "0 14px", rotate: "3deg", offset: 0.62 },
    { translate: "0 -4px", rotate: "-6deg", offset: 0.82 },
    { translate: "0 0", rotate: "-4deg" },
  ], { duration: 1500, easing: "cubic-bezier(.25,.7,.3,1)", fill: "backwards" });
  lines.forEach((l, i) => l.animate([{ opacity: 0, scale: "0.3 1" }, { opacity: 1, scale: "1 1" }], { duration: 450, delay: 1100 + i * 90, fill: "backwards" }));
}
function shrinkMemo(m) {
  const to = -(m.getBoundingClientRect().bottom + 60);
  return m.animate([{ translate: "0 0", rotate: "-4deg" }, { translate: "0 10px", rotate: "-2deg", offset: 0.2 }, { translate: `0 ${to}px`, rotate: "-12deg" }],
    { duration: 800, easing: "cubic-bezier(.5,0,.7,.3)", fill: "forwards" }).finished.catch(() => {});
}

async function exitLayer(layer, keep) {
  lockRows(layer);
  const jobs = [];
  const pills = [...layer.querySelectorAll(".pill,.cta")].filter((p) => !keep.has(p.dataset.k)).reverse();
  pills.filter((p) => parseFloat(getComputedStyle(p).opacity) < 0.05).forEach((p) => (p.style.visibility = "hidden"));
  const live = pills.filter((p) => p.style.visibility !== "hidden");
  live.forEach((p, i) => jobs.push(shrinkPill(p, i * 170)));
  const memo = layer.querySelector(".memo");
  if (memo) jobs.push(shrinkMemo(memo));
  const texts = [...layer.querySelectorAll(":scope > :not(.row):not(.pills):not(.memo):not(.cta):not(.field):not(.ncap), .row > :not(.pill), .ncap > em")].filter((el) => !keep.has(el.dataset.k));
  texts.forEach((el, i) => jobs.push(fadeOut(el, pills.length * 120 + i * 60)));
  await Promise.all(jobs);
}

function enterLayer(layer, shared, s, tok) {
  lockRows(layer);
  const pills = [...layer.querySelectorAll(".pill,.cta")];
  const full = pills.map((p) => p.getBoundingClientRect().width);
  let t = 0;
  // 이어지는 요소: 예전 자리에서 새 자리로 흘러간다
  const flowed = new Set();
  layer.querySelectorAll("[data-k]").forEach((el) => {
    const old = shared[el.dataset.k];
    if (!old) return;
    flowed.add(el);
    const r = el.getBoundingClientRect();
    const dx = old.rect.left + old.rect.width / 2 - (r.left + r.width / 2), dy = old.rect.top + old.rect.height / 2 - (r.top + r.height / 2);
    const sc = old.rect.height / r.height;
    const changed = old.text !== el.textContent;
    el.animate([{ translate: `${dx}px ${dy}px`, scale: sc, filter: changed ? "blur(6px)" : "blur(0px)" }, { translate: "0 0", scale: 1, filter: "blur(0px)" }],
      { duration: 1000, easing: EASE });
    t = 350;
  });
  // Listening 첫 등장: 질문만 가운데에 있다가 살짝 위로, 그다음 줄이 생긴다
  const q = layer.querySelector('[data-k="q"]');
  if (s.intro === "listen" && q && !flowed.has(q)) {
    fadeIn(q, 0, 900);
    // 질문만 가운데 → 아래의 보이스 비주얼라이저가 커져 듣는다 → 질문이 위로, 그다음 키워드·캡슐
    q.animate([{ translate: `0 ${innerHeight * 0.06}px` }, { translate: `0 ${innerHeight * 0.06}px`, offset: 0.78 }, { translate: "0 0" }], { duration: 4600, easing: EASE });
    flowed.add(q);
    voiceMoment(tok, 900, 2700);
    t = 4300;
  }
  // 글자들: 흐림 → 또렷
  const texts = [...layer.querySelectorAll(":scope > :not(.row):not(.pills):not(.memo):not(.cta):not(.field):not(.ncap), .row > :not(.pill), .ncap > em")].filter((el) => !flowed.has(el));
  const lateBy = (el) => (el.closest('.later') && s.splitAt ? s.splitAt + 600 : 0);
  texts.forEach((el, i) => fadeIn(el, t + i * 120 + lateBy(el)));
  // 캡슐들: 점에서 하나씩 자라난다
  let d = t + Math.min(texts.length, 3) * 120 + 250;
  pills.forEach((p, i) => { if (flowed.has(p)) return; const lb = lateBy(p); if (lb && d < lb + 300) d = lb + 300; growPill(p, full[i], d); d += 520; });
  if (s.intro === "refine") refineMoment(tok, d + 900);
  if (s.intro === "heard") voiceMoment(tok, 400, 2600);
  // 메모: 점 → 캡슐 → 사각형 → 포스트잇
  const memo = layer.querySelector(".memo");
  if (memo) growMemo(memo, t);
}

document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-go]");
  if (!b) return;
  const g = b.dataset.go;
  go(g[0] === "+" || g[0] === "-" ? now + Number(g) : Number(g));
});
addEventListener("keydown", (e) => {
  if (e.key === "ArrowRight") go(now + 1);
  if (e.key === "ArrowLeft") go(now - 1);
});

// ───────── WebGL ─────────
const FRAG = `
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform float uPhase;
uniform vec4 uRing;  // x: 테 두께, y: 세기, z: 사운드 웨이브 정도(0~1), w: 밝아짐(인사이트)
uniform vec4 uPulse; // x: 펄스 위상(0..1), y: 펄스 세기, z: 목소리 반응(0..1)
uniform vec4 uCap;   // 큰 캡슐: 중심 x,y(px), 반폭, 반높이
uniform float uCapMix; // 0 구 ~ 1 캡슐
uniform vec2 uHor;   // x: 지평선 화면 정도(0..1), y: 깨어나며 밝아짐(0..1)
uniform float uSoft; // 0 선명 ~ 1 흐리고 밝은 띠가 넓음 (Waiting)
uniform vec4 uBlob;  // x: 중심 x(0..1), y: 위쪽 끝 y(0..1), z: 반지름(화면 폭 비율), w: 일렁임 정도
uniform vec4 uBlob3; // 세 번째 구 (방향대로 다시 볼 때)
uniform vec4 uBlob2; // 두 번째 구: x, y, z 같은 뜻, w: 존재(0..1). 갈라질 때 쓴다
uniform vec4 uL[6]; uniform vec4 uK[6];
uniform vec4 uP[10];  // 캡슐 버튼: 중심 x,y(px), 반폭, 반높이
uniform vec4 uPS[10]; // 캡슐 버튼: 종류(0 오른쪽 빛, 2 왼쪽 빛, 3 테두리형, 4 테두리형 파랑), 보임(0..1), 씨앗, 생성 하이라이트(0..1)

// ── 노이즈 ──
vec2 h2(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return -1.+2.*fract(sin(p)*43758.5453);}
float gnoise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(dot(h2(i),f),dot(h2(i+vec2(1,0)),f-vec2(1,0)),u.x),mix(dot(h2(i+vec2(0,1)),f-vec2(0,1)),dot(h2(i+vec2(1,1)),f-vec2(1,1)),u.x),u.y);}
const mat2 ROT=mat2(.8,.6,-.6,.8);
float fbm3(vec2 p){float v=0.,a=.5;for(int i=0;i<3;i++){v+=a*gnoise(p);p=ROT*p*1.9;a*=.5;}return v;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}

// ── 색 (선형 공간) ──
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
vec3 srgb(vec3 c){return pow(max(c,0.),vec3(1./2.2));}
// 테의 띠: 0 = 맨 바깥(주황) → 분홍 → 밝은 분홍 → 파랑 → 1 = 안쪽 남색
vec3 rim(float t){
  float s=uSoft;
  vec3 O=lin(vec3(1.,.47,.29)), P=lin(vec3(.97,.66,.82)), W=lin(vec3(.96,.84,.9)), B=lin(vec3(.27,.52,.8)), N=lin(vec3(.13,.16,.27));
  vec3 c=mix(O,P,smoothstep(0.,.06+.06*s,t));
  c=mix(c,W,smoothstep(.06+.02*s,.15+.08*s,t));
  c=mix(c,B,smoothstep(.17+.28*s,.45+.45*s,t));
  return mix(c,N,smoothstep(.5+.45*s,1.2+.4*s,t));
}
vec3 glowA(float t){ // 가운데 캡슐: 복숭아·분홍 → 파랑
  vec3 C=lin(vec3(1.,.72,.62)),P=lin(vec3(.95,.6,.82)),B=lin(vec3(.33,.55,.9));
  return mix(mix(C,P,smoothstep(0.,.45,t)),B,smoothstep(.45,1.,t));}
vec3 violet(float t){vec3 P=lin(vec3(.92,.58,.86)),L=lin(vec3(.62,.5,.95)),R=lin(vec3(.35,.45,.9));
  return mix(mix(P,L,smoothstep(0.,.5,t)),R,smoothstep(.5,1.,t));}
vec3 cool(float t){vec3 L=lin(vec3(.55,.72,1.)),R=lin(vec3(.3,.52,.88)),B=lin(vec3(.2,.3,.6));
  return mix(mix(L,R,smoothstep(0.,.5,t)),B,smoothstep(.5,1.,t));}

// 구 하나까지의 거리 (바깥 +, 안쪽 -). 낮은 주파수의 물결만 겹쳐 매끈하게 일렁인다
float blobDist(vec2 px,vec3 b,float m,float seed,float ph){
  float W=uRes.x,H=uRes.y;
  float R0=b.z*W;
  vec2 c0=vec2(b.x*W,b.y*H+R0);
  vec2 dv=px-c0; float ang=atan(dv.y,dv.x);
  vec2 dir=vec2(cos(ang),sin(ang));       // 각도 대신 방향으로 노이즈를 읽어 이음매가 없다
  float k=sin(2.*ang+ph*.31+seed)*.03+sin(3.*ang-ph*.23+1.+seed)*.022+sin(4.*ang+ph*.17+2.)*.01
         +gnoise(dir*1.1+vec2(ph*.11,-ph*.08)+seed)*.06+gnoise(dir*2.+ph*.25)*.012*uPulse.z;
  return (length(dv)-R0*(1.+m*k))/H;
}
// 부드러운 합집합: 두 구가 가까우면 끈적하게 이어진다 (gooey)
float sdRound(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}

void main(){
  float W=uRes.x,H=uRes.y,M=min(W,H);
  vec2 px=vec2(gl_FragCoord.x,H-gl_FragCoord.y);
  vec2 uv=px/M;
  float ph=uPhase;

  // 바탕: 거의 검은 남색, 아래로 갈수록 조금 푸르게
  vec3 col=mix(lin(vec3(.098,.11,.135)),lin(vec3(.11,.125,.18)),px.y/H);
  float hz=uHor.x, wk=uHor.y;
  float hb=.5+.5*sin(uTime*1.15-1.57); hb=hb*hb*(3.-2.*hb);  // 지평선의 숨: 약 5.5초에 한 번, 크게 밝아졌다 돌아온다
  vec3 sky=mix(lin(vec3(.055,.06,.095)),lin(vec3(.16,.19,.32)),smoothstep(.05,.62,px.y/H));
  col=mix(col,sky*(.9+.16*hb+.5*wk),hz);                   // 하늘도 함께 숨 쉰다

  // ── 펄스 ──
  float pp=uPulse.x, amt=uPulse.y;
  float env=.5-.5*cos(6.2831853*pp);            // 부드럽게 차오르고 부드럽게 가라앉는다
  env=env*env*(3.-2.*env);
  float voice=uPulse.z*.25*(.5+.5*gnoise(vec2(uTime*.45,1.7)));   // 듣는 중: 아주 느린 밝기 흔들림
  float beat=env+voice;

  // ── 큰 원호 (테) ──
  // ── 블롭: 큰 구. 두 번째 구가 있으면 끈적하게 갈라지고 이어진다 ──
  float m=uBlob.w*.2;
  float d1=blobDist(px,uBlob.xyz,m,0.,ph);
  float d2=blobDist(px,uBlob2.xyz,m,3.7,ph)+(1.-uBlob2.w)*3.;
  float d=smin(d1,d2,.11*uBlob2.w+.001);
  float d3=blobDist(px,uBlob3.xyz,m,7.1,ph)+(1.-uBlob3.w)*3.;
  d=smin(d,d3,.11*uBlob3.w+.001);
  // 사운드 웨이브: 거의 일직선인 거대한 블롭의 테두리 일부가 소리처럼 출렁인다 (양 끝은 잔잔)
  float xn=px.x/W;
  float taper=pow(sin(3.1415927*clamp(xn,0.,1.)),1.6);
  float sw=(.2+.8*taper)*(.045*sin(xn*3.4+uTime*.32)+.022*sin(xn*5.7-uTime*.45+1.3)+.008*sin(xn*9.-uTime*.6));   // 크고 느린 굴곡
  d+=uRing.z*sw;
  // 구 → 큰 캡슐: 키워드를 두르는 캡슐 모양으로 바뀐다 (가장자리는 아주 살짝만 일렁임)
  if(uCapMix>.001){
    vec2 cp=px-uCap.xy;
    float dc=sdRound(cp,uCap.zw,uCap.w)/H;          // 반듯한 캡슐
    float cm=smoothstep(0.,1.,uCapMix);
    d=mix(d,dc,cm);
  }
  float band=uRing.x*1.55*(1.+.5*uSoft)*mix(1.,.42,uCapMix)*mix(1.,.2,hz);   // 지평선에서는 흰 띠를 얇게
  float bw=.0015+.02*uSoft;
  float inside=smoothstep(bw,-bw,d);  // 경계 (Waiting에서는 흐리게)
  // 원 안의 흐름장: 도메인 워핑으로 색 띠가 안쪽에서 천천히 밀려들고 빠져나간다
  vec2 fq=uv*.6+vec2(ph*.035,-ph*.028);
  vec2 wq=vec2(gnoise(fq*1.2+ph*.05),gnoise(fq*1.2+vec2(5.2,1.3)-ph*.045));
  float fl=fbm3(fq+1.7*wq);
  float fl2=fbm3(fq*1.4-1.2*wq+vec2(3.1,7.7)+ph*.03);
  float tb=-d/band;
  float t=clamp(tb+(fl*.75+fl2*.25)*smoothstep(.15,.7,tb),0.,2.);  // 테 근처는 또렷하게, 안쪽만 흐른다
  vec3 rc=rim(t);
  float ia=inside*smoothstep(2.,.6,t)*uRing.y*(1.-.35*hz);
  col=mix(col,rc,clamp(ia*(1.-hz*.28*(1.-hb)),0.,1.));
  // 깊은 안쪽: 남색 위로 파랑·자주 그라디언트가 일렁인다
  vec3 deep=mix(lin(vec3(.13,.16,.29)),lin(vec3(.24,.36,.62)),smoothstep(-.3,.3,fl));
  deep=mix(deep,lin(vec3(.42,.28,.44)),smoothstep(-.15,.35,fl2)*.7);
  col=mix(col,deep,inside*smoothstep(.5,1.4,t)*.9);
  // 바깥: 주황 테 끝이 얇게 번진다
  float oa=(1.-inside)*(exp(-max(d,0.)/(.005+.025*uSoft))*.9+exp(-max(d,0.)/(.05+.05*uSoft))*.16)*uRing.y*(1.+amt*.45*beat)*(1.-hz*.28*(1.-hb));
  col=mix(col,lin(vec3(1.,.5,.32)),clamp(oa,0.,1.));
  // 지평선 위의 대기: 복숭아 → 분홍 → 라벤더로 위로 번지고, 숨 쉬듯 높이와 밝기가 오르내린다
  if(hz>.001){
    float od=max(d,0.);
    float hgt=.09+.06*hb+.12*wk;
    vec3 ac=mix(lin(vec3(1.,.62,.45)),lin(vec3(.93,.58,.72)),smoothstep(0.,.05,od));
    ac=mix(ac,lin(vec3(.42,.45,.78)),smoothstep(.04,.22,od));
    float at=exp(-od/hgt)*(1.-inside);
    col=mix(col,ac,clamp(at*hz*(.32+.32*hb+.45*wk),0.,1.));
    // 지평선 아래는 어둡게 가라앉는다
    col=mix(col,lin(vec3(.04,.045,.075)),inside*hz*smoothstep(-.02,.26,-d)*(.85-.3*wk));   // 아래는 부드럽게 어두워진다
  }
  // 펄스 파동: 테에서 출발해 안쪽으로 번진다
  // 테 자체의 발광
  // 글로우: 테 주변이 천천히 밝아졌다 어두워진다 (형태·두께는 그대로)
  col+=rim(.1)*(exp(-abs(d)/(.01+.04*uSoft))*(.18+.12*uSoft)+exp(-abs(d)/.06)*.1*amt*beat)*uRing.y*(1.+amt*.5*beat);

  // ── 아래쪽 자주빛 ──
  vec2 bq=(px-vec2(.52*W,1.04*H))/vec2(.42*W,.26*H);
  float bl=exp(-dot(bq,bq)*1.4)*(.5+.08*sin(ph*.4));
  col=mix(col,lin(vec3(.34,.23,.32)),bl*.8);

  // ── 화면 가장자리의 옅은 빛 ──

  // ── 빛 덩어리 (가운데 캡슐 / 사람들이 보는 곳 / 묶음) ──
  for(int i=0;i<6;i++){
    vec4 L=uL[i]; vec4 K=uK[i];
    if(K.y<.01) continue;
    vec2 c=(px-vec2(L.x*W,L.y*H))/H/vec2(L.z,L.w);
    vec2 w=vec2(fbm3(c*.8+float(i)*4.1+ph*.12),fbm3(c*.8-float(i)*2.7-ph*.1));
    float cap=K.z; float isCap=step(.01,cap); float fi=float(i);
    c-=isCap*vec2(.07*sin(ph*.19+fi)+.03*sin(ph*.43),.05*cos(ph*.23+fi*1.7));
    cap*=1.+.16*sin(ph*.37)+.07*sin(ph*.71+1.3);
    c.y+=isCap*(.10*sin(c.x*1.9+ph*.55)+.05*sin(c.x*3.7-ph*.8));
    c.y*=1.+isCap*(.12*sin(ph*.29+c.x*1.2));
    c.x*=1.+isCap*(.06*cos(ph*.33));
    c+=w*mix(.5,.3,isCap);
    float r=length(vec2(c.x-clamp(c.x,-cap,cap),c.y));
    float tt=clamp(r,0.,1.);
    float al=K.y*exp(-r*r*2.6)*smoothstep(1.25,.2,r);
    vec3 lc=K.x<.5?glowA(tt):(K.x<1.5?violet(tt):(K.x<2.5?cool(tt):(K.x<3.5?rim(.04+tt*.5):(K.x<4.5?mix(rim(0.),rim(.07),tt):mix(rim(.48),rim(.72),tt)))));   // 3 테두리 색 전체, 4 테두리의 주황, 5 테두리의 파랑
    col+=lc*al*.42;                       // 어둠 위에서는 더해서 빛나게
  }

  // 인사이트: 유일하게 밝아지는 화면
  col=mix(col,col*1.35+lin(vec3(.03,.035,.06)),uRing.w*.6);

  // ── 캡슐 버튼: 끝에 고인 빛이 천천히 일렁이고, 테두리에 얇은 하이라이트와 바깥 글로우 ──
  vec3 PEACH=lin(vec3(1.,.74,.58)),PNK=lin(vec3(.98,.72,.88)),BLU=lin(vec3(.12,.42,.95)),NAV=lin(vec3(.035,.04,.1));
  for(int i=0;i<10;i++){
    vec4 P=uP[i]; vec4 S=uPS[i];
    if(S.y<.01) continue;
    vec2 lp=px-P.xy; float hw=P.z, hh=P.w;
    float sd=sdRound(lp,vec2(hw,hh),hh);
    if(sd>hh*2.) continue;
    float a=S.y;
    float br=1.+.06*sin(uTime*1.1+S.z*3.);
    if(S.x>4.5){
      // 밝은 채움: 흰색 → 연분홍, 은은한 글로우
      float tx=clamp(lp.x/hw*.5+.5,0.,1.);
      vec3 lf=mix(lin(vec3(1.,.98,.99)),lin(vec3(.96,.83,.9)),smoothstep(.1,1.,tx));
      float fa=smoothstep(1.2,-1.2,sd)*a;
      col=mix(col,lf,fa);
      col+=PNK*exp(-max(sd,0.)/(hh*.45))*.18*a*br;
    } else if(S.x>2.5){
      // 테두리형: 어두운 몸통 + 그라디언트 링
      float tx=clamp(lp.x/hw*.5+.5,0.,1.);
      vec3 rc=S.x>3.5? mix(mix(PNK,lin(vec3(.8,.75,.95)),smoothstep(.2,.6,tx)),BLU,smoothstep(.55,1.,tx))
                     : mix(mix(lin(vec3(.42,.44,.54)),PNK,smoothstep(.2,.7,tx)),lin(vec3(1.,.55,.36)),smoothstep(.65,1.,tx));
      float fa=smoothstep(1.2,-1.2,sd)*a;
      col=mix(col,lin(vec3(.1,.11,.155)),fa);
      col=mix(col,rc,exp(-abs(sd+1.2)/1.1)*a*.95);
      col+=rc*exp(-max(sd,0.)/(hh*.4))*.14*a*smoothstep(-hw,hw,lp.x)*br;
    } else {
      float xl=S.x>1.5? -lp.x : lp.x;   // 2 = 왼쪽 끝에 빛
      // 빛의 형태: 오른쪽 끝의 둥근 모양을 그대로 왼쪽으로 옮긴 곡선들 ")))" 을 따라 색 띠가 겹친다
      float cx=hw-hh;                                             // 오른쪽 반원의 중심
      float arcX=cx+sqrt(max(hh*hh-lp.y*lp.y,0.));                // 이 높이에서 오른쪽 끝의 x
      float n=fbm3(lp/hh*.5+vec2(uTime*.14+S.z,uTime*.09));
      float u=(arcX-xl)/(2.*hw)/br+n*.06+(abs(lp.y)/hh)*.04;                 // 0 = 오른쪽 끝 → 1 = 왼쪽 끝 (캡슐 길이 비율)
      vec3 ORG=lin(vec3(1.,.56,.36)),WHT=lin(vec3(1.,.93,.95)),PK=lin(vec3(1.,.72,.88)),DBL=lin(vec3(.06,.42,.78)),BOD=lin(vec3(.025,.03,.07));
      // 레퍼런스처럼: 끝 주황 → 흰빛 → 분홍 → 파랑, 그리고 가장 넓은 어두운 몸통 (왼쪽 절반 이상)
      vec3 au=ORG;
      // 경계를 아주 넓게 겹쳐 색끼리 흐릿하게 번진다
      au=mix(au,WHT,smoothstep(-.02,.09,u));
      au=mix(au,PK,smoothstep(.02,.2,u));
      au=mix(au,DBL,smoothstep(.1,.36,u));
      au=mix(au,BOD,smoothstep(.24,.62,u));
      float fa=smoothstep(1.2,-1.2,sd)*a;
      col=mix(col,au,fa);
      float side=smoothstep(-hw*.3,hw,xl);
      col+=mix(lin(vec3(.22,.24,.36)),PNK,side)*exp(-abs(sd+.9)/1.)*.32*a;           // 테두리 하이라이트
      col+=mix(BLU,PNK,.55)*exp(-max(sd,0.)/(hh*.45))*.3*a*side*(1.-fa)*br;           // 바깥 글로우
    }
    // 생성 하이라이트: 점에서 캡슐로 자라는 동안 빛나는 테두리 (스케치의 초록 테두리 자리)
    float hl=S.w*a;
    col+=mix(PNK,PEACH,.45)*(exp(-abs(sd+1.)/1.4)*.95+exp(-max(sd,0.)/(hh*.55))*.35)*hl;
  }

  col=col/(1.+col*.25);                 // 부드러운 톤 매핑
  col=srgb(col);
  float g=ign(gl_FragCoord.xy+fract(uTime*7.31)*vec2(113.,71.))-.5;
  col+=g*.03;
  gl_FragColor=vec4(col,1.);
}`;

const VERT = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
const canvas = $("gl");
const gl = canvas.getContext("webgl", { antialias: false });
const loc = {};
if (gl) {
  const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const pl = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(pl);
  gl.vertexAttribPointer(pl, 2, gl.FLOAT, false, 0, 0);
  for (const n of ["uRes", "uTime", "uPhase", "uRing", "uPulse", "uBlob", "uBlob2", "uBlob3", "uSoft", "uHor", "uCap", "uCapMix", "uP", "uPS", "uL", "uK"]) loc[n] = gl.getUniformLocation(prog, n);
}
function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  if (gl) gl.viewport(0, 0, canvas.width, canvas.height);
}
const ro = new ResizeObserver(resize);
ro.observe(document.body);

// 빛·테두리·펄스 값은 슬라이드가 바뀔 때 부드럽게 따라간다
const slots = Array.from({ length: 6 }, () => ({ id: null, x: 0.5, y: 0.5, sx: 0.1, sy: 0.1, k: 0, i: 0, cap: 0 }));
const ring = { w: 0.12, s: 0, bright: 0, line: 0, soft: 0.7, _skip: 0 };
const blob = { x: 0.5, y: 0.8, r: 1.9, m: 0 };
const blob2 = { x: 0.5, y: 0.8, r: 1.9, a: 0 };
const blob3 = { x: 0.5, y: 0.8, r: 1.9, a: 0 };
const hor = { v: 1, wake: 0 };
let wakeAt = 0;
const cap = { x: 0, y: 0, w: 0, h: 0, m: 0 };
const textRange = document.createRange();

const pulse = { phase: 0, a: 0, v: 0 };
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
let phase = 0, last = performance.now();

function frame(t) {
  const dt = Math.min(0.1, (t - last) / 1000);
  last = t;
  const s = SLIDES[now];
  const ease = 1 - Math.exp(-dt * 2.2);
  const breath = 0.5 + 0.5 * Math.sin(t / 1400);

  for (const target of s.L) {
    const b = target.breath ? breath : 0;
    const tg = { ...target, sx: target.sx + 0.012 * b, sy: target.sy + 0.012 * b, i: target.i + 0.08 * b, cap: target.cap ?? 0 };
    let slot = slots.find((o) => o.id === tg.id) ?? slots.find((o) => o.i < 0.02) ?? slots[5];
    if (slot.id !== tg.id) Object.assign(slot, { id: tg.id, x: tg.x, y: tg.y, sx: tg.sx * 0.6, sy: tg.sy * 0.6, cap: tg.cap });
    slot.k = tg.k;
    for (const key of ["x", "y", "sx", "sy", "i", "cap"]) slot[key] += (tg[key] - slot[key]) * ease;
  }
  for (const o of slots) if (!s.L.some((l) => l.id === o.id)) { o.i += (0 - o.i) * ease; if (o.i < 0.02) o.id = null; }

  const e2 = 1 - Math.exp(-dt * 1.6);
  ring.w += (s.ring.w - ring.w) * e2;
  ring.s += (s.ring.s - ring.s) * e2;
  ring.bright += ((s.ring.bright ?? 0) - ring.bright) * e2;
  ring.line += ((s.line ?? 0) - ring.line) * (1 - Math.exp(-dt * 3));
  ring.soft += ((s.soft ?? 0) - ring.soft) * (1 - Math.exp(-dt * 2.4)); // 한 줄 ↔ 원
  pulse.a += (s.pulse.a - pulse.a) * e2;
  pulse.v += (s.pulse.v - pulse.v) * e2;
  pulse.phase = (pulse.phase + dt / s.pulse.p * (reduced ? 0.3 : 1)) % 1;
  // 블롭: 슬라이드마다 위치·크기·일렁임이 달라 넘길 때 형태가 변하며 옮겨 간다
  // 거대한 블롭(Waiting)에서 구가 될 때는 빠르게, 그 밖의 이동은 천천히
  const splitNow = !s.splitAt || performance.now() - enteredAt > s.splitAt;
  const B = !splitNow && s.blobFirst ? s.blobFirst : s.blob, e3 = 1 - Math.exp(-dt * (Math.max(B.r, blob.r) > 1.2 ? 3.2 : 0.9));
  blob.x += (B.x - blob.x) * e3; blob.y += (B.y - blob.y) * e3; blob.r += (B.r - blob.r) * e3;
  blob.m += (B.m - blob.m) * e3;
  // 두 번째 구: 있으면 첫 번째 구에서 빠져나와 제자리로, 없으면 다시 첫 번째 구로 합쳐진다
  const B2 = splitNow ? s.blob2 : null;
  if (B2 && blob2.a < 0.02) Object.assign(blob2, { x: blob.x, y: blob.y, r: blob.r });
  const T2 = B2 ?? blob;
  blob2.x += (T2.x - blob2.x) * e3; blob2.y += (T2.y - blob2.y) * e3; blob2.r += (T2.r - blob2.r) * e3;
  blob2.a += ((B2 ? 1 : 0) - blob2.a) * e3;
  // 세 번째 구: 두 번째 구에서 갈라져 나온다
  const B3 = splitNow ? s.blob3 : null;
  if (B3 && blob3.a < 0.02) Object.assign(blob3, { x: blob2.x, y: blob2.y, r: blob2.r });
  const T3 = B3 ?? blob2;
  blob3.x += (T3.x - blob3.x) * e3; blob3.y += (T3.y - blob3.y) * e3; blob3.r += (T3.r - blob3.r) * e3;
  blob3.a += ((B3 ? 1 : 0) - blob3.a) * e3;
  phase += dt * (reduced ? 0.15 : 0.8);

  if (gl) {
    const Lv = new Float32Array(24), Kv = new Float32Array(24);
    slots.forEach((o, i) => { Lv.set([o.x, o.y, Math.max(o.sx, 0.01), Math.max(o.sy, 0.01)], i * 4); Kv.set([o.k, Math.max(0, o.i), Math.max(0, o.cap), 0], i * 4); });
    gl.uniform2f(loc.uRes, canvas.width, canvas.height);
    gl.uniform1f(loc.uTime, t / 1000);
    gl.uniform1f(loc.uPhase, phase);
    gl.uniform4f(loc.uRing, ring.w, ring.s, ring.line, ring.bright);
    gl.uniform4f(loc.uPulse, pulse.phase, reduced ? pulse.a * 0.3 : pulse.a, pulse.v, 0);
    gl.uniform4f(loc.uBlob, blob.x, blob.y, blob.r, reduced ? blob.m * 0.3 : blob.m);
    gl.uniform1f(loc.uSoft, ring.soft);
    // 지평선: Waiting에서만. 넘어가기 직전에 밝아지고(wake), 넘어가면 서서히 사라진다
    hor.v += ((s.horizon ?? 0) - hor.v) * (1 - Math.exp(-dt * 1.6));
    const waking = wakeAt && performance.now() - wakeAt < 1800;
    hor.wake += ((waking ? 1 : 0) - hor.wake) * (1 - Math.exp(-dt * (waking ? 4 : 1.5)));
    gl.uniform2f(loc.uHor, hor.v, hor.wake);
    // 큰 캡슐: 키워드 글자의 실제 범위를 읽어 그 둘레를 감싼다
    const kw = s.capsule && document.querySelector('#layer [data-k="topic"] p');
    if (kw) {
      textRange.selectNodeContents(kw);
      const r = textRange.getBoundingClientRect(), k2 = canvas.width / innerWidth;
      const padX = innerHeight * 0.09, padY = innerHeight * 0.075;
      Object.assign(cap, { x: (r.left + r.width / 2) * k2, y: (r.top + r.height / 2) * k2, w: (r.width / 2 + padX) * k2, h: (r.height / 2 + padY) * k2 });
    }
    cap.m += ((kw ? 1 : 0) - cap.m) * (1 - Math.exp(-dt * 2));
    if (Math.abs((kw ? 1 : 0) - cap.m) < 0.01) cap.m = kw ? 1 : 0;   // 끝까지 가면 정확히 캡슐/구가 되도록
    gl.uniform4f(loc.uCap, cap.x, cap.y, Math.max(cap.w, cap.h), cap.h);
    gl.uniform1f(loc.uCapMix, cap.m);
    gl.uniform4f(loc.uBlob2, blob2.x, blob2.y, blob2.r, blob2.a);
    gl.uniform4f(loc.uBlob3, blob3.x, blob3.y, blob3.r, blob3.a);
    // 캡슐 버튼: 화면 위치·보임 정도를 매 프레임 읽어 셰이더로 (등장 애니메이션도 그대로 따라간다)
    const Pv = new Float32Array(40), PSv = new Float32Array(40), k = canvas.width / innerWidth;
    [...document.querySelectorAll("#layer .pill, #layer .cta")].slice(0, 10).forEach((el, i) => {
      const r = el.getBoundingClientRect();
      let o = 1;
      for (let n = el; n && n !== document.body; n = n.parentElement) o *= parseFloat(getComputedStyle(n).opacity);
      if (getComputedStyle(el).visibility === "hidden") o = 0;
      // 음성 입력 위의 선택 버튼(.pills, .cta)은 모두 테두리만
      const stroke = el.classList.contains("ghost") || el.closest(".pills") || el.classList.contains("cta");
      const kind = el.classList.contains("light") ? 5 : stroke ? (el.classList.contains("alt") ? 4 : 3) : el.classList.contains("rev") ? 2 : 0;
      Pv.set([(r.left + r.width / 2) * k, (r.top + r.height / 2) * k, (r.width / 2) * k, (r.height / 2) * k], i * 4);
      // 생성 하이라이트: 나타난 순간부터 켜졌다가, 다 자라면 천천히 꺼진다
      let hl = 0;
      if (el._born) { const e = performance.now() - el._born; hl = e < 1000 ? Math.min(1, e / 200) : Math.max(0, 1 - (e - 1000) / 800); }
      PSv.set([kind, o, i * 1.7, hl], i * 4);
    });
    gl.uniform4fv(loc.uP, Pv);
    gl.uniform4fv(loc.uPS, PSv);
    gl.uniform4fv(loc.uL, Lv);
    gl.uniform4fv(loc.uK, Kv);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  requestAnimationFrame(frame);
}

go(location.hash === "#insight" ? SLIDES.length - 1 : 0);
requestAnimationFrame(frame);
}
