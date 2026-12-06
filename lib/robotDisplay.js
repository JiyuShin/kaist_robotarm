import { SLIDES } from "@/data/slides";
import { FRAG, VERT } from "@/lib/robotShader";

// Notes 1→8은 이 팔레트. 9번째는 틴트를 걷고 원래 블롭 톤으로 돌아온다
const TONES = ["#6E4262", "#22305A", "#3E63A8", "#93A4D8", "#B7A6D6", "#E7A6BF", "#F1AC93", "#E48E7B"]
  .map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255));
export const COUNT_MS = 8400;
const READ_SPOTS = [[78, 34], [72, 50], [80, 68], [64, 76], [76, 42], [70, 60]];

// ───────── 페이지 전환: 모든 것이 이어지며 바뀐다 (바로 생기거나 사라지는 것 없음) ─────────
// 1) 나가기: 캡슐은 끝에서부터 하나씩 점으로 줄어 사라지고, 글자는 흐려지며 사라진다
// 2) 이어지는 요소(data-k가 같은 것)는 사라지지 않고 새 자리·크기로 흘러간다
// 3) 들어오기: 글자는 흐림 → 또렷, 캡슐은 점 → 캡슐(빛나는 테두리) → 안정, 메모는 점 → 캡슐 → 사각형 → 포스트잇
const EASE = "cubic-bezier(.3,.7,.2,1)";

export function mountRobotDisplay({ canvas, layer, status, hint, listen, onStep, start = 0 }) {
  let now = 0;
  let token = 0, started = false, busy = false, enteredAt = 0, wakeAt = 0, wantListen = false;
  let alive = true, raf = 0, stepAt = 0;

  // ───────── 시계: 재생속도(speed)만큼 빠르거나 느리게 흐른다 ─────────
  // 엔진 안의 모든 시간(대기·경과·WebGL)은 이 시계를 쓰고, CSS·WAAPI 애니메이션은 frame()에서 playbackRate를 맞춘다
  let speed = 1, vt = 0, lastReal = performance.now(), rateSet = false;
  const tick = () => { const r = performance.now(); vt += (r - lastReal) * speed; lastReal = r; return vt; };
  const clock = () => vt + (performance.now() - lastReal) * speed;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms / speed));
  const later = (fn, ms) => setTimeout(fn, ms / speed);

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
    countSlide = now;
    enterLayer(shared, s, tok);
  }

  let readSeq = 0;
  function showRead(n) {
    const box = layer.querySelector(".read-pills .read-one");
    const notes = SLIDES[now].notes;
    if (!box || !notes?.length) return;
    const seq = ++readSeq;
    const pill = box.querySelector(".pill");
    const reveal = () => {
      if (seq !== readSeq) return;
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
    const live = !reduced && n >= 1 && parseFloat(getComputedStyle(box).opacity) > 0.04;
    if (!live) { reveal(); return; }
    box.getAnimations().forEach((a) => a.cancel());
    pill?.getAnimations().forEach((a) => a.cancel());
    const from = parseFloat(getComputedStyle(box).opacity) || 1;
    box.animate(
      [
        { opacity: from, filter: "blur(0px)", scale: 1 },
        { opacity: 0, filter: "blur(14px)", scale: 0.98 },
      ],
      { duration: Math.round(1100 * Math.max(from, 0.35)), easing: "cubic-bezier(.22, 1, .36, 1)", fill: "forwards" },
    ).finished.then(reveal, () => {});
  }

  // 캡슐은 제목·숫자·상단 메뉴·하단 문구와 겹치지 않게, 화면 안에 둔다
  function settleRead(box) {
    const field = box.closest(".field").getBoundingClientRect();
    const pad = 22;
    const obstacles = [...document.querySelectorAll(".pair .t-l, .pair .t-s, .count2 .num, .count2 .t-s, .bottom")].map((el) => el.getBoundingClientRect());
    const hit = (a, b) => a.left < b.right + pad && a.right > b.left - pad && a.top < b.bottom + pad && a.bottom > b.top - pad;
    for (let n = 0; n < 8; n++) {
      const r = box.getBoundingClientRect();
      let dx = 0, dy = 0;
      if (r.left < field.left + 16) dx += field.left + 16 - r.left;
      if (r.right > field.right - 16) dx -= r.right - (field.right - 16);
      if (r.top < field.top + 78) dy += field.top + 78 - r.top;
      if (r.bottom > field.bottom - 78) dy -= r.bottom - (field.bottom - 78);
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
    if (end.left < field.left + 16) fixX = field.left + 16 - end.left;
    if (end.right > field.right - 16) fixX = field.right - 16 - end.right;
    if (end.top < field.top + 78) fixY = field.top + 78 - end.top;
    if (end.bottom > field.bottom - 78) fixY = field.bottom - 78 - end.bottom;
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
      if (c.style.width.endsWith("px")) return;
      c.style.width = "max-content";                     // 내용만큼의 폭을 재고
      c.style.width = c.getBoundingClientRect().width + "px";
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
    p.style.width = h + "px"; p.style.padding = "0"; p.style.opacity = 0; lbl.style.opacity = 0;
    await wait(delay);
    p.style.opacity = "";
    p._born = clock();
    p.classList.add("born");
    later(() => p.classList.remove("born"), 1400 * pace);
    p.animate([{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], { duration: 420 * pace, easing: EASE, fill: "backwards" });
    await wait(300 * pace);
    p.style.width = full + "px"; p.style.padding = "";
    p.animate([{ width: h + "px" }, { width: full + "px" }], { duration: 650 * pace, easing: EASE });
    later(() => {
      const cs = getComputedStyle(p);
      const pad = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
      const need = Math.ceil(lbl.scrollWidth + pad);
      if (need > p.getBoundingClientRect().width + 1) p.style.width = need + "px";
      // 떠 있는 캡슐은 다 자란 뒤 글자 폭에 맞춰 스스로 크기를 잡게 둔다 (재어 둔 폭이 글꼴과 어긋나 삐져나오지 않게)
      if (p.closest(".float-pills")) p.style.width = "";
      const row = p.closest(".row,.pills");
      if (row && row.style.width.endsWith("px")) {
        const first = row.firstElementChild.getBoundingClientRect();
        const last = row.lastElementChild.getBoundingClientRect();
        const span = Math.ceil(last.right - first.left);
        if (span > row.getBoundingClientRect().width + 1) row.style.width = span + "px";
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
    wantListen = true;
    listen.classList.add("on", "voicing");
    const read = layer.querySelector(".read-one");
    if (read) read.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 640, easing: EASE, fill: "forwards" });
    await wait(reduced ? 500 : 2800);
    if (tok !== token) return;
    const keep = layer.querySelector(".pill.keep");
    [...(keep?.closest(".row")?.querySelectorAll(".pill:not(.keep)") || [])].forEach((p, i) => shrinkPill(p, i * 140));
    await wait(reduced ? 700 : 2600);
    if (tok !== token) return;
    go(now + 1);
  }

  // 선택 캡슐이 다 뜬 뒤: 듣기가 켜지고, 들은 말처럼 No rush가 생겨난 다음 넘어간다
  async function rushMoment(tok, at) {
    await wait(at);
    if (tok !== token) return;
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
    go(now + 1);
  }

  async function voiceMoment(tok, delay, dur) {
    await wait(delay); if (tok !== token) return;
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
      q.animate([{ translate: `0 ${innerHeight * 0.06}px` }, { translate: `0 ${innerHeight * 0.06}px`, offset: 0.78 }, { translate: "0 0" }], { duration: 4600, easing: EASE });
      flowed.add(q);
      voiceMoment(tok, 900, 2700);
      t = 4300;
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
  // 캔버스의 실제 화면 크기(CSS px)를 기준으로 해상도를 맞춘다. 창 크기·배율이 바뀐 프레임에만 다시 잰다
  let view = canvas.getBoundingClientRect();
  let seen = "";
  function checkSize() {
    const key = `${innerWidth}x${innerHeight}@${devicePixelRatio}`;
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
  const follow = { key: -1, from: null, hold: null };
  const cue = { key: -1, from: null };
  const smooth = { key: -1 };
  const hor = { v: 1, wake: 0 };
  const cap = { x: 0, y: 0, w: 0, h: 0, m: 0 };
  const textRange = document.createRange();

  const pulse = { phase: 0, a: 0, v: 0 };
  const tone = { r: 1, g: 0.6, b: 0.45, a: 0 };
  const listenGlow = { v: 0 };
  const lip = { v: 0 };
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let phase = 0, last = 0, countStart = 0, countSlide = -1, countShown = "";

  function frame() {
    if (!alive) return;
    checkSize();
    const t = tick();
    const dt = Math.min(0.1 * speed, (t - last) / 1000);
    last = t;
    // 재생속도: 화면의 CSS 전환·애니메이션도 같은 빠르기로
    if (speed !== 1 || rateSet) {
      rateSet = speed !== 1;
      for (const a of document.getAnimations()) if (a.playbackRate !== speed) a.playbackRate = speed;
    }
    const s = SLIDES[now];
    const ease = 1 - Math.exp(-dt * 2.2);
    const breath = 0.5 + 0.5 * Math.sin(t / 1400);

    let shownOrbs = 99;
    if (s.orbs && countSlide === now) {
      const age = clock() - countStart;
      const u = reduced ? 1 : Math.min(1, Math.max(0, age) / COUNT_MS);
      const step = Math.min(s.count, Math.floor(u * (s.count + 1) - 1e-9));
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
    if (s.smooth) {
      if (smooth.key !== stepAt) Object.assign(smooth, { key: stepAt, b1: { ...blob }, b2: { ...blob2 }, b3: { ...blob3 } });
      const ease = (t) => { const u = 1 - (1 - t) * (1 - t); return u * u * u * (u * (u * 6 - 15) + 10); };
      const e = ease(Math.min(1, (clock() - stepAt) / s.smooth));
      const f = smooth.b1, ar = view.width / view.height;
      Object.assign(blob, { x: f.x + (s.blob.x - f.x) * e, y: f.y + (s.blob.y - f.y) * e, r: f.r + (s.blob.r - f.r) * e, m: f.m + (s.blob.m - f.m) * e });
      const away = (o, from, B) => {
        if (B && born(B)) return;
        if (from.a < 0.5) { o.a = 0; return; }
        const es = ease(Math.min(1, (clock() - stepAt) / (s.smooth * 0.8)));
        const r = from.r * (1 - 0.98 * es);
        Object.assign(o, { x: from.x, y: from.y + (from.r - r) * ar, r, a: es >= 1 ? 0 : 1 });
      };
      away(blob2, smooth.b2, s.blob2);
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
    // follow: 캡슐이 뜨기 전까지 블롭은 제자리에 두고, 캡슐이 뜨는 그 순간부터 한 번에 부드럽게 제자리로 간다
    if (s.follow && !(s.splitAt && age > s.splitAt)) {
      if (follow.key !== enteredAt) Object.assign(follow, { key: enteredAt, from: null, hold: { b1: { ...blob }, b2: { ...blob2 }, b3: { ...blob3 } } });
      const bornAt = layer.querySelector(s.follow.sel)?._born;
      if (!bornAt) { Object.assign(blob, follow.hold.b1); Object.assign(blob2, follow.hold.b2); Object.assign(blob3, follow.hold.b3); }
      else {
        const h = follow.hold;
        if (!follow.from) follow.from = { b1: h.b1, b2: h.b2.a > 0.5 ? h.b2 : { x: s.blob2.x, y: s.blob2.y, r: s.blob2.r * 0.6 } };
        // 멈춰 있다가 속도 0에서 살며시 출발하고, 길고 부드럽게 내려앉는다 (smootherstep에 ease-out 시간 왜곡)
        const t = Math.min(1, (clock() - bornAt) / s.follow.dur);
        const u = 1 - (1 - t) * (1 - t);
        const e = u * u * u * (u * (u * 6 - 15) + 10);
        const mix = (a, b) => a + (b - a) * e;
        const f1 = follow.from.b1, f2 = follow.from.b2;
        Object.assign(blob, { x: mix(f1.x, s.blob.x), y: mix(f1.y, s.blob.y), r: mix(f1.r, s.blob.r), m: mix(f1.m, s.blob.m) });
        Object.assign(blob2, { x: mix(f2.x, s.blob2.x), y: mix(f2.y, s.blob2.y), r: mix(f2.r, s.blob2.r), a: 1 });
        // 앞 장면의 세 번째 구도 따로 놀지 않고 같은 곡선으로 두 번째 구에 스며든다
        const f3 = h.b3;
        Object.assign(blob3, { x: mix(f3.x, blob2.x), y: mix(f3.y, blob2.y), r: mix(f3.r, blob2.r), a: mix(f3.a, 0) });
      }
    }
    phase += dt * (reduced ? 0.15 : 0.8);

    // Notes: 0→6, 끝에서 원래 블롭 톤. Follow: 6에서 세 장 더 읽어 9
    const counting = !!(s.count && countSlide === now);
    let wantTone = 0;
    if (counting) {
      const u = reduced ? 1 : Math.min(1, Math.max(0, clock() - countStart) / COUNT_MS);
      const n = Math.min(s.count, Math.floor(u * (s.count + 1) - 1e-9));
      if (n > 0 && n < s.count) {
        const i = n - 1;
        const A = TONES[i % TONES.length], B = TONES[Math.min(TONES.length - 1, i + 1)];
        const f = u * (s.count + 1) - n;
        tone.r = A[0] + (B[0] - A[0]) * f;
        tone.g = A[1] + (B[1] - A[1]) * f;
        tone.b = A[2] + (B[2] - A[2]) * f;
        wantTone = 1;
      }
      const label = String((s.countFrom || 0) + n);
      if (label !== countShown) {
        countShown = label;
        const num = layer.querySelector(".count2 .num");
        if (num) num.textContent = label;
        showRead(n);
      }
    }
    listenGlow.v += (((s.listening || wantListen) ? 1 : 0) - listenGlow.v) * (1 - Math.exp(-dt * 2.4));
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
      gl.uniform4f(loc.uPulse, pulse.phase, reduced ? pulse.a * 0.3 : pulse.a, pulse.v, 0);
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

  return {
    go,
    // 재생속도 (0.25 ~ 4). 엔진 시계·대기·화면 애니메이션이 함께 바뀐다
    setSpeed(v) { tick(); speed = Math.max(0.25, Math.min(4, Number(v) || 1)); },
    // 지금 장면과, 그 장면의 화면이 들어온 뒤 흐른 시간(엔진 시계 ms). 나가는 중이면 0
    scene: () => ({ i: now, age: started && enteredAt >= stepAt ? clock() - enteredAt : 0 }),
    destroy() {
      alive = false;
      token++;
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
