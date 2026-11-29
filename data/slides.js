// ───────── 슬라이드 (Figma: 에이전트의 얼굴 · 앰비언트 화면) ─────────
// 위치는 Figma 프레임(1194×834) 기준 비율. L = 빛: x,y 위치 / sx,sy 크기 / k 색(0 주황, 1 보라, 2 파랑) / i 밝기 / cap 가로 캡슐
// pulse = 테두리 펄스: p 주기(초) / a 세기 / v 목소리 반응
const X = (px) => (px / 1194) * 100 + "%";
const Y = (px) => (px / 834) * 100 + "%";
const core = (o = {}) => ({ id: "core", x: 0.5, y: 0.55, sx: 0.42, sy: 0.42, k: 0, i: 0.75, cap: 0.6, breath: 1, ...o });

// 왼쪽 정렬 제목 (위: 작은 상태 줄, 아래: 큰 문장)
const H = (t, sub, size = "t-l", extra = "", width = "min(46vw,520px)", foot = "", footStyle = "") => `<div class="a${extra ? " " + extra : ""}" style="left:${X(121)};top:${Y(170)};width:${width}">${sub ? `<p class="t-xs" style="margin-bottom:10px">${sub}</p>` : ""}<p class="${size}">${t}</p>${foot ? `<p class="t-xs foot"${footStyle ? ` style="${footStyle}"` : ""}>${foot}</p>` : ""}</div>`;
// 방금 읽은 메모 / 사람들이 보는 곳 카드
const CARD = (x, y, label, text, dx = 0, dy = 0) => `<div class="ncap" style="left:${X(x)};top:${Y(y)}${dx || dy ? `;transform:translate(${dx}px,${dy}px)` : ""}"><em>${label}</em><button class="pill ghost">${text}</button></div>`;

export const SLIDES = [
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
    html: `<div class="c" style="top:${Y(140)}"><img src="/rest-in-seoul-pill.svg" width="161" height="36" alt="Rest in Seoul, 2030" style="display:block;margin:0 auto"></div>
      <div class="c" style="top:${Y(196)}"><p class="t-l">What would you like to talk about on this topic?</p></div>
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
    html: `<div class="a pair" style="left:${X(121)};top:${Y(170)};width:min(46vw,520px)"><p class="t-l">Rest in Seoul, 2030</p><div class="count2"><span class="num">9</span><span class="t-s" style="color:var(--mute)">notes read</span></div></div>
      ${CARD(620, 500, "Just read · Bottom right", "Checking the weather app idea", 280, 0)}` },

  { part: 2, label: "Pushed", status: "Upper arm", horizon: 1, soft: 0.7, blob: { x: 0.5, y: 0.8, r: 1.9, m: 0 },
    pulse: { p: 7.7, a: 0.3, v: 0 }, ring: { w: 0.11, s: 0.9 },
    L: [],
    html: `${H("Okay, backing off.", "Upper arm", "t-l", "pair")}` },

  // 읽고 따라보기: 로봇이 읽는 곳과 사람들이 모인 곳
  { part: 2, label: "Follow", status: "Look around", horizon: 0.55, line: 1, soft: 0.15, blob: { x: 0.5, y: 0.84, r: 6, m: 0 },
    pulse: { p: 6.0, a: 0.3, v: 0 }, ring: { w: 0.075, s: 0.95 },
    L: [{ id: "people", x: 0.72, y: 0.55, sx: 0.34, sy: 0.34, k: 1, i: 0.7 }],
    html: `${H("Looking at the right", "9 of 9 read")}
      ${CARD(860, 470, "Where you're looking · Middle right", "3 people here", 0, -50)}` },

  // 놓친 메모: Reading과 같은 배경, 메모 카드가 위에서 내려온다
  { part: 2, label: "Missed", status: "Bring back", blob: { x: 0.1, y: -0.56, r: 0.515, m: 1.0 }, blob2: { x: 1.0, y: 0.17, r: 0.58 },
    pulse: { p: 5.9, a: 0.3, v: 0 }, ring: { w: 0.13, s: 1 }, L: [],
    html: `${H("<span class=\"ln\">‘Reading reviews’ hasn’t</span><br>been seen in a while.", "Lighting up ‘Reading reviews’", "t-l", "break", "min(78vw,860px)", "Brought out 3 notes that were missed in grouping.")}
      <div class="float float-pills"><button class="pill ghost" style="left:76%;top:38%">Reading reviews</button><button class="pill ghost" style="left:60%;top:54%">Checking the weather app</button><button class="pill ghost" style="left:78%;top:70%">Time spent getting lost</button></div>` },

  { part: 2, label: "Offer", status: "Bring back", blob: { x: 0.1, y: -0.56, r: 0.515, m: 1.0 }, blob2: { x: 1.0, y: 0.17, r: 0.58 },
    pulse: { p: 5.9, a: 0.4, v: 0 }, ring: { w: 0.13, s: 1 }, L: [],
    html: `${H("<span class=\"ln\">‘Reading reviews’ hasn’t</span><br>been seen in a while.", "Holding it out", "t-l", "break", "min(78vw,860px)")}
      <div class="row left" style="left:${X(121)};top:${Y(330)};transform:translateY(calc(-50% + 30px))"><button class="pill ghost" data-go="+1">I'll take it</button><button class="pill ghost" data-go="+1">Not now</button></div>` },

  // 묶기: 블롭이 두 묶음으로
  { part: 2, label: "Group", status: "Group", blob: { x: 0.1, y: -0.56, r: 0.515, m: 1.0 }, blob2: { x: 1.0, y: 0.17, r: 0.58 },
    pulse: { p: 5.6, a: 0.35, v: 0 }, ring: { w: 0.12, s: 1 }, L: [],
    html: `${H("Rest in Seoul, 2030", "", "t-l", "", "min(46vw,520px)", "Summarized groups of memo in this session", "margin-top:10px")}
      <div class="row left" style="left:${X(121)};top:${Y(330)}"><button class="pill">Waiting can be rest<em class="cnt">3</em></button><button class="pill">Rest on the move<em class="cnt">4</em></button></div>` },

  { part: 2, label: "Ask", status: "Group", blob: { x: 0.1, y: -0.56, r: 0.515, m: 1.0 }, blob2: { x: 1.0, y: 0.17, r: 0.58 },
    pulse: { p: 5.0, a: 0.4, v: 0 }, ring: { w: 0.13, s: 1 }, L: [],
    html: `${H("<span class=\"ln\">Is ‘Checking the weather app’</span><br><span class=\"ln\">closer to Waiting can be rest or Rest on the move?</span>", "No rush, I'll wait", "t-l", "break", "min(92vw,1000px)")}
      <div class="row left" style="left:${X(121)};top:${Y(420)}"><button class="pill ghost" data-go="+1">Waiting can be rest</button><button class="pill ghost" data-go="+1">Rest on the move</button><button class="pill ghost alt" data-go="+1">Move it on the board</button></div>` },

  { part: 2, label: "Answered", status: "Group", blob: { x: 0.1, y: -0.56, r: 0.515, m: 1.0 }, blob2: { x: 1.0, y: 0.17, r: 0.58 },
    pulse: { p: 5.6, a: 0.35, v: 0 }, ring: { w: 0.12, s: 1 }, L: [],
    html: `${H("<span class=\"ln\">Okay, ‘Checking the weather app’</span><br>is with Rest on the move.", "", "t-l", "break", "min(88vw,960px)")}` },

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
      <div class="float float-pills"><button class="pill ghost hold" style="left:72%;top:calc(42% + 70px)">Time spent getting lost</button></div>` },

  { part: 2, label: "Place", status: "Group", blob: { x: 0.1, y: -0.56, r: 0.515, m: 1.0 }, blob2: { x: 1.0, y: 0.17, r: 0.58 },
    pulse: { p: 5.0, a: 0.4, v: 0 }, ring: { w: 0.13, s: 1 }, L: [],
    html: `${H("Where does ‘Time spent getting lost’ go now?", "No rush, I'll wait")}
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
