// ───────── 슬라이드 (Figma: 에이전트의 얼굴 · 앰비언트 화면) ─────────
// 위치는 Figma 프레임(1194×834) 기준 비율. L = 빛: x,y 위치 / sx,sy 크기 / k 색(0 주황, 1 보라, 2 파랑) / i 밝기 / cap 가로 캡슐
// pulse = 테두리 펄스: p 주기(초) / a 세기 / v 목소리 반응
const X = (px) => (px / 1194) * 100 + "%";
const Y = (px) => (px / 834) * 100 + "%";
const core = (o = {}) => ({ id: "core", x: 0.5, y: 0.55, sx: 0.42, sy: 0.42, k: 0, i: 0.75, cap: 0.6, breath: 1, ...o });

// 왼쪽 정렬 제목. 본문은 34–56px×1.25, 그 아래 문장은 17–19px×1.25. 위의 작은 줄은 그대로 둔다.
const H = (t, sub, _size = "t-l", extra = "", width = "min(46vw,520px)", foot = "", footStyle = "") => {
  const cls = extra.replace(/\bpair\b/g, "").replace(/\s+/g, " ").trim();
  return `<div class="a${cls ? " " + cls : ""}" style="left:${X(121)};top:${Y(170)};width:${width}">${sub ? `<p class="t-xs" style="margin-bottom:10px">${sub}</p>` : ""}<div class="pair"><p class="t-xl">${t}</p>${foot ? `<p class="t-xs foot"${footStyle ? ` style="${footStyle}"` : ""}>${foot}</p>` : ""}</div></div>`;
};
// 가운데 정렬 제목: H와 같은 글자 구성, 화면 가로 가운데에 놓고 1.25배 확대도 가운데 기준으로
const HC = (t, sub, top, extra = "", width = "min(90vw,920px)") =>
  `<div class="c${extra ? " " + extra : ""}" style="top:${top};width:${width}">${sub ? `<p class="t-xs" style="margin-bottom:10px">${sub}</p>` : ""}<div class="pair" style="transform-origin:center top"><p class="t-xl">${t}</p></div></div>`;
// 방금 읽은 메모 / 사람들이 보는 곳 카드
const CARD = (x, y, label, text, dx = 0, dy = 0) => `<div class="ncap" style="left:${X(x)};top:${Y(y)}${dx || dy ? `;transform:translate(${dx}px,${dy}px)` : ""}"><em>${label}</em><button class="pill ghost">${text}</button></div>`;

export const SLIDES = [
  { part: 1, label: "Waiting", status: "", horizon: 1, soft: 0.7, hint: "The robot will say hello when you come closer", blob: { x: 0.5, y: 0.8, r: 1.9, m: 0 },
    pulse: { p: 7.7, a: 0.3, v: 0 }, ring: { w: 0.11, s: 0.9 },
    L: [],
    html: `<div class="c" style="top:${Y(380)}"><p class="t-l">Step up to the board</p><p class="t-s sub" style="color:var(--mute)">Share ideas with the robot on post-its</p></div>` },

  { part: 1, label: "Listening", status: "Listening", listening: true, playFor: 8500, blob: { x: 0.5, y: 0.145, r: 0.757, m: 1.1 },
    pulse: { p: 5.0, a: 0.45, v: 1 }, ring: { w: 0.145, s: 1 },
    L: [core()],
    intro: "listen",
    html: `<div class="c" data-k="q" style="top:${Y(390)}"><p class="t-l">What shall we talk about today?</p></div>
      <div class="row" style="top:${Y(476)}"><span class="lead" data-k="topic">Seoul, 2030</span><button class="pill" data-go="+1">Purpose: ideas about rest</button><button class="pill" data-go="+1">4 people, 30 min</button><button class="pill ghost">+ Add context</button></div>` },

  // 주제 구체화: 리파인까지는 블롭이 아래로 깔리지 않고, 위로 올라온 둥근 구로 있는다
  { part: 1, label: "Refine", status: "Listening", listening: true, intro: "refine", playFor: 9500, blob: { x: 0.5, y: 0.2, r: 0.78, m: 0.9 },
    pulse: { p: 6.0, a: 0.35, v: 1 }, ring: { w: 0.14, s: 1 },
    L: [],
    html: `<div class="c" style="top:${Y(196)}"><p class="t-l">What would you like to talk about on this topic?</p></div>
      <div class="c" style="top:${Y(250)}"><p class="t-s" style="color:var(--mute)">Whose rest is it? What scene comes to mind? Just say it freely</p></div>
      <div class="field float"><button class="pill" style="left:30%;top:${Y(365)}">Commute</button><button class="pill" style="left:72%;top:${Y(455)}">Lunch break</button><button class="pill" style="left:40%;top:${Y(555)}">Hardly anywhere to rest</button><button class="pill keeper" style="left:66%;top:${Y(655)}">Plants &amp; nature</button></div>` },

  // 하나였던 구가 끈적하게 늘어나며 두 개로 갈라진다 (Figma: 듣기화면 예시 4)
  // off: 전시에서 빼 둔다. 화면 데이터는 남기고, 단계 버튼과 앞뒤 이동에서만 건너뛴다
  { part: 1, label: "Reading", off: true, status: "Reading", blob: { x: 0.1, y: -0.56, r: 0.515, m: 1.0 }, blob2: { x: 1.0, y: 0.17, r: 0.58 }, blobFirst: { x: 0.3, y: -0.12, r: 0.694, m: 1.0 }, splitAt: 3800,
    pulse: { p: 5.9, a: 0.3, v: 0 }, ring: { w: 0.13, s: 1 },
    L: [],
    html: `<div class="a" data-k="lt" style="left:${X(121)};top:${Y(204)}"><p class="t-l">Reading the left board</p></div>
      <div class="row left" style="left:${X(121)};top:${Y(292)}"><span class="lead" data-k="ls">Seoul,</span><button class="pill" data-k="lp1">Too few places to rest</button><button class="pill rev" data-k="lp2">What gets in the way of rest</button></div>
      <div class="a later" style="right:${X(104)};top:${Y(523)};text-align:right"><p class="t-l">Where the team is reading</p></div>
      <div class="row right later" style="right:${X(104)};top:${Y(614)}"><button class="pill">Urban plants &amp; healing</button><button class="pill ghost alt">+ Adding notes</button></div>` },

  // ── 이후 흐름: ccid-postit 데모의 장면 순서를 한 단계에 한 장면씩, 앞부분과 같은 화면 언어로 (Rest in Seoul, 2030) ──
  // 쓰고 붙이기: 하단 블롭과 아래 빛은 Follow와 같다
  { part: 2, label: "Notes", status: "Write & stick", listening: true, lip: 1, horizon: 0, line: 0, soft: 0, blob: { x: 0.5, y: 0.9, r: 1.7, m: 0.12 },
    pulse: { p: 6.0, a: 0.3, v: 0 }, ring: { w: 0.075, s: 0.95 },
    L: [],
    count: 6,
    notes: [
      ["Top left", "No seat from one station to the next"],
      ["Middle right", "Lunch, and nowhere to set it down"],
      ["Bottom left", "No plants on the block, only towers"],
      ["Top right", "Another building, nowhere to stop"],
      ["Middle left", "All shadow, and no bench in it"],
      ["Bottom right", "The ride home is long, and isn't rest"],
    ],
    html: `<div class="a pair" style="left:${X(121)};top:${Y(170)};width:min(46vw,520px)"><p class="t-l t-xl">Rest in Seoul, 2030</p><div class="count2"><span class="num">0</span><span class="t-s" style="color:var(--mute)">notes read</span></div></div>
      <div class="field read-pills"><div class="read-one" style="left:70%;top:46%;opacity:0"><em>Top left</em><button class="pill">No seat from one station to the next</button></div></div>` },

  { part: 2, label: "Pushed", status: "", horizon: 1, soft: 0.7, blob: { x: 0.5, y: 0.8, r: 1.9, m: 0 },
    pulse: { p: 7.7, a: 0.3, v: 0 }, ring: { w: 0.11, s: 0.9 },
    L: [],
    html: `${H("Someone is below.<br>Waiting.", "", "t-xl", "pair", "min(78vw,860px)", "I'll move again when the space is clear.")}` },

  // 읽고 따라보기: 아래 블롭만 노트를 셀 때마다 주색이 바뀐다
  { part: 2, label: "Follow", status: "Look around", listening: true, lip: 1, horizon: 0, line: 0, soft: 0, blob: { x: 0.5, y: 0.9, r: 1.7, m: 0.12 },
    pulse: { p: 6.0, a: 0.3, v: 0 }, ring: { w: 0.075, s: 0.95 },
    count: 3, countFrom: 6,
    notes: [
      ["Middle right", "Three people standing, nowhere to sit"],
      ["Top right", "Bags on the floor, the only pause"],
      ["Bottom right", "No trees, so they waited by the tower"],
    ],
    spots: [[78, 40], [74, 56], [70, 72]],
    L: [],
    html: `<div class="a pair" style="left:${X(121)};top:${Y(170)};width:min(46vw,520px)"><p class="t-l t-xl">Looking at the right</p><div class="count2 as-title"><span class="num">6</span><span class="t-s" style="color:var(--mute)">notes read</span></div></div>
      <div class="field read-pills"><div class="read-one" style="left:72%;top:44%;opacity:0"><em>Middle right</em><button class="pill">Three people standing, nowhere to sit</button></div></div>` },

  // 놓친 메모: 왼쪽을 보다가, 오른쪽 요소가 나올 때 블롭이 둘로 갈라지고, 그 모양 그대로 놓친 세 장으로 넘어간다
  { part: 2, label: "Missed", status: "Bring back", intro: "missed", blob: { x: 0.1, y: -0.56, r: 0.515, m: 1.0 }, blob2: { x: 1.0, y: 0.17, r: 0.58, at: 3400 }, blobFirst: { x: 0.14, y: -0.06, r: 0.68, m: 0.85 }, splitAt: 8600, playFor: 15500,
    pulse: { p: 5.9, a: 0.3, v: 0 }, ring: { w: 0.13, s: 1 }, L: [],
    html: `<div class="a look-left" style="left:${X(121)};top:${Y(292)}"><p class="t-l">Checking the left board</p></div>
      <div class="row left look-left" style="left:${X(121)};top:${Y(384)}"><span class="lead seoul">Seoul is</span><button class="pill">Too few places to rest</button><button class="pill">What gets in the way of rest</button></div>
      <div class="a look-left" style="left:${X(121)};top:${Y(442)}"><p class="t-xs">9 of 12 read</p></div>
      <div class="a look-right" style="right:${X(120)};top:${Y(470)};text-align:right"><p class="t-l">Where you're looking</p></div>
      <div class="row right look-right" style="right:${X(120)};top:${Y(560)}"><button class="pill">Urban plants and daylight</button><button class="pill ghost">+ Still adding</button></div>
      <div class="a look-right" style="right:${X(120)};top:${Y(618)};text-align:right"><p class="t-xs">Leaving this spot in 3:12</p></div>
      <div class="later">${H("<span class=\"ln\">‘Reading reviews’ hasn’t</span><br>been seen in a while.", "", "t-l", "break", "min(48vw,560px)", "Brought out 3 notes that were missed in grouping.")}
      <div class="float float-pills"><button class="pill ghost" style="left:78%;top:36%">Reading reviews</button><button class="pill ghost" style="left:74%;top:54%">Checking the weather app</button><button class="pill ghost" style="left:80%;top:72%">Time spent getting lost</button></div></div>` },

  // off: 전시에서 뺀다. 데이터는 남기고, 단계 버튼과 앞뒤 이동에서 건너뛴다
  { part: 2, label: "Offer", off: true, status: "Bring back", blob: { x: 0.1, y: -0.56, r: 0.515, m: 1.0 }, blob2: { x: 1.0, y: 0.17, r: 0.58 },
    pulse: { p: 5.9, a: 0.4, v: 0 }, ring: { w: 0.13, s: 1 }, L: [],
    html: `${H("<span class=\"ln\">‘Reading reviews’ hasn’t</span><br>been seen in a while.", "Holding it out", "t-l", "break", "min(78vw,860px)")}
      <div class="row left" style="left:${X(121)};top:${Y(330)};transform:translateY(calc(-50% + 30px))"><button class="pill ghost" data-go="+1">I'll take it</button><button class="pill ghost" data-go="+1">Not now</button></div>` },

  // 묶어 두기 전에: 스쳐 간 메모를 출력했다가 내밀고, 받을지 고른다
  { part: 2, label: "Group", status: "Bring back", intro: "group", splitAt: 2600, playFor: 18000, blob: { x: 0.1, y: -0.56, r: 0.515, m: 1.0 }, blob2: { x: 1.0, y: 0.17, r: 0.58, cue: ".read-one .pill", cueDur: 2400 },
    pulse: { p: 5.6, a: 0.35, v: 0 }, ring: { w: 0.12, s: 1 }, L: [],
    html: `${H("Here's one people walked past:<br><span class=\"ln\">‘The day someone said my name right’.</span>", "Bring back", "t-l", "break", "min(74vw,820px)")}
      <div class="print" style="left:${X(121)};top:${Y(440)}"><i></i><span>Printing...</span></div>
      <div class="field read-pills"><div class="read-one" style="left:79%;top:66%;opacity:0"><em>Bottom right</em><button class="pill">The day someone said my name right</button></div></div>
      <div class="row left later" style="left:${X(121)};top:${Y(440)}"><button class="pill light">Holding it out</button></div>
      <div class="row later" style="top:auto;bottom:84px;transform:translate(-50%,0)"><button class="pill light keep" data-go="+1">I'll take it</button><button class="pill" data-go="+1">Not now</button></div>` },

  { part: 2, label: "Ask", off: true, status: "Group", blob: { x: 0.1, y: -0.56, r: 0.515, m: 1.0 }, blob2: { x: 1.0, y: 0.17, r: 0.58 },
    pulse: { p: 5.0, a: 0.4, v: 0 }, ring: { w: 0.13, s: 1 }, L: [],
    html: `${H("<span class=\"ln\">Is ‘Checking the weather app’</span><br><span class=\"ln\">closer to Waiting can be rest or Rest on the move?</span>", "No rush, I'll wait", "t-l", "break", "min(92vw,1000px)")}
      <div class="row left" style="left:${X(121)};top:${Y(420)}"><button class="pill ghost" data-go="+1">Waiting can be rest</button><button class="pill ghost" data-go="+1">Rest on the move</button><button class="pill ghost alt" data-go="+1">Move it on the board</button></div>` },

  { part: 2, label: "Answered", off: true, status: "Group", blob: { x: 0.1, y: -0.56, r: 0.515, m: 1.0 }, blob2: { x: 1.0, y: 0.17, r: 0.58 },
    pulse: { p: 5.6, a: 0.35, v: 0 }, ring: { w: 0.12, s: 1 }, L: [],
    html: `${H("<span class=\"ln\">Okay, ‘Checking the weather app’</span><br>is with Rest on the move.", "", "t-l", "break", "min(88vw,960px)")}` },

  // 사람이 방향을 준다 → 그 순서대로 다시 본다
  { part: 2, label: "Heard", off: true, status: "Listening", listening: true, intro: "heard", blob: { x: 0.1, y: -0.56, r: 0.515, m: 1.0 }, blob2: { x: 1.0, y: 0.17, r: 0.58 },
    pulse: { p: 5.0, a: 0.45, v: 1 }, ring: { w: 0.13, s: 1 }, L: [],
    html: `${H("“Can you look at the everyday ones first?”", "Heard")}` },

  { part: 2, label: "Direction", status: "Group", intro: "direction", playFor: 7200, smooth: 2800, blob: { x: 0.16, y: -0.34, r: 0.38, m: 1.0 }, blob2: { x: 0.95, y: 0.02, r: 0.3, at: 4000, grow: 1400 }, blob3: { x: 0.6, y: 0.6, r: 0.24, at: 2200, grow: 1400 },
    pulse: { p: 5.6, a: 0.35, v: 0 }, ring: { w: 0.13, s: 1 }, L: [],
    html: `${H("<span class=\"ln\">Which note goes</span><br><span class=\"ln\">in which spot?</span>", "", "t-l", "break","min(72vw,680px)", "Tell me, and I'll pick it up and move it.")}
      <div class="float float-pills field"><button class="pill dir" data-at="400" style="left:20%;top:60%">Waiting can be rest<em class="badge">3</em></button><button class="pill dir" data-at="2200" style="left:57%;top:81%">Time spent getting lost<em class="badge">1</em></button><button class="pill dir" data-at="4000" style="left:80%;top:64%">Rest on the move<em class="badge">4</em></button></div>` },

  // 보류함 메모: 떼어 와서 → 묻고 → 붙인다
  // 보류 메모를 집어 든 뒤, 블롭이 좌우 링으로 갈라지며 어디에 둘지 묻는다
  { part: 2, label: "On hold", status: "Group", intro: "hold", splitAt: 3400, playFor: 16000, blob: { x: 0.1, y: -0.56, r: 0.515, m: 1.0 }, blob2: { x: 1.0, y: 0.17, r: 0.58 },
    follow: { sel: ".pill.hold", dur: 3200 },
    rings: { k: 0.4, blob: { x: -0.42, y: -0.2, r: 0.78, m: 0.35 }, blob2: { x: 1.42, y: -0.2, r: 0.78 } },
    pulse: { p: 5.9, a: 0.3, v: 0 }, ring: { w: 0.13, s: 1 }, L: [],
    html: `${H("<span class=\"ln\">‘Time spent getting lost’</span><br><span class=\"ln\">has been waiting on hold.</span>", "Picking up ‘Time spent getting lost’ from the hold pile", "t-l", "hold-now break", "min(78vw,860px)")}
      <div class="float float-pills hold-now"><button class="pill ghost hold" style="left:77%;top:58%">Time spent getting lost</button></div>
      <div class="later">${H("Is ‘Time spent getting lost’<br>closer to Waiting can be rest<br>or Rest on the move?", "", "t-l", "break", "min(78vw,860px)")}
      <div class="row" style="top:auto;bottom:84px;transform:translate(-50%,0)"><button class="pill light norush">No rush, I'll wait</button></div>
      <div class="row left" style="left:${X(121)};top:min(${Y(580)},calc(100% - 166px))"><button class="pill" data-go="+1">Waiting can be rest</button><button class="pill" data-go="+1">Rest on the move</button><button class="pill ghost" data-go="+1">Move it on the board</button></div></div>` },

  // 어디에 둘지 고른 뒤, 영향이 큰 순으로 다시 본다
  { part: 2, label: "Place", status: "Group", intro: "place", splitAt: 5200, playFor: 10800, blob: { x: 0.5, y: -0.05, r: 1.05, m: 0.5 },
    pulse: { p: 5.0, a: 0.4, v: 0 }, ring: { w: 0.13, s: 1 }, L: [],
    html: `${H("Where does ‘Time spent getting lost’ go now?", "No rush, I'll wait", "t-l", "place-now")}
      <!-- 제목(작은 줄 + 세 줄 × 1.15 × 1.25배) 바로 아래 44px 띄워서: 화면 크기가 달라도 제목과 같은 간격을 지킨다 -->
      <div class="row left place-now" style="left:${X(121)};top:calc(${Y(170)} + 97px + 4.3125 * clamp(34px, 4.6vw, 56px))"><button class="pill ghost" data-go="+1">Waiting can be rest</button><button class="pill ghost" data-go="+1">Rest on the move</button><button class="pill ghost" data-go="+1">Keep it on hold</button></div>
      <div class="later">${H("Looking again,<br>biggest impact first.", "", "t-xl", "break", "min(78vw,920px)")}
      <div class="row left" style="left:${X(121)};top:${Y(430)}"><button class="pill" data-go="+1">Waiting can be rest<em class="badge">1</em></button><button class="pill" data-go="+1">Rest on the move<em class="badge">2</em></button><button class="pill" data-go="+1">Time spent getting lost<em class="badge">3</em></button></div></div>` },

  { part: 2, label: "Placed", status: "Group", blob: { x: 0.5, y: 0.55, r: 0.82, m: 0.5 },
    pulse: { p: 5.6, a: 0.35, v: 0 }, ring: { w: 0.12, s: 1 }, L: [],
    html: `${H("Okay, it goes with Rest on the move.", "")}` },

  // 끝: 오늘 묶음을 보여 준 뒤, 다음 그룹을 기다리는 화면으로 바뀐다
  { part: 2, label: "Done", status: "", intro: "done", splitAt: 5200, playFor: 9800, blob: { x: 0.5, y: 0.145, r: 0.757, m: 1.1 },
    pulse: { p: 8.4, a: 0.3, v: 0 }, ring: { w: 0.145, s: 1 },
    L: [core()],
    html: `${HC("Done for now.", "‘Reading reviews’ got a second look today.", "calc(36% + 50px)", "done-now")}
      <div class="row done-now" style="top:calc(54% + 50px)"><button class="pill">Waiting can be rest<em class="cnt">3</em></button><button class="pill">Rest on the move<em class="cnt">5</em></button></div>
      <div class="row done-now" style="top:calc(64% + 50px)"><button class="pill ghost" data-go="0">Pass it to the next group →</button></div>
      <div class="later">${HC("Waiting for the<br>next group.", "Rest in Seoul, 2030", "calc(36% + 50px)", "break handoff")}
      <div class="row" style="top:calc(62% + 50px)"><button class="pill">Waiting can be rest<em class="badge">3</em></button><button class="pill">Rest on the move<em class="badge">5</em></button></div></div>` },
];
