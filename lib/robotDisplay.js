import { SLIDES } from "@/data/slides";
import { FRAG, VERT } from "@/lib/robotShader";
import { createVoice, linesFor, voiceAt, voiceMs, voiceEnd } from "@/lib/robotVoice";

// Notes 1→8은 이 팔레트. 9번째는 틴트를 걷고 원래 블롭 톤으로 돌아온다
const TONES = ["#6E4262", "#22305A", "#3E63A8", "#93A4D8", "#B7A6D6", "#E7A6BF", "#F1AC93", "#E48E7B"]
  .map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255));
// 메모 읽기 (Notes·Follow): 장면이 들어오고 READ_LEAD 뒤에 첫 장, 그 뒤 READ_STEP마다 한 장씩
// 앞 장은 다음 장 READ_FADE 전부터 걷혀서, 모든 장이 같은 시간(READ_STEP - READ_FADE) 동안 또렷하게 보인다
export const READ_LEAD = 1200, READ_STEP = 2200, READ_FADE = 600;
const readAt = (s, age) => (age < READ_LEAD ? 0 : Math.min(s.count, 1 + Math.floor((age - READ_LEAD) / READ_STEP)));
// 메모를 다 읽고 마지막 장까지 보인 뒤 넘어가는 시간
export const readDwell = (s) => READ_LEAD + s.count * READ_STEP + 1000;
const READ_SPOTS = [[78, 34], [72, 50], [80, 68], [64, 76], [76, 42], [70, 60]];

// ───────── 페이지 전환: 모든 것이 이어지며 바뀐다 (바로 생기거나 사라지는 것 없음) ─────────
// 1) 나가기: 캡슐은 끝에서부터 하나씩 점으로 줄어 사라지고, 글자는 흐려지며 사라진다
// 2) 이어지는 요소(data-k가 같은 것)는 사라지지 않고 새 자리·크기로 흘러간다
// 3) 들어오기: 글자는 흐림 → 또렷, 캡슐은 점 → 캡슐(빛나는 테두리) → 안정, 메모는 점 → 캡슐 → 사각형 → 포스트잇
const EASE = "cubic-bezier(.3,.7,.2,1)";
// 잰 폭(px)을 화면 비율 단위로 바꿔 둔다: 창 크기가 바뀌어도 글자와 같은 비율로 커지고 작아진다 (styles/globals.css의 --u)
// 비율은 CSS의 --u를 직접 잰다 (Safari는 주소창 때문에 CSS의 화면 높이와 innerHeight가 달라서, 따로 계산하면 캡슐 폭이 글자와 어긋난다)
let probe = null;
const unit = () => {
  if (!probe || !probe.isConnected) {
    probe = document.createElement("i");
    probe.setAttribute("aria-hidden", "true");
    probe.style.cssText = "position:fixed;left:0;top:0;width:calc(1000 * var(--u));height:0;visibility:hidden;pointer-events:none";
    document.body.appendChild(probe);
  }
  return probe.getBoundingClientRect().width / 1000 || Math.min(innerWidth / 1194, innerHeight / 834);
};
const toU = (px) => `calc(${(px / unit()).toFixed(3)} * var(--u))`;

export function mountRobotDisplay({ canvas, layer, status, hint, listen, onStep, onSeek, onEnter, start = 0, muted = false }) {
  let now = 0;
  // 목소리: 장면이 들어오면 data/voiceLines.js의 AT에 맞춰 대사를 말한다. 말하는 동안은 듣기 표시를 내려 둔다
  const voice = createVoice({ muted });
  let lead = 0;   // 이번 장면이 목소리 때문에 뒤로 미룬 시간 (Listening: 인사를 다 말한 뒤 듣는다)
  let token = 0, started = false, busy = false, enteredAt = 0, wakeAt = 0, wantListen = false;
  let alive = true, raf = 0, stepAt = 0, auto = false;

  // ───────── 시계: 재생속도(speed)만큼 빠르거나 느리게 흐른다 ─────────
  // 엔진 안의 모든 시간(대기·경과·WebGL)은 이 시계를 쓰고, CSS·WAAPI 애니메이션은 frame()에서 playbackRate를 맞춘다
  // 일시정지(paused)면 시계가 서고, 대기·화면 애니메이션·WebGL이 모두 그 자리에서 멈췄다가 이어진다
  let speed = 1, vt = 0, lastReal = performance.now(), rateSet = false, paused = false, held = [];
  // 탐색(seek): 목표 시점까지 시계를 SEEK_BOOST배로 감는다 (장면은 시간 순서로 이어지는 애니메이션이라 바로 건너뛸 수 없다)
  const SEEK_BOOST = 25;
  let entering = false;
  let boost = 1, seekTo = -1, seekHold = false, seeking = false, seekArmed = false;   // seekArmed: 다시 튼 장면이 실제로 들어온 뒤부터 잰다
  const rate = () => (paused ? 0 : speed * boost);
  const tick = () => { const r = performance.now(); vt += (r - lastReal) * rate(); lastReal = r; return vt; };
  const clock = () => vt + (performance.now() - lastReal) * rate();
  // 대기는 엔진 시계로 잰다: 멈추면 남은 시간이 그대로 남고, 속도를 바꾸면 남은 시간만 새 속도로 흐른다
  const timers = new Set();
  const later = (fn, ms) => { timers.add({ at: clock() + ms, fn }); };
  const wait = (ms) => new Promise((r) => later(r, ms));
  const runTimers = () => {
    if (paused) return;
    const c = clock();
    for (const t of [...timers]) if (t.at <= c) { timers.delete(t); t.fn(); }
  };
  const timerLoop = setInterval(runTimers, 15);
  // 화면(상단 메뉴·시나리오 패널 제외)의 CSS·WAAPI 애니메이션
  // CSS 애니메이션(@keyframes)은 html.paused 클래스로 멈춘다 (스크립트로 멈추면 그 뒤로 CSS의 재생 상태를 따르지 않게 되므로)
  const ours = (a) => { const el = a.effect?.target; return !(typeof CSSAnimation !== "undefined" && a instanceof CSSAnimation) && (!el?.closest || !el.closest(".steps,.sp")); };
  const holdAnimations = () => {
    for (const a of document.getAnimations()) if (a.playState === "running" && ours(a)) { a.pause(); held.push(a); }
  };

  function land(i) {
    const dir = i >= now ? 1 : -1;
    let target = Math.max(0, Math.min(SLIDES.length - 1, i));
    while (SLIDES[target].off) {
      const next = target + dir;
      if (next < 0 || next >= SLIDES.length) return now;
      target = next;
    }
    return target;
  }

  // replay: 지금 보고 있는 장면을 다시 골라도 처음부터 다시 재생한다 (상단 메뉴)
  async function go(i, replay = false) {
    const target = land(i);
    if (started && target === now && !replay) return;
    const tok = ++token;
    const s = SLIDES[target];
    voice?.stop();
    entering = true;   // 새 장면이 들어올 때까지 경과 시간은 0 (지난 장면의 시간을 읽지 않게)
    if (started && s.sfx && !seeking) voice?.playSfx(s.sfx);   // 효과음: 넘어가기 시작하는 순간 (data/sfx.js)
    // 이어지는 요소의 지금 자리 기억
    const shared = {};
    layer.querySelectorAll("[data-k]").forEach((el) => (shared[el.dataset.k] = { rect: el.getBoundingClientRect(), text: el.textContent }));
    const keep = new Set([...s.html.matchAll(/data-k="([^"]+)"/g)].map((m) => m[1]));
    if (started && SLIDES[now].horizon >= 1 && !busy) {          // 지평선이 먼저 환하게 밝아진 뒤 넘어간다
      wakeAt = clock();
      busy = true; await wait(750); busy = false;
      if (tok !== token) return;
    }
    now = target;            // 배경(블롭·빛)은 바로 다음 모양으로 흘러가기 시작
    wantListen = false;
    stepAt = clock();
    lead = s.intro === "listen" && voice?.ready() ? Math.max(0, ...linesFor(s.label).map((k) => voiceAt(k) + voiceMs(k) + 300 - 900)) : 0;
    onStep(now);
    status.textContent = s.status;
    listen.classList.remove("voicing");
    listen.classList.toggle("on", !!s.listening);
    hint.textContent = s.hint ?? hint.textContent;
    hint.style.opacity = s.hint ? 1 : 0;
    listen.style.opacity = s.hint ? 0 : 1;
    if (started && !busy) { busy = true; await exitLayer(keep); busy = false; }
    if (tok !== token) return;
    started = true;
    layer.innerHTML = s.html;
    enteredAt = countStart = clock();
    seekArmed = true;
    entering = false;
    onEnter?.(now);
    countSlide = now;
    enterLayer(shared, s, tok);
    for (const k of linesFor(s.label)) later(() => { if (tok === token && !seeking) voice?.play(k); }, voiceAt(k));
  }

  // 로봇이 말하는 중이면 끝날 때까지 기다린다 (말하는 동안 듣기를 켜지 않는다)
  async function quiet(tok) {
    while (voice?.speaking() && tok === token) await wait(100);
    if (tok === token && voice) await wait(250);
  }

  let readSeq = 0;
  function showRead(n, label) {
    const box = layer.querySelector(".read-pills .read-one");
    const notes = SLIDES[now].notes;
    const num = layer.querySelector(".count2 .num");
    if (!box || !notes?.length) { if (num) num.textContent = label; return; }
    const seq = ++readSeq;
    const pill = box.querySelector(".pill");
    const reveal = () => {
      if (seq !== readSeq) return;
      if (num) num.textContent = label;   // 숫자는 새 메모가 보일 때 함께 바뀐다
      box.getAnimations().forEach((a) => a.cancel());
      pill?.getAnimations().forEach((a) => a.cancel());
      box.style.filter = "";
      box.style.scale = "";
      if (n < 1) { box.style.opacity = "0"; return; }
      const note = notes[(n - 1) % notes.length];
      const spots = SLIDES[now].spots || READ_SPOTS;
      const [x, y] = spots[(n - 1) % spots.length];
      box.style.left = x + "%";
      box.style.top = y + "%";
      pill.textContent = note[1];
      box.style.opacity = "0";
      settleRead(box);
      if (reduced) { box.style.opacity = "1"; return; }
      box.style.opacity = "1";
      const w = pill.offsetWidth, h = pill.offsetHeight || 44;
      pill.animate([
        { clipPath: `inset(0px ${Math.max(0, w - h)}px 0px 0px round 99px)`, opacity: 0 },
        { clipPath: "inset(0px 0px 0px 0px round 99px)", opacity: 1 },
      ], { duration: 520, easing: EASE }).finished.then(() => {
        if (seq !== readSeq) return;
        pill.style.clipPath = "none";
      }, () => {});
    };
    // 다음 장 READ_FADE 전에 불린다: 앞 장이 걷히는 동안 기다렸다가 제때 나온다 (첫 장도 같은 박자)
    const live = !reduced && n >= 1 && parseFloat(getComputedStyle(box).opacity) > 0.04;
    if (!live) { if (n >= 1 && !reduced) later(reveal, READ_FADE); else reveal(); return; }
    box.getAnimations().forEach((a) => a.cancel());
    pill?.getAnimations().forEach((a) => a.cancel());
    const from = parseFloat(getComputedStyle(box).opacity) || 1;
    box.animate(
      [
        { opacity: from, filter: "blur(0px)", scale: 1 },
        { opacity: 0, filter: "blur(14px)", scale: 0.98 },
      ],
      { duration: READ_FADE, easing: "cubic-bezier(.22, 1, .36, 1)", fill: "forwards" },
    ).finished.then(reveal, () => {});
  }

  // 캡슐은 제목·숫자·상단 메뉴·하단 문구와 겹치지 않게, 화면 안에 둔다
  function settleRead(box) {
    const field = box.closest(".field").getBoundingClientRect();
    // 여백은 iPad 11″(1194×834) 기준 px × 화면 비율 (styles/globals.css의 --u)
    const u = unit();
    const pad = 22 * u, margin = 70 * u, edge = 78 * u;
    const obstacles = [...document.querySelectorAll(".pair .t-l, .pair .t-s, .count2 .num, .count2 .t-s, .bottom")].map((el) => el.getBoundingClientRect());
    const hit = (a, b) => a.left < b.right + pad && a.right > b.left - pad && a.top < b.bottom + pad && a.bottom > b.top - pad;
    for (let n = 0; n < 8; n++) {
      const r = box.getBoundingClientRect();
      let dx = 0, dy = 0;
      if (r.left < field.left + margin) dx += field.left + margin - r.left;
      if (r.right > field.right - margin) dx -= r.right - (field.right - margin);
      if (r.top < field.top + edge) dy += field.top + edge - r.top;
      if (r.bottom > field.bottom - edge) dy -= r.bottom - (field.bottom - edge);
      let best = null;
      for (const o of obstacles) {
        if (!hit(r, o)) continue;
        const wide = o.width > field.width * 0.7;
        const moves = wide
          ? [[0, o.bottom + pad - r.top], [0, o.top - pad - r.bottom]]
          : [[o.right + pad - r.left, 0], [o.left - pad - r.right, 0], [0, o.bottom + pad - r.top], [0, o.top - pad - r.bottom]];
        moves.sort((a, b) => Math.abs(a[0]) + Math.abs(a[1]) - (Math.abs(b[0]) + Math.abs(b[1])));
        const cost = Math.abs(moves[0][0]) + Math.abs(moves[0][1]);
        if (!best || cost < best.cost) best = { dx: moves[0][0], dy: moves[0][1], cost };
      }
      if (best) { dx += best.dx; dy += best.dy; }
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) break;
      const cx = r.left + r.width / 2 + dx, cy = r.top + r.height / 2 + dy;
      box.style.left = ((cx - field.left) / field.width * 100) + "%";
      box.style.top = ((cy - field.top) / field.height * 100) + "%";
    }
    const end = box.getBoundingClientRect();
    let fixX = 0, fixY = 0;
    if (end.left < field.left + margin) fixX = field.left + margin - end.left;
    if (end.right > field.right - margin) fixX = field.right - margin - end.right;
    if (end.top < field.top + edge) fixY = field.top + edge - end.top;
    if (end.bottom > field.bottom - edge) fixY = field.bottom - edge - end.bottom;
    if (fixX || fixY) {
      box.style.left = ((end.left + end.width / 2 + fixX - field.left) / field.width * 100) + "%";
      box.style.top = ((end.top + end.height / 2 + fixY - field.top) / field.height * 100) + "%";
    }
    const mid = box.getBoundingClientRect();
    const x = (mid.left + mid.width / 2 - field.left) / field.width;
    const y = (mid.top + mid.height / 2 - field.top) / field.height;
    const side = x < 0.4 ? "left" : x > 0.6 ? "right" : "";
    const band = y < 0.42 ? "Top" : y > 0.62 ? "Bottom" : "Middle";
    box.querySelector("em").textContent = side ? band + " " + side : band;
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
      if (c.dataset.locked) return;
      c.style.width = "max-content";                     // 내용만큼의 폭을 재고
      c.style.width = toU(c.getBoundingClientRect().width);
      c.dataset.locked = "1";
      c.style.justifyContent = "flex-start";
    });
  }
  function wrapLabel(p) {
    if (!p.querySelector(".lbl")) p.innerHTML = `<span class="lbl">${p.innerHTML}</span>`;
    const lbl = p.querySelector(".lbl");
    // 캡슐 안 글자는 좌우 여백을 같게 두고 정가운데에 둔다
    lbl.style.translate = "none";
    return lbl;
  }

  async function shrinkPill(p, delay, pace = 1) {
    if (p.closest(".field")) return hidePill(p, delay);
    await wait(delay);
    wrapLabel(p).style.opacity = 0;
    const w = p.offsetWidth, h = p.offsetHeight;
    p.style.padding = "0";
    await p.animate([{ width: w + "px" }, { width: h + "px" }], { duration: 420 * pace, easing: EASE, fill: "forwards" }).finished.catch(() => {});
    await p.animate([{ scale: 1, opacity: 1 }, { scale: 0, opacity: 0 }], { duration: 320 * pace, easing: "cubic-bezier(.5,0,.8,.4)", fill: "forwards" }).finished.catch(() => {});
  }
  // 떠 있는 캡슐(CSS로 그리는 것): 폭은 그대로 두고 보이는 영역만 왼쪽 점 → 오른쪽 끝까지 열어서, 글자도 함께 드러난다
  const OPEN = "inset(0px 0px 0px 0px round 99px)";
  async function revealPill(p, full, delay) {
    wrapLabel(p);
    const h = p.offsetHeight;
    p.style.opacity = 0;
    await wait(delay);
    p.style.opacity = "";
    p._born = clock();
    p.classList.add("born");
    later(() => p.classList.remove("born"), 1400);
    p.animate([
      { clipPath: `inset(0px ${full - h}px 0px 0px round 99px)`, opacity: 0 },
      { clipPath: `inset(0px ${(full - h) * 0.85}px 0px 0px round 99px)`, opacity: 1, offset: 0.15 },
      { clipPath: OPEN, opacity: 1 },
    ], { duration: 1000, easing: EASE }).finished.then(() => p.classList.add("lit"), () => {});
  }
  async function hidePill(p, delay) {
    await wait(delay);
    if (p.classList.contains("lit")) { p.classList.remove("lit"); await wait(350); }   // 글로우가 먼저 꺼진 뒤 접힌다
    const w = p.offsetWidth, h = p.offsetHeight;
    await p.animate([{ clipPath: OPEN, opacity: 1 }, { clipPath: `inset(0px ${w - h}px 0px 0px round 99px)`, opacity: 0.6 }],
      { duration: 520, easing: EASE, fill: "forwards" }).finished.catch(() => {});
    await p.animate([{ opacity: 0.6, scale: 1 }, { opacity: 0, scale: 0.6 }], { duration: 260, easing: "cubic-bezier(.5,0,.8,.4)", fill: "forwards" }).finished.catch(() => {});
  }

  async function growPill(p, full, delay, pace = 1) {
    if (p.closest(".read-pills")) return;
    if (p.closest(".field")) return revealPill(p, full, delay);
    const lbl = wrapLabel(p), h = p.offsetHeight;
    p.style.width = toU(h); p.style.padding = "0"; p.style.opacity = 0; lbl.style.opacity = 0;
    await wait(delay);
    p.style.opacity = "";
    p._born = clock();
    p.classList.add("born");
    later(() => p.classList.remove("born"), 1400 * pace);
    p.animate([{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], { duration: 420 * pace, easing: EASE, fill: "backwards" });
    await wait(300 * pace);
    p.style.width = toU(full); p.style.padding = "";
    p.animate([{ width: h + "px" }, { width: full + "px" }], { duration: 650 * pace, easing: EASE });
    later(() => {
      const cs = getComputedStyle(p);
      const pad = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
      const need = Math.ceil(lbl.scrollWidth + pad);
      if (need > p.getBoundingClientRect().width + 1) p.style.width = toU(need);
      // 떠 있는 캡슐은 다 자란 뒤 글자 폭에 맞춰 스스로 크기를 잡게 둔다 (재어 둔 폭이 글꼴과 어긋나 삐져나오지 않게)
      if (p.closest(".float-pills")) p.style.width = "";
      const row = p.closest(".row,.pills");
      if (row && row.dataset.locked) {
        const first = row.firstElementChild.getBoundingClientRect();
        const last = row.lastElementChild.getBoundingClientRect();
        const span = Math.ceil(last.right - first.left);
        if (span > row.getBoundingClientRect().width + 1) row.style.width = toU(span);
      }
      lbl.style.opacity = 1;   // 캡슐이 글자보다 넓어진 뒤에 가운데로 켠다
    }, 720 * pace);
    later(() => p.classList.add("shown"), 720 * pace);
  }

  // 보이스 비주얼라이저: 'Speak to enter'가 사라지고 막대가 커져 색으로 일렁이며 'Listening…'으로, 그리고 돌아온다
  // Refine: 들은 말이 다 뜬 뒤 → 'Speak to enter'가 Listening으로 변했다 돌아오고 → 하나(keeper)만 남기고 나머지는 흐려진다
  async function refineMoment(tok, delay) {
    await voiceMoment(tok, delay, 2400);
    if (tok !== token) return;
    await wait(500); if (tok !== token) return;
    layer.querySelectorAll(".field .pill:not(.keeper)").forEach((p, i) =>
      p.animate([{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.92 }], { duration: 1200, delay: i * 140, easing: EASE, fill: "forwards" }));
  }

  // Missed: 왼쪽·오른쪽을 보던 장면이 걷히고, 분류되지 않은 세 장이 그 자리에 남는다
  async function missedMoment(tok, at) {
    await wait(at);
    if (tok !== token) return;
    layer.querySelectorAll(".look-left, .look-right").forEach((el) => {
      el.querySelectorAll(".pill").forEach((p, i) => shrinkPill(p, i * 90));
      el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, easing: EASE, fill: "forwards" });
    });
  }

  // Group: Printing…이 차오르는 동안 오른쪽 캡슐이 뜨고, 다 나오면 Holding it out으로 바뀐다
  async function holdMoment(tok, at) {
    await wait(at);
    if (tok !== token) return;
    // 앞 문장이 천천히 걷힌 뒤에 다음 문장이 들어온다 (겹쳐 휙 바뀌지 않게)
    layer.querySelectorAll(".hold-now").forEach((el) => {
      el.querySelectorAll(".pill").forEach((p, i) => shrinkPill(p, i * 80, 1.8));
      el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1300, easing: EASE, fill: "forwards" });
    });
  }

  // Place: 어디에 둘지 고르던 문장이 걷히고, 영향이 큰 순서의 번호 캡슐이 남는다
  async function placeMoment(tok, at) {
    await wait(at);
    if (tok !== token) return;
    layer.querySelectorAll(".place-now").forEach((el) => {
      el.querySelectorAll(".pill").forEach((p, i) => shrinkPill(p, i * 80));
      el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 640, easing: EASE, fill: "forwards" });
    });
  }

  // Done: 오늘 정리를 거두고, 다음 그룹을 기다리는 문장과 묶음이 남는다
  async function doneMoment(tok, at) {
    await wait(at);
    if (tok !== token) return;
    layer.querySelectorAll(".done-now").forEach((el) => {
      el.querySelectorAll(".pill").forEach((p, i) => shrinkPill(p, i * 80));
      el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 640, easing: EASE, fill: "forwards" });
    });
  }

  async function groupMoment(tok) {
    const bar = layer.querySelector(".print i");
    const print = layer.querySelector(".print");
    const box = layer.querySelector(".read-one");
    if (bar && !reduced) bar.animate([{ width: "0%" }, { width: "100%" }], { duration: 2200, easing: EASE, fill: "forwards" });
    else if (bar) bar.style.width = "100%";
    await wait(reduced ? 180 : 700);
    if (tok !== token) return;
    if (box) {
      // 블롭은 오른쪽 아래 중심에서 자라 올라오므로 먼저 출발시키고, 테가 캡슐 자리에 닿을 무렵 캡슐을 연다
      const pill = box.querySelector(".pill");
      if (pill) pill._born = clock();   // 뒤의 블롭이 이 순간부터 자란다 (cue)
      await wait(reduced ? 0 : 650);
      if (tok !== token) return;
      box.style.opacity = "1";
      if (pill && !reduced) {
        // 점에서 천천히 열리며 또렷해진다
        const w = pill.offsetWidth, h = pill.offsetHeight || 44;
        pill.animate([
          { clipPath: `inset(0px ${Math.max(0, w - h)}px 0px 0px round 99px)`, opacity: 0, filter: "blur(6px)" },
          { clipPath: `inset(0px ${Math.max(0, w - h) * 0.8}px 0px 0px round 99px)`, opacity: 1, filter: "blur(2px)", offset: 0.25 },
          { clipPath: "inset(0px 0px 0px 0px round 99px)", opacity: 1, filter: "blur(0px)" },
        ], { duration: 1300, easing: "cubic-bezier(.22,.61,.36,1)" });
        const em = box.querySelector("em");
        if (em) em.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900, delay: 300, easing: EASE, fill: "backwards" });
      }
    }
    await wait(reduced ? 160 : 1700);
    if (tok !== token || !print) return;
    print.animate([{ opacity: 1 }, { opacity: 0 }], { duration: reduced ? 180 : 460, easing: EASE, fill: "forwards" });
    // 선택 캡슐이 여유 있게 머문 뒤 듣기가 켜지고, I'll take it 옆의 것만 사라진 다음 넘어간다
    await wait(reduced ? 500 : 6200);
    if (tok !== token) return;
    await quiet(tok); if (tok !== token) return;
    wantListen = true;
    listen.classList.add("on", "voicing");
    const read = layer.querySelector(".read-one");
    if (read) read.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 640, easing: EASE, fill: "forwards" });
    await wait(reduced ? 500 : 2800);
    if (tok !== token) return;
    const keep = layer.querySelector(".pill.keep");
    const keepRow = keep?.closest(".row");
    [...(keepRow?.querySelectorAll(".pill:not(.keep)") || [])].forEach((p, i) => shrinkPill(p, i * 140));
    // 옆의 것이 사라지는 동안 줄의 폭을 남는 캡슐 폭으로 줄인다: 줄은 가운데 기준이라 남는 캡슐이 가운데로 미끄러진다
    if (keepRow && keep) {
      const from = keepRow.getBoundingClientRect().width, to = keep.getBoundingClientRect().width;
      keep.style.flexShrink = "0";
      keepRow.style.width = toU(to);
      if (!reduced) keepRow.animate([{ width: from + "px" }, { width: to + "px" }], { duration: 1400, delay: 120, easing: "cubic-bezier(.65,0,.35,1)", fill: "backwards" });
    }
    await wait(reduced ? 700 : 2600);
    if (tok !== token) return;
    if (auto) go(now + 1);
  }

  // 선택 캡슐이 다 뜬 뒤: 듣기가 켜지고, 들은 말처럼 No rush가 생겨난 다음 넘어간다
  async function rushMoment(tok, at) {
    await wait(at);
    if (tok !== token) return;
    await quiet(tok); if (tok !== token) return;
    wantListen = true;
    listen.classList.add("on", "voicing");
    await wait(reduced ? 400 : 2000);
    if (tok !== token) return;
    const rush = layer.querySelector(".pill.norush");
    if (rush) {
      growPill(rush, rush._full || 180, 0);
      await wait(reduced ? 500 : 1700);
    }
    if (tok !== token) return;
    if (auto) go(now + 1);
  }

  async function voiceMoment(tok, delay, dur) {
    await wait(delay); if (tok !== token) return;
    await quiet(tok); if (tok !== token) return;
    listen.classList.add("voicing");          // 막대가 커지고 색이 번지며, 문구가 Listening…으로 겹쳐 바뀐다
    await wait(dur);
    listen.classList.remove("voicing");       // 같은 길로 천천히 돌아온다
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

  async function exitLayer(keep) {
    lockRows(layer);
    const jobs = [];
    const pills = [...layer.querySelectorAll(".pill,.cta")].filter((p) => !keep.has(p.dataset.k)).reverse();
    pills.filter((p) => parseFloat(getComputedStyle(p).opacity) < 0.05).forEach((p) => (p.style.visibility = "hidden"));
    const live = pills.filter((p) => p.style.visibility !== "hidden");
    live.forEach((p, i) => jobs.push(shrinkPill(p, i * 170)));
    const memo = layer.querySelector(".memo");
    if (memo) jobs.push(shrinkMemo(memo));
    const texts = [...layer.querySelectorAll(":scope > :not(.row):not(.pills):not(.memo):not(.cta):not(.field):not(.float):not(.ncap), .row > :not(.pill), .ncap > em")].filter((el) => !keep.has(el.dataset.k));
    texts.forEach((el, i) => {
      const delay = pills.length * 120 + i * 60;
      // .later는 절대위치 자식을 감싼다. 블러·이동을 주면 퍼센트 위치가 화면 위로 붙는다
      if (el.classList.contains("later")) jobs.push(el.animate([{ opacity: getComputedStyle(el).opacity }, { opacity: 0 }], { duration: 480, delay, easing: EASE, fill: "forwards" }).finished.catch(() => {}));
      else jobs.push(fadeOut(el, delay));
    });
    await Promise.all(jobs);
  }

  function enterLayer(shared, s, tok) {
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
      // 목소리가 있으면 인사를 다 말할 때까지(lead) 질문이 가운데 머문 뒤에 듣는다
      q.animate([{ translate: `0 ${innerHeight * 0.06}px` }, { translate: `0 ${innerHeight * 0.06}px`, offset: (3588 + lead) / (4600 + lead) }, { translate: "0 0" }], { duration: 4600 + lead, easing: EASE });
      flowed.add(q);
      voiceMoment(tok, 900 + lead, 2700);
      t = 4300 + lead;
    }
    // 글자들: 흐림 → 또렷
    const texts = [...layer.querySelectorAll(":scope > :not(.row):not(.pills):not(.memo):not(.cta):not(.field):not(.float):not(.ncap):not(.note-float), .row > :not(.pill), .ncap > em")].filter((el) => !flowed.has(el));
    const lateBy = (el) => {
      if (!s.splitAt) return 0;
      if (el.closest(".later")) return s.splitAt + (s.intro === "group" ? 200 : s.intro === "hold" ? 1000 : s.intro === "missed" || s.intro === "place" || s.intro === "done" ? 280 : 600);
      if (el.closest(".look-right")) return s.intro === "missed" ? 3600 : 1700;
      return 0;
    };
    texts.forEach((el, i) => {
      const delay = t + i * 120 + lateBy(el);
      // .later는 절대위치 자식을 감싼다. 블러·이동을 주면 퍼센트 위치가 위로 붙었다가 제자리로 떨어진다
      if (el.classList.contains("later")) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: s.intro === "hold" ? 1400 : 800, delay, easing: EASE, fill: "backwards" });
      else fadeIn(el, delay);
    });
    // 캡슐들: 점에서 하나씩 자라난다
    const pace = s.intro === "missed" ? 1.7 : 1;
    let d = t + Math.min(texts.length, 3) * 120 + (s.intro === "missed" ? 520 : 250);
    pills.forEach((p, i) => {
      if (flowed.has(p) || p.classList.contains("dir")) return;
      if (p.classList.contains("norush")) { p._full = full[i]; p.style.opacity = 0; return; }
      const lb = lateBy(p);
      if (lb && d < lb + 500) d = lb + 500;
      growPill(p, full[i], d, pace);
      d += s.intro === "missed" ? 980 : 520;
    });
    if (s.intro === "direction") pills.forEach((p, i) => { if (p.classList.contains("dir")) growPill(p, full[i], reduced ? 0 : Number(p.dataset.at) || 0); });
    if (s.intro === "refine") refineMoment(tok, d + 900);
    if (s.intro === "heard") voiceMoment(tok, 400, 2600);
    if (s.intro === "missed") missedMoment(tok, s.splitAt);
    if (s.intro === "group") groupMoment(tok);
    if (s.intro === "hold") { holdMoment(tok, s.splitAt); rushMoment(tok, s.splitAt + 4200); }
    if (s.intro === "place") placeMoment(tok, s.splitAt);
    if (s.intro === "done") doneMoment(tok, s.splitAt);
    // 메모: 점 → 캡슐 → 사각형 → 포스트잇
    const memo = layer.querySelector(".memo");
    if (memo) growMemo(memo, t);
  }

  const onClick = (e) => {
    const b = e.target.closest("[data-go]");
    if (!b) return;
    const g = b.dataset.go;
    go(g[0] === "+" || g[0] === "-" ? now + Number(g) : Number(g));
  };
  const onKey = (e) => {
    if (e.target.closest?.("input, textarea")) return;   // 패널에서 대사를 고치는 중
    if (e.key === "ArrowRight") go(now + 1);
    if (e.key === "ArrowLeft") go(now - 1);
  };
  layer.addEventListener("click", onClick);
  addEventListener("keydown", onKey);

  // ───────── WebGL ─────────
  const gl = canvas.getContext("webgl", { antialias: false });
  const loc = {};
  let prog = null;
  if (gl) {
    const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; };
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const pl = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(pl);
    gl.vertexAttribPointer(pl, 2, gl.FLOAT, false, 0, 0);
    for (const n of ["uRes", "uTime", "uPhase", "uRing", "uPulse", "uBlob", "uBlob2", "uBlob3", "uSoft", "uHor", "uCap", "uCapMix", "uTone", "uListen", "uLip", "uP", "uPS", "uL", "uK"]) loc[n] = gl.getUniformLocation(prog, n);
  }
  // 캔버스의 실제 화면 크기(CSS px)를 기준으로 해상도를 맞춘다. 매 프레임 캔버스 자체를 재서, 크기가 바뀐 프레임에만 다시 맞춘다
  // (창 크기만 보면 iPad Safari에서 페이지가 뜨는 도중·주소창 변화로 캔버스만 바뀐 것을 놓쳐, 셰이더가 그리는 캡슐 몸통이 글자와 가로로 어긋난다)
  let view = canvas.getBoundingClientRect();
  let seen = "";
  function checkSize() {
    const v = canvas.getBoundingClientRect();
    const key = `${v.left},${v.top},${v.width}x${v.height}@${devicePixelRatio}`;
    if (key !== seen) { seen = key; resize(); }
  }
  function resize() {
    view = canvas.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    const w = Math.max(1, Math.round(view.width * dpr)), h = Math.max(1, Math.round(view.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      if (gl) gl.viewport(0, 0, w, h);
    }
  }
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(document.body);

  // 빛·테두리·펄스 값은 슬라이드가 바뀔 때 부드럽게 따라간다
  const slots = Array.from({ length: 9 }, () => ({ id: null, x: 0.5, y: 0.5, sx: 0.1, sy: 0.1, k: 0, i: 0, cap: 0, blur: 0 }));
  const ring = { w: 0.12, s: 0, bright: 0, line: 0, soft: 0.7, _skip: 0 };
  const blob = { x: 0.5, y: 0.8, r: 1.9, m: 0 };
  const blob2 = { x: 0.5, y: 0.8, r: 1.9, a: 0 };
  const blob3 = { x: 0.5, y: 0.8, r: 1.9, a: 0 };
  const cue = { key: -1, from: null };
  const smooth = { key: -1 };
  const hor = { v: 1, wake: 0 };
  const cap = { x: 0, y: 0, w: 0, h: 0, m: 0 };
  const textRange = document.createRange();

  const pulse = { phase: 0, a: 0, v: 0 };
  const tone = { r: 1, g: 0.6, b: 0.45, a: 0 };
  const listenGlow = { v: 0 };
  const talk = { v: 0 };   // 로봇 목소리 크기 → 테두리가 말에 맞춰 밝아진다
  let talkShown = false;
  const lip = { v: 0 };
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let phase = 0, last = 0, countStart = 0, countSlide = -1, countShown = "";

  function frame() {
    if (!alive) return;
    checkSize();
    const t = tick();
    if (paused) holdAnimations();   // 멈춘 동안 새로 시작된 것도 붙잡아 둔다
    const eff = speed * boost;
    const dt = Math.min(0.1 * eff, (t - last) / 1000);
    last = t;
    // 재생속도: 화면의 CSS 전환·애니메이션도 같은 빠르기로
    if (eff !== 1 || rateSet) {
      rateSet = eff !== 1;
      for (const a of document.getAnimations()) if (a.playbackRate !== eff) a.playbackRate = eff;
    }
    if (seekTo >= 0 && seekArmed && started && enteredAt >= stepAt && clock() - enteredAt >= seekTo) endSeek();
    const s = SLIDES[now];
    const ease = 1 - Math.exp(-dt * 2.2);
    const breath = 0.5 + 0.5 * Math.sin(t / 1400);

    let shownOrbs = 99;
    if (s.orbs && countSlide === now) {
      const age = clock() - countStart;
      const step = reduced ? s.count : readAt(s, age);
      const base = Math.min(s.countFrom || 0, Math.floor(age / 240));
      shownOrbs = Math.min(s.orbs, base + step);
    }
    for (const target of s.L) {
      const b = target.breath ? breath : 0;
      const tg = { ...target, sx: target.sx + 0.012 * b, sy: target.sy + 0.012 * b, i: target.i + 0.08 * b, cap: target.cap ?? 0 };
      if (s.orbs && String(target.id).startsWith("orb")) {
        const idx = Number(String(target.id).slice(3));
        if (idx >= shownOrbs) {
          const held = slots.find((o) => o.id === target.id);
          if (held) held.i += (0 - held.i) * ease;
          continue;
        }
        const wob = t / 1000;
        tg.x += Math.sin(wob * 0.45 + idx) * 0.018;
        tg.y += Math.cos(wob * 0.32 + idx * 1.4) * 0.02;
      }
      // Follow의 보라색 빛은 오른쪽 캡슐 한가운데, 글자 뒤에 둔다
      let pillShown = true;
      if (target.id === "people") {
        const pill = layer.querySelector(".ncap .pill");
        pillShown = !!pill?.classList.contains("shown");
        if (!pillShown) tg.i = 0;   // 캡슐이 다 뜨기 전에는 빛을 켜지 않는다
        if (pill && view.width && view.height) {
          const r = pill.getBoundingClientRect();
          tg.x = (r.left - view.left + r.width / 2) / view.width;
          tg.y = (r.top - view.top + r.height / 2) / view.height;
        }
      }
      let slot = slots.find((o) => o.id === tg.id) ?? slots.find((o) => o.i < 0.02) ?? slots[slots.length - 1];
      if (slot.id !== tg.id) Object.assign(slot, { id: tg.id, x: tg.x, y: tg.y + (String(tg.id).startsWith("orb") ? 0.07 : 0), sx: tg.sx * 0.6, sy: tg.sy * 0.6, cap: tg.cap });
      slot.k = tg.k;
      slot.blur = String(tg.id).startsWith("orb") ? 1 : 0;
      const iEase = target.id === "people" ? 1 - Math.exp(-dt * 1.1) : ease;
      for (const key of ["x", "y", "sx", "sy", "cap"]) slot[key] += (tg[key] - slot[key]) * ease;
      slot.i += (tg.i - slot.i) * (pillShown ? iEase : ease);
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
    // 앞 장면이 빠지는 동안은 아직 새 장면의 0초다 (지난 장면의 시간으로 '이미 생길 때'라고 잘못 읽지 않게)
    const age = enteredAt >= stepAt ? clock() - enteredAt : 0;
    const splitNow = !s.splitAt || age > s.splitAt;
    const born = (b) => b && (reduced || b.at == null || age > b.at);
    // Missed: 오른쪽 아래가 나올 때 이미 두 개로 갈라지고, 다음 문장으로 바뀌어도 그 둘을 유지한다
    const pairNow = s.intro === "missed" ? born(s.blob2) : splitNow;
    let B = !pairNow && s.blobFirst ? s.blobFirst : s.blob;
    if (s.rings && s.splitAt && age > s.splitAt) B = { ...s.blob, ...s.rings.blob };
    // rings.k: 둘로 갈라져 양옆으로 물러나는 속도 (작을수록 천천히)
    const ringsGo = s.rings?.k && s.splitAt && age > s.splitAt;
    const e3 = 1 - Math.exp(-dt * (ringsGo ? s.rings.k : Math.max(B.r, blob.r) > 1.2 ? 3.2 : 0.9));
    blob.x += (B.x - blob.x) * e3; blob.y += (B.y - blob.y) * e3; blob.r += (B.r - blob.r) * e3;
    blob.m += (B.m - blob.m) * e3;
    // 두 번째 구: 있으면 첫 번째 구에서 빠져나와 제자리로, 없으면 다시 첫 번째 구로 합쳐진다
    let B2 = (s.intro === "missed" ? pairNow : splitNow && born(s.blob2)) ? s.blob2 : null;
    if (s.rings) B2 = s.splitAt && age > s.splitAt ? { ...s.blob2, ...s.rings.blob2 } : s.blob2;
    // Missed는 큰 원이 왼쪽에서 건너면 테두리가 위로 솟았다가 내려온다. 오른쪽 자리에서 커지게 한다
    // Direction도 캡슐이 뜨는 자리에서 바로 커진다
    if (B2 && blob2.a < 0.02) Object.assign(blob2, s.intro === "missed" || s.intro === "direction" ? { x: B2.x, y: B2.y, r: B2.r * 0.72 } : { x: blob.x, y: blob.y, r: blob.r });
    const T2 = B2 ?? blob;
    blob2.x += (T2.x - blob2.x) * e3; blob2.y += (T2.y - blob2.y) * e3; blob2.r += (T2.r - blob2.r) * e3;
    blob2.a += ((B2 ? 1 : 0) - blob2.a) * e3;
    // 세 번째 구: 두 번째 구에서 갈라져 나온다. Direction은 아래쪽에서 올라온다
    const B3 = splitNow && born(s.blob3) ? s.blob3 : null;
    if (B3 && blob3.a < 0.02) Object.assign(blob3, s.intro === "direction" ? { x: B3.x, y: 1.08, r: B3.r } : { x: blob2.x, y: blob2.y, r: blob2.r });
    const T3 = B3 ?? blob2;
    blob3.x += (T3.x - blob3.x) * e3; blob3.y += (T3.y - blob3.y) * e3; blob3.r += (T3.r - blob3.r) * e3;
    blob3.a += ((B3 ? 1 : 0) - blob3.a) * e3;
    // grow: 캡슐이 뜨는 순간 제자리의 한 점에서 중심을 지킨 채 부드럽게 커진다 (투명도로 서서히 켜면 셰이더에서 늦게 툭 튀어나온다)
    const growIn = (B, o) => {
      const t = Math.min(1, Math.max(0, (age - B.at) / B.grow));
      const e = t * t * (3 - 2 * t) * 0.35 + (1 - Math.pow(1 - t, 3)) * 0.65;   // 시작은 빠르게, 끝은 아주 부드럽게
      const r = B.r * (0.02 + 0.98 * e);
      o.x = B.x; o.y = B.y + (B.r - r) * view.width / view.height; o.r = r; o.a = 1;
    };
    // smooth: 넘어오는 순간부터 큰 구는 한 곡선으로 새 자리로 흐르고, 이 장면에서 아직 없는 구는 제 중심으로 살며시 줄어들어 사라진다
    // 멈췄다 출발하는 일 없이, 넘기는 순간부터 끝까지 한 번에 이어진다. 끝나면 평소 흐름(갈라짐 등)에 넘겨준다
    const smoothT = s.smooth ? (clock() - stepAt) / s.smooth : 1;
    if (s.smooth && smoothT < 1 && !(s.rings && s.splitAt && age > s.splitAt)) {
      if (smooth.key !== stepAt) Object.assign(smooth, { key: stepAt, b1: { ...blob }, b2: { ...blob2 }, b3: { ...blob3 } });
      const ease = (t) => { const u = 1 - (1 - t) * (1 - t); return u * u * u * (u * (u * 6 - 15) + 10); };
      const e = ease(Math.max(0, smoothT));
      const f = smooth.b1, ar = view.width / view.height;
      const lerp = (a, b, k) => a + (b - a) * k;
      Object.assign(blob, { x: lerp(f.x, s.blob.x, e), y: lerp(f.y, s.blob.y, e), r: lerp(f.r, s.blob.r, e), m: lerp(f.m, s.blob.m, e) });
      // 이 장면에 없는(아직 안 생긴) 구는 제 중심으로 살며시 줄어들어 사라진다
      const away = (o, from, B) => {
        if (B && born(B)) return;
        if (from.a < 0.5) { o.a = 0; return; }
        const es = ease(Math.min(1, smoothT / 0.8));
        const r = from.r * (1 - 0.98 * es);
        Object.assign(o, { x: from.x, y: from.y + (from.r - r) * ar, r, a: es >= 1 ? 0 : 1 });
      };
      // 이 장면에 처음부터 있는 구는 지금 모양에서 새 자리로 함께 흐른다 (없던 것이면 제자리의 작은 점에서 커진다)
      const flow = (o, from, B) => {
        const st = from.a >= 0.5 ? from : { x: B.x, y: B.y + B.r * 0.96 * ar, r: B.r * 0.04 };
        Object.assign(o, { x: lerp(st.x, B.x, e), y: lerp(st.y, B.y, e), r: lerp(st.r, B.r, e), a: 1 });
      };
      if (s.blob2 && !s.blob2.grow && !s.blob2.cue && s.blob2.at == null) flow(blob2, smooth.b2, s.blob2);
      else away(blob2, smooth.b2, s.blob2);
      away(blob3, smooth.b3, s.blob3);
    }
    if (s.blob2?.grow && born(s.blob2)) growIn(s.blob2, blob2);
    if (s.blob3?.grow && born(s.blob3)) growIn(s.blob3, blob3);
    // cue: 캡슐이 뜨기 전에는 두 번째 구가 제 중심으로 살며시 줄어들어 있다가, 캡슐이 뜨는 순간 같은 자리에서 부드럽게 커진다
    if (s.blob2?.cue) {
      const B = s.blob2, ar = view.width / view.height;
      const at = (r) => ({ x: B.x, y: B.y + (B.r - r) * ar, r });   // 중심을 지킨 채 반지름만 바꾼 위치
      // 위의 일반 이동이 섞이지 않게, 이 구는 지난 프레임의 자기 상태에서 이어 간다
      if (cue.key !== enteredAt) Object.assign(cue, { key: enteredAt, from: null, cur: { x: blob2.x, y: blob2.y, r: blob2.r, a: blob2.a } });
      Object.assign(blob2, cue.cur);
      const bornAt = layer.querySelector(B.cue)?._born;
      if (!bornAt) {
        const small = at(B.r * 0.04);
        if (blob2.a < 0.5) Object.assign(blob2, small);
        else { const k = 1 - Math.exp(-dt * 3); for (const n of ["x", "y", "r"]) blob2[n] += (small[n] - blob2[n]) * k; }
        blob2.a = 1;
      } else {
        if (!cue.from) cue.from = { r: blob2.r };
        const t = Math.min(1, (clock() - bornAt) / B.cueDur);
        const u = 1 - (1 - t) * (1 - t);
        const e = u * u * u * (u * (u * 6 - 15) + 10);
        Object.assign(blob2, at(cue.from.r + (B.r - cue.from.r) * e), { a: 1 });
      }
      cue.cur = { x: blob2.x, y: blob2.y, r: blob2.r, a: blob2.a };
    }
    phase += dt * (reduced ? 0.15 : 0.8);

    // Notes: 0→6, 끝에서 원래 블롭 톤. Follow: 6에서 세 장 더 읽어 9
    const counting = !!(s.count && countSlide === now);
    let wantTone = 0;
    if (counting) {
      const age = Math.max(0, clock() - countStart);
      const n = reduced ? s.count : readAt(s, age);
      const nSoon = reduced ? s.count : readAt(s, age + READ_FADE);   // 곧 나올 장: 앞 장을 미리 걷기 시작한다
      if (n > 0 && n < s.count) {
        const i = n - 1;
        const A = TONES[i % TONES.length], B = TONES[Math.min(TONES.length - 1, i + 1)];
        const f = Math.min(1, Math.max(0, (age - READ_LEAD) / READ_STEP - (n - 1)));
        tone.r = A[0] + (B[0] - A[0]) * f;
        tone.g = A[1] + (B[1] - A[1]) * f;
        tone.b = A[2] + (B[2] - A[2]) * f;
        wantTone = 1;
      }
      const label = String((s.countFrom || 0) + nSoon);
      if (label !== countShown) {
        countShown = label;
        showRead(nSoon, label);
      }
    }
    const talking = !!voice?.speaking();
    if (talking !== talkShown) { talkShown = talking; document.documentElement.classList.toggle("speaking", talking); }
    talk.v = voice ? voice.level(dt) : 0;
    listenGlow.v += (((s.listening || wantListen) && !talking ? 1 : 0) - listenGlow.v) * (1 - Math.exp(-dt * 2.4));
    lip.v += ((s.lip ?? 0) - lip.v) * (1 - Math.exp(-dt * 2.4));
    tone.a += (wantTone - tone.a) * (1 - Math.exp(-dt * (wantTone ? 8 : 3)));
    if (Math.abs(wantTone - tone.a) < 0.01) tone.a = wantTone;

    if (gl) {
      const Lv = new Float32Array(36), Kv = new Float32Array(36);
      slots.forEach((o, i) => { Lv.set([o.x, o.y, Math.max(o.sx, 0.01), Math.max(o.sy, 0.01)], i * 4); Kv.set([o.k, Math.max(0, o.i), Math.max(0, o.cap), o.blur || 0], i * 4); });
      gl.uniform2f(loc.uRes, canvas.width, canvas.height);
      gl.uniform1f(loc.uTime, t / 1000);
      gl.uniform1f(loc.uPhase, phase);
      gl.uniform4f(loc.uRing, ring.w, ring.s, ring.line, ring.bright);
      gl.uniform4f(loc.uPulse, pulse.phase, reduced ? pulse.a * 0.3 : pulse.a, pulse.v, reduced ? talk.v * 0.3 : talk.v);
      gl.uniform4f(loc.uBlob, blob.x, blob.y, blob.r, reduced ? blob.m * 0.3 : blob.m);
      gl.uniform1f(loc.uSoft, ring.soft);
      // 지평선: Waiting에서만. 넘어가기 직전에 밝아지고(wake), 넘어가면 서서히 사라진다
      hor.v += ((s.horizon ?? 0) - hor.v) * (1 - Math.exp(-dt * 1.6));
      const waking = wakeAt && clock() - wakeAt < 1800;
      hor.wake += ((waking ? 1 : 0) - hor.wake) * (1 - Math.exp(-dt * (waking ? 4 : 1.5)));
      gl.uniform2f(loc.uHor, hor.v, hor.wake);
      // 큰 캡슐: 키워드 글자의 실제 범위를 읽어 그 둘레를 감싼다
      const kw = s.capsule && layer.querySelector('[data-k="topic"] p');
      if (kw) {
        textRange.selectNodeContents(kw);
        const r = textRange.getBoundingClientRect(), k2 = canvas.width / view.width;
        const padX = view.height * 0.09, padY = view.height * 0.075;
        Object.assign(cap, { x: (r.left - view.left + r.width / 2) * k2, y: (r.top - view.top + r.height / 2) * k2, w: (r.width / 2 + padX) * k2, h: (r.height / 2 + padY) * k2 });
      }
      cap.m += ((kw ? 1 : 0) - cap.m) * (1 - Math.exp(-dt * 2));
      if (Math.abs((kw ? 1 : 0) - cap.m) < 0.01) cap.m = kw ? 1 : 0;   // 끝까지 가면 정확히 캡슐/구가 되도록
      gl.uniform4f(loc.uCap, cap.x, cap.y, Math.max(cap.w, cap.h), cap.h);
      gl.uniform1f(loc.uCapMix, cap.m);
      gl.uniform4f(loc.uBlob2, blob2.x, blob2.y, blob2.r, blob2.a);
      gl.uniform4f(loc.uTone, tone.r, tone.g, tone.b, tone.a);
      gl.uniform1f(loc.uListen, listenGlow.v);
      gl.uniform1f(loc.uLip, lip.v);
      gl.uniform4f(loc.uBlob3, blob3.x, blob3.y, blob3.r, blob3.a);
      // 캡슐 버튼: 화면 위치·보임 정도를 매 프레임 읽어 셰이더로 (등장 애니메이션도 그대로 따라간다)
      const Pv = new Float32Array(40), PSv = new Float32Array(40), k = canvas.width / view.width, ky = canvas.height / view.height;
      [...layer.querySelectorAll(".pill, .cta")].slice(0, 10).forEach((el, i) => {
        if (el.closest(".field")) return;   // 떠 있는 캡슐은 CSS로 직접 그린다 (글자와 한 몸이라 어긋나지 않게)
        const r = el.getBoundingClientRect();
        let o = 1;
        for (let n = el; n && n !== document.body; n = n.parentElement) o *= parseFloat(getComputedStyle(n).opacity);
        if (getComputedStyle(el).visibility === "hidden") o = 0;
        // 음성 입력 위의 선택 버튼(.pills, .cta)은 모두 테두리만
        const stroke = el.classList.contains("ghost") || el.closest(".pills") || el.classList.contains("cta");
        const kind = el.classList.contains("live") ? 0 : el.classList.contains("light") ? 5 : stroke ? (el.classList.contains("alt") ? 4 : 3) : el.classList.contains("rev") ? 2 : 0;
        Pv.set([(r.left - view.left + r.width / 2) * k, (r.top - view.top + r.height / 2) * ky, (r.width / 2) * k, (r.height / 2) * ky], i * 4);
        // 생성 하이라이트: 나타난 순간부터 켜졌다가, 다 자라면 천천히 꺼진다
        let hl = 0;
        if (el._born) { const e = clock() - el._born; hl = e < 1000 ? Math.min(1, e / 200) : Math.max(0, 1 - (e - 1000) / 800); }
        PSv.set([kind, o, i * 1.7, hl], i * 4);
      });
      gl.uniform4fv(loc.uP, Pv);
      gl.uniform4fv(loc.uPS, PSv);
      gl.uniform4fv(loc.uL, Lv);
      gl.uniform4fv(loc.uK, Kv);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    raf = requestAnimationFrame(frame);
  }

  go(start || (location.hash === "#insight" ? SLIDES.length - 1 : 0));
  raf = requestAnimationFrame(frame);

  function setPausedNow(v) {
    v = !!v;
    if (v === paused) return;
    tick();
    paused = v;
    document.documentElement.classList.toggle("paused", paused);
    voice?.setHeld(paused);
    if (paused) holdAnimations();
    else { const list = held; held = []; list.forEach((a) => { try { if (a.playState === "paused") a.play(); } catch {} }); }
  }

  // 지금 장면의 ms 지점으로: 뒤로 가면 장면을 처음부터 다시 틀고, 그 지점까지 빠르게 감는다
  function seek(ms) {
    ms = Math.max(0, Number(ms) || 0);
    const age = started && enteredAt >= stepAt ? clock() - enteredAt : -1;
    seekHold = seekTo >= 0 ? seekHold : paused;   // 멈춘 채로 옮기면 도착해서 다시 멈춘다
    voice?.stop(0.08);
    seeking = true;
    setPausedNow(false);
    seekArmed = !(age < 0 || ms < age);
    if (!seekArmed) go(now, true);
    tick();
    boost = SEEK_BOOST;
    seekTo = ms;
  }
  function endSeek() {
    tick();
    boost = 1;
    const at = seekTo;
    seekTo = -1;
    seeking = false;
    // 도착한 시점에 말하던 대사는 그 자리부터 이어서
    const age = clock() - enteredAt;
    for (const k of linesFor(SLIDES[now].label)) {
      const from = age - voiceAt(k);
      if (from >= 0 && from < voiceMs(k) - 150) voice?.play(k, from / 1000);
    }
    if (seekHold) setPausedNow(true);
    onSeek?.(at);
  }

  return {
    go,
    seek,
    seeking: () => seeking,
    // 재생속도 (0.25 ~ 4). 엔진 시계·대기·화면 애니메이션이 함께 바뀐다
    setSpeed(v) { tick(); speed = Math.max(0.25, Math.min(4, Number(v) || 1)); },
    // 일시정지: 지금 화면 그대로 멈춘다 / 풀면 멈춘 지점부터 이어진다
    setPaused(v) {
      if (seekTo >= 0) { seekHold = !!v; return; }   // 감는 중이면 도착한 뒤에 따른다
      setPausedNow(v);
    },
    // 재생 중일 때만 장면 안에서 다음 단계로 스스로 넘어간다 (Group → Direction, On hold → Place)
    setAuto(v) { auto = !!v; },
    // 지금 장면과, 그 장면의 화면이 들어온 뒤 흐른 시간(엔진 시계 ms). 나가는 중이면 0
    scene: () => ({ i: now, age: started && !entering && enteredAt >= stepAt ? clock() - enteredAt : 0 }),
    // 목소리 때문에 이 장면이 더 머물러야 하는 시간 (ms, 엔진 시계): 마지막 대사가 끝날 때까지 + Listening의 미룬 시간
    voiceHold: (i) => (voice?.ready() || voice?.speaking() ? voiceEnd(SLIDES[i].label) : 0),
    lead: (i) => (i === now ? lead : 0),
    // 목소리: 소리 켜고 끄기·볼륨·상태 (리모컨과 패널이 쓴다)
    voice,
    destroy() {
      alive = false;
      token++;
      voice?.destroy();
      document.documentElement.classList.remove("speaking");
      clearInterval(timerLoop);
      timers.clear();
      held.forEach((a) => { try { a.play(); } catch {} });
      document.documentElement.classList.remove("paused");
      cancelAnimationFrame(raf);
      ro.disconnect();
      layer.removeEventListener("click", onClick);
      removeEventListener("keydown", onKey);
      if (gl && prog) gl.deleteProgram(prog);
      layer.innerHTML = "";
      listen.classList.remove("on", "voicing");
    },
  };
}
