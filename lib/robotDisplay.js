import { SLIDES } from "@/data/slides";
import { FRAG, VERT } from "@/lib/robotShader";

// ───────── 페이지 전환: 모든 것이 이어지며 바뀐다 (바로 생기거나 사라지는 것 없음) ─────────
// 1) 나가기: 캡슐은 끝에서부터 하나씩 점으로 줄어 사라지고, 글자는 흐려지며 사라진다
// 2) 이어지는 요소(data-k가 같은 것)는 사라지지 않고 새 자리·크기로 흘러간다
// 3) 들어오기: 글자는 흐림 → 또렷, 캡슐은 점 → 캡슐(빛나는 테두리) → 안정, 메모는 점 → 캡슐 → 사각형 → 포스트잇
const EASE = "cubic-bezier(.3,.7,.2,1)";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function mountRobotDisplay({ canvas, layer, status, hint, listen, onStep }) {
  let now = 0;
  let token = 0, started = false, busy = false, enteredAt = 0, wakeAt = 0;
  let alive = true, raf = 0;

  async function go(i) {
    const target = Math.max(0, Math.min(SLIDES.length - 1, i));
    if (started && target === now) return;
    const tok = ++token;
    const s = SLIDES[target];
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
    onStep(now);
    status.textContent = s.status;
    listen.classList.toggle("on", !!s.listening);
    hint.textContent = s.hint ?? hint.textContent;
    hint.style.opacity = s.hint ? 1 : 0;
    listen.style.opacity = s.hint ? 0 : 1;
    if (started && !busy) { busy = true; await exitLayer(keep); busy = false; }
    if (tok !== token) return;
    started = true;
    layer.innerHTML = s.html;
    enteredAt = performance.now();
    enterLayer(shared, s, tok);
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
    if (p.classList.contains("hold")) lbl.style.translate = "-3px 0";
    else if (p.closest(".float-pills")) lbl.style.translate = "-5px 0";
    return lbl;
  }

  async function shrinkPill(p, delay) {
    if (p.closest(".field")) return hidePill(p, delay);
    await wait(delay);
    wrapLabel(p).style.opacity = 0;
    const w = p.offsetWidth, h = p.offsetHeight;
    p.style.padding = "0";
    await p.animate([{ width: w + "px" }, { width: h + "px" }], { duration: 420, easing: EASE, fill: "forwards" }).finished.catch(() => {});
    await p.animate([{ scale: 1, opacity: 1 }, { scale: 0, opacity: 0 }], { duration: 320, easing: "cubic-bezier(.5,0,.8,.4)", fill: "forwards" }).finished.catch(() => {});
  }
  // 떠 있는 캡슐(CSS로 그리는 것): 폭은 그대로 두고 보이는 영역만 왼쪽 점 → 오른쪽 끝까지 열어서, 글자도 함께 드러난다
  const OPEN = "inset(0px 0px 0px 0px round 99px)";
  async function revealPill(p, full, delay) {
    wrapLabel(p);
    const h = p.offsetHeight;
    p.style.opacity = 0;
    await wait(delay);
    p.style.opacity = "";
    p._born = performance.now();
    p.classList.add("born");
    setTimeout(() => p.classList.remove("born"), 1400);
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

  async function growPill(p, full, delay) {
    if (p.closest(".field")) return revealPill(p, full, delay);
    const lbl = wrapLabel(p), h = p.offsetHeight;
    p.style.width = h + "px"; p.style.padding = "0"; p.style.opacity = 0; lbl.style.opacity = 0;
    await wait(delay);
    p.style.opacity = "";
    p._born = performance.now();
    p.classList.add("born");
    setTimeout(() => p.classList.remove("born"), 1400);
    p.animate([{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], { duration: 420, easing: EASE, fill: "backwards" });
    await wait(300);
    p.style.width = full + "px"; p.style.padding = "";
    p.animate([{ width: h + "px" }, { width: full + "px" }], { duration: 650, easing: EASE });
    setTimeout(() => {
      const cs = getComputedStyle(p);
      const pad = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
      const need = Math.ceil(lbl.scrollWidth + pad);
      if (need > p.getBoundingClientRect().width + 1) p.style.width = need + "px";
      lbl.style.opacity = 1;   // 캡슐이 글자보다 넓어진 뒤에 가운데로 켠다
    }, 720);
    setTimeout(() => p.classList.add("shown"), 720);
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
    texts.forEach((el, i) => jobs.push(fadeOut(el, pills.length * 120 + i * 60)));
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
    const texts = [...layer.querySelectorAll(":scope > :not(.row):not(.pills):not(.memo):not(.cta):not(.field):not(.float):not(.ncap), .row > :not(.pill), .ncap > em")].filter((el) => !flowed.has(el));
    const lateBy = (el) => (el.closest(".later") && s.splitAt ? s.splitAt + 600 : 0);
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
    for (const n of ["uRes", "uTime", "uPhase", "uRing", "uPulse", "uBlob", "uBlob2", "uBlob3", "uSoft", "uHor", "uCap", "uCapMix", "uP", "uPS", "uL", "uK"]) loc[n] = gl.getUniformLocation(prog, n);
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
  const slots = Array.from({ length: 6 }, () => ({ id: null, x: 0.5, y: 0.5, sx: 0.1, sy: 0.1, k: 0, i: 0, cap: 0 }));
  const ring = { w: 0.12, s: 0, bright: 0, line: 0, soft: 0.7, _skip: 0 };
  const blob = { x: 0.5, y: 0.8, r: 1.9, m: 0 };
  const blob2 = { x: 0.5, y: 0.8, r: 1.9, a: 0 };
  const blob3 = { x: 0.5, y: 0.8, r: 1.9, a: 0 };
  const hor = { v: 1, wake: 0 };
  const cap = { x: 0, y: 0, w: 0, h: 0, m: 0 };
  const textRange = document.createRange();

  const pulse = { phase: 0, a: 0, v: 0 };
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let phase = 0, last = performance.now();

  function frame(t) {
    if (!alive) return;
    checkSize();
    const dt = Math.min(0.1, (t - last) / 1000);
    last = t;
    const s = SLIDES[now];
    const ease = 1 - Math.exp(-dt * 2.2);
    const breath = 0.5 + 0.5 * Math.sin(t / 1400);

    for (const target of s.L) {
      const b = target.breath ? breath : 0;
      const tg = { ...target, sx: target.sx + 0.012 * b, sy: target.sy + 0.012 * b, i: target.i + 0.08 * b, cap: target.cap ?? 0 };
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
      let slot = slots.find((o) => o.id === tg.id) ?? slots.find((o) => o.i < 0.02) ?? slots[5];
      if (slot.id !== tg.id) Object.assign(slot, { id: tg.id, x: tg.x, y: tg.y, sx: tg.sx * 0.6, sy: tg.sy * 0.6, cap: tg.cap });
      slot.k = tg.k;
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
        const kind = el.classList.contains("light") ? 5 : stroke ? (el.classList.contains("alt") ? 4 : 3) : el.classList.contains("rev") ? 2 : 0;
        Pv.set([(r.left - view.left + r.width / 2) * k, (r.top - view.top + r.height / 2) * ky, (r.width / 2) * k, (r.height / 2) * ky], i * 4);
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
    raf = requestAnimationFrame(frame);
  }

  go(location.hash === "#insight" ? SLIDES.length - 1 : 0);
  raf = requestAnimationFrame(frame);

  return {
    go,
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
