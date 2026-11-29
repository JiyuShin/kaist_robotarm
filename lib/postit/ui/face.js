// 얼굴 화면
// 상태(state)만 읽고, '지금 무엇을 보여 줄지(view)'와 '빛을 어떻게 둘지(scene)'를 정한다.
// 화면에 나오는 내용 문장은 전부 시나리오나 AI 응답에서 온다. (라벨은 ui/text.js)
//
// 정보는 한 번에 하나만: 큰 문장 하나 + 작은 줄 하나 + (필요할 때만) 선택지.
// 선택지는 전부 '눌러도 되고 안 눌러도 되는' 것. 사람은 보드에서 하던 일을 계속하면 된다.
//
// 화면 영역 (겹치지 않게)
//   위 막대 0~10%
//   문장 띠: 위쪽 (보드를 보여 주는 장면에서는 문장이 위로 올라간다)
//   보드 영역: 그 아래 (AREA) — 메모 카드 크기에 맞춰 칸을 나눠(화면에 따라 가로 3~6칸 × 세로 2~4칸),
//              메모의 실제 위치에 가까운 칸에 빛과 메모 카드가 함께 뜬다. 방향 이름은 3×3으로 대략.
//   아래 막대 (말하기 / 다음)
import { fill } from "../scenario.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ASK_SEC = 18; // brain.js 의 질문 대기 시간과 같게
// 화면 위의 보드 영역 (화면 비율)
const AREA = { x0: 0.07, x1: 0.93, y0: 0.4, y1: 0.82 };

// 가장자리 빛 (에이전트의 상태)
const EDGE = {
  idle:   { i: 0.28, warm: 0.25, speed: 0.04 },
  write:  { i: 0.42, warm: 0.1, speed: 0.06 },
  follow: { i: 0.5, warm: 0.15, speed: 0.08 },
  offer:  { i: 0.75, warm: 0.95, speed: 0.1 },
  ask:    { i: 0.8, warm: 0.5, speed: 0.12 },
  place:  { i: 0.8, warm: 0.65, speed: 0.1 },
  synth:  { i: 0.5, warm: 0.35, speed: 0.06 },
  pause:  { i: 0.22, warm: 1, speed: 0.02 },
  end:    { i: 0.9, warm: 0.75, speed: 0.05 },
};

export function createFace({ root, scenario, ui, light, onAction }) {
  const S = scenario;
  const copy = S.copy.robot;
  const W = S.board.widthMm, H = S.board.heightMm;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  // 보드 좌표(mm) → 화면 위 보드 영역(0~1)
  const ax = (x) => AREA.x0 + (AREA.x1 - AREA.x0) * clamp(x / W, 0, 1);
  const ay = (y) => AREA.y0 + (AREA.y1 - AREA.y0) * clamp(y / H, 0, 1);
  // 보드 전체를 쓰는 장면용 (질문·방향·묶음 빛줄기)
  const bx = (x) => 0.1 + 0.8 * (x / W);
  const by = (y) => 0.16 + 0.68 * (y / H);
  const side = (x) => (x < W / 3 ? ui.sides.left : x > (2 * W) / 3 ? ui.sides.right : ui.sides.middle);
  // 칸 나누기: 메모 카드 하나가 한 칸에 꼭 맞게 (화면 크기가 바뀌면 다시 계산)
  let grid = { cols: 4, rows: 3 };
  function measure() {
    const fw = root.clientWidth || window.innerWidth, fh = window.innerHeight;
    const cardW = clamp(fw * 0.2, 220, 330);
    const cardH = cardW * 0.44;
    const areaW = (AREA.x1 - AREA.x0) * fw, areaH = (AREA.y1 - AREA.y0) * fh;
    grid = { cols: clamp(Math.floor(areaW / (cardW + 26)), 3, 6), rows: clamp(Math.floor(areaH / (cardH + 24)), 2, 4) };
    document.body.style.setProperty("--cardW", `${Math.round(cardW)}px`);
  }
  measure();
  window.addEventListener("resize", measure);
  new ResizeObserver(measure).observe(root);
  const cellAt = (c, r) => ({
    c, r,
    x: AREA.x0 + ((c + 0.5) * (AREA.x1 - AREA.x0)) / grid.cols,
    y: AREA.y0 + ((r + 0.5) * (AREA.y1 - AREA.y0)) / grid.rows,
  });
  // 메모가 있는 칸 (실제 위치에 가까운 칸) + 대략적인 방향 이름 (3×3)
  const cell = (x, y) => {
    const c = clamp(Math.floor((grid.cols * x) / W), 0, grid.cols - 1), r = clamp(Math.floor((grid.rows * y) / H), 0, grid.rows - 1);
    const name = ui.cells[clamp(Math.floor((3 * y) / H), 0, 2)][clamp(Math.floor((3 * x) / W), 0, 2)];
    return { ...cellAt(c, r), name };
  };

  const $ = (s) => document.querySelector(s);
  const els = {
    main: root.querySelector("[data-main]"),
    float: root.querySelector("[data-float]"),
    row: root.querySelector("[data-row]"),
    heard: $("[data-heard]"),
    sim: $("[data-sim]"),
  };
  let lastKey = null;
  let swapTimer = null;

  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    btn.classList.add("tapped");
    onAction(btn.dataset.action, JSON.parse(btn.dataset.payload || "{}"));
  });

  // ── 지금 보여 줄 것 정하기 ──
  function viewFor(st, t) {
    const notes = Object.values(st.notes);
    const onBoard = notes.filter((n) => n.onBoard);
    const read = onBoard.filter((n) => n.lastSeenAt != null).length;
    const clusters = Object.values(st.clusters).filter((c) => c.noteIds.length);
    const stageLabel = S.copy.stages[st.stage] ?? "";
    const arms = Object.values(st.arms);
    const below = arms.find((a) => a.personBelow);
    const pushed = arms.find((a) => a.pushedAt != null && t - a.pushedAt < 3.5);
    const utter = st.utter && t - st.utter.at < st.utter.ttl ? st.utter : null;
    const f = st.focus;

    // 1) 팔 아래에 사람 / 밀림 — 어느 단계에서든 가장 먼저 (피그마 S)
    if (below || pushed) {
      const a = below ?? pushed;
      return {
        key: `pause-${a.id}-${below ? "below" : "pushed"}`, layout: "left", tone: "pause",
        eyebrow: ui[a.id] ?? a.id, dot: "amber",
        headline: below ? copy.waitingBelow : copy.pushed,
        sub: below ? ui.pauseHint : "",
        scene: { horizon: { i: 0.9, y: 0.86, warm: 1 }, dim: 0.15 },
      };
    }

    // 2) 세션 끝 — 따뜻한 빛이 높이 떠오른다 (피그마 10)
    if (st.ended) {
      const came = (st.broughtBack ?? []).map((id) => fill(copy.cameBack, { note: st.notes[id]?.text ?? "" }));
      return {
        key: "end", layout: "left", tone: "end",
        eyebrow: S.meta.topic,
        headline: copy.home,
        sub: came[0] ?? "",
        chips: clusters.map((c) => ({ label: c.label, meta: String(c.noteIds.length) })),
        scene: { horizon: { i: 1, y: 0.66, warm: 0.85 } },
      };
    }

    // 3) 놓친 메모 다시 가져오기 — 화면이 어두워지고, 그 메모가 있는 칸에만 빛 + 메모 카드 (피그마 6)
    if (f?.mode === "offer") {
      const note = st.notes[f.noteId];
      const arm = st.arms[f.arm] ?? arms[0];
      const printing = arm.state === "printing";
      const holding = arm.state === "holding";
      const progress = printing ? (t - arm.since) / S.robot.printSec : holding ? 1 - (t - arm.since) / S.robot.holdSecDefault : null;
      const c0 = cell(note.x, note.y);
      // 아래 칸이면 버튼이 아래 막대와 겹치지 않게 카드와 빛을 같이 조금 위로
      const k = c0.r === grid.rows - 1 ? { ...c0, y: c0.y - 0.07 } : c0;
      return {
        key: `offer-${f.noteId}`, layout: "top", tone: "offer",
        eyebrow: stageLabel, dot: "warm",
        headline: f.line,
        meter: progress != null ? { p: clamp(progress, 0, 1), label: printing ? ui.printing : ui.holding } : null,
        sub: progress == null ? fill(copy.offering, { note: note.text }) : "",
        floats: [{
          id: `offer-${f.noteId}`, cell: k, color: note.color, text: note.text,
          label: `${f.method === "highlight" ? ui.lit : ui.reprinted} · ${k.name}`,
          chips: holding ? [
            { label: ui.take, action: "decision", payload: { noteId: f.noteId, choice: "placed" }, primary: true },
            { label: ui.later, action: "decision", payload: { noteId: f.noteId, choice: "hold" } },
          ] : [],
        }],
        scene: { spot: { i: holding ? 0.95 : printing ? 0.5 : 0.75, x: k.x, y: k.y, r: holding ? 0.15 : 0.11 }, dim: 0.4, orbs: orbsFor(onBoard, null, t, 0.2) },
      };
    }

    // 3-1) 보류함 메모 — 떼어 와서(카드가 보류함 칸에서 떠오름) → 가운데로 들고 와 묻고 → 고른 곳으로 날아가 붙는다
    if (f?.mode === "place") {
      const note = st.notes[f.noteId];
      const arm = st.arms[f.arm] ?? arms[0];
      const id = `place-${f.noteId}`;
      const h = S.board.holdArea;
      const holdCell = cell(h.x + h.w / 2, h.y + h.h / 2);
      // 고른 곳으로 가는 중
      if (f.target) {
        const c = f.target.clusterId ? st.clusters[f.target.clusterId] : null;
        const k = c ? cell(c.x ?? note.x, c.y ?? note.y) : holdCell;
        return {
          key: `place-go-${f.noteId}`, layout: "top", tone: "place",
          eyebrow: stageLabel, dot: "warm",
          headline: c ? fill(copy.placingTo, { note: note.text, a: c.label }) : copy.backOnHold,
          floats: [{ id, cell: k, color: note.color, text: note.text, label: c ? `${ui.movingTo} · ${c.label}` : `${ui.onHold} · ${holdCell.name}` }],
          scene: { spot: { i: 0.8, x: k.x, y: k.y, r: 0.12 }, dim: 0.3, pillars: c ? pillarsFor(clusters, 0.35) : [] },
        };
      }
      // 들고 와서 묻는 중 — 메모는 사람들 앞(가운데 위), 질문은 그 아래
      if (arm.state === "holding" && note.carried) {
        const front = { c: -1, r: -1, x: 0.5, y: 0.27 };
        return {
          key: `place-ask-${f.noteId}`, layout: "center", tone: "place",
          headline: f.question,
          meter: { p: clamp(1 - (t - arm.since) / (f.waitSec ?? 20), 0, 1), label: ui.askWait },
          chips: [
            ...f.options.filter((k) => st.clusters[k]).map((k) => ({ label: st.clusters[k].label, action: "answer", payload: { noteId: f.noteId, clusterId: k, text: st.clusters[k].label } })),
            { label: ui.keepOnHold, action: "answer", payload: { noteId: f.noteId, clusterId: "__hold", text: ui.keepOnHold } },
            { label: ui.placeMyself, action: "decision", payload: { noteId: f.noteId, choice: "placed" }, ghost: true },
          ],
          floats: [{ id, cell: front, color: note.color, text: note.text, label: ui.onHold }],
          scene: { spot: { i: 0.9, x: 0.5, y: 0.27, r: 0.16 }, sides: { i: 0.45, open: 0.8 }, dim: 0.2 },
        };
      }
      // 보류함으로 가서 떼어 오는 중
      const k = note.carried ? cell(arm.x, arm.y) : cell(note.x, note.y);
      return {
        key: `place-fetch-${f.noteId}`, layout: "top", tone: "place",
        eyebrow: stageLabel, dot: "warm",
        headline: f.line,
        sub: fill(copy.retrieving, { note: note.text }),
        floats: [{ id, cell: k, color: note.color, text: note.text, label: `${ui.onHold} · ${k.name}` }],
        scene: { spot: { i: 0.75, x: k.x, y: k.y, r: 0.11 }, dim: 0.4, orbs: orbsFor(onBoard, null, t, 0.2) },
      };
    }

    // 4) 애매한 메모 하나 묻기 — 빛이 양옆으로 열리고 질문 하나를 크게 (피그마 7)
    if (f?.mode === "ask") {
      const others = Object.keys(st.clusters).filter((k) => !f.options.includes(k));
      return {
        key: `ask-${f.noteId}`, layout: "center", tone: "ask",
        eyebrow: stageLabel, dot: "cool",
        headline: f.question,
        meter: { p: clamp(1 - (t - f.at) / ASK_SEC, 0, 1), label: ui.askWait },
        chips: [
          ...f.options.map((k) => ({ label: st.clusters[k]?.label ?? k, action: "answer", payload: { noteId: f.noteId, clusterId: k, text: st.clusters[k]?.label } })),
          // 화면 대신 보드에서 직접 옮기는 것도 된다 (모의: 사람이 로봇 제안과 다른 곳에 붙임)
          { label: ui.moveOnBoard, action: "moveNote", payload: { noteId: f.noteId, toClusterId: others[0] ?? f.options[1] }, ghost: true },
        ],
        scene: { sides: { i: 1, open: 0.62 + 0.08 * Math.sin(t * 0.3) } },
      };
    }

    // 5) 사람이 준 방향대로 다시 보기
    if (f?.mode === "direction") {
      const upper = st.arms.upper ?? arms[0];
      return {
        key: `direction-${f.at}`, layout: "left", tone: "synth",
        eyebrow: stageLabel, dot: "cool",
        headline: f.line,
        chips: f.order.map((k, i) => ({ label: st.clusters[k]?.label ?? k, index: i + 1 })),
        scene: { pillars: pillarsFor(clusters, 0.6, f.order), spot: { i: 0.5, x: clamp(bx(upper.x), 0.6, 0.9), y: by(upper.y), r: 0.06 } },
      };
    }

    // 6) 아직 보드가 비어 있음 → 기다림 (피그마 0)
    if (!onBoard.length || st.stage === S.stages[0]?.id) {
      return {
        key: "idle", layout: "center", tone: "idle",
        headline: copy.idle,
        sub: S.meta.topic,
        voice: utter?.text,
        scene: { horizon: { i: 0.85, y: 0.86, warm: 0.35 } },
      };
    }

    // 방금 읽은 메모: 그 칸에 빛이 반짝이고 바로 아래에 메모 카드
    const fresh = st.lastSeen && t - st.lastSeen.t < 6 ? st.lastSeen : null;
    const just = fresh ? st.notes[fresh.noteId] : null;
    const justCell = just ? cell(just.x, just.y) : null;
    const justFloat = just ? { id: `seen-${fresh.t}`, cell: justCell, color: just.color, text: just.text, label: `${ui.justRead} · ${justCell.name}` } : null;
    // 카드 바로 뒤에서 빛이 비친다 (빛과 카드가 한 몸처럼)
    const justGlow = just ? [{ id: `flash-${just.id}`, x: justCell.x, y: justCell.y, i: 1.5 * Math.max(0, 1 - (t - fresh.t) / 6), hue: just.color === "blue" ? "#B9C8F2" : "#FFD2BC", flash: 1.6 }] : [];

    // 7) 묶기가 시작됨 — 묶음마다 세로 빛줄기, 그 아래 이름 (피그마 8)
    if (clusters.length) {
      const ps = pillarsFor(clusters, 0.85);
      return {
        key: "synth", layout: "top", tone: "synth",
        eyebrow: stageLabel, dot: "cool",
        headline: S.meta.topic,
        voice: utter?.text,
        row: ps.map((p) => ({ label: st.clusters[p.id].label, meta: String(st.clusters[p.id].noteIds.length), x: p.x })),
        scene: { pillars: ps, orbs: orbsFor(onBoard.filter((n) => !n.clusterId), null, t, 0.4) },
      };
    }

    // 8) 쓰고 붙이기 — 메모가 붙을 때마다 빛이 하나씩 켜진다 (피그마 4)
    const reading = [...arms].sort((a, b) => b.since - a.since).find((a) => a.state === "reading" || a.state === "moving") ?? arms[0];
    const people = [...st.attention].reverse().find((a) => t - a.t < 25);

    if (st.stage === "write" || !people) {
      return {
        key: "write", layout: "top", tone: "write",
        eyebrow: stageLabel, dot: "cool",
        headline: S.meta.topic,
        count: read, countLabel: ui.notesRead,
        voice: utter?.text,
        floats: justFloat ? [justFloat] : [],
        scene: { orbs: [...orbsFor(onBoard, null, t, 1), ...justGlow], horizon: { i: 0.2, y: 0.97, warm: 0.2 } },
      };
    }

    // 9) 읽고 따라보기 — 로봇이 읽는 곳(흰빛)과 사람들이 보는 곳(분홍빛)이 각자 자기 칸에 (피그마 5-2)
    const pc = cell(people.x, people.y);
    const peopleFloat = { id: "people", kind: "people", cell: pc, text: fill(ui.peopleHere, { n: people.people }), label: `${ui.peopleTitle} · ${pc.name}` };
    return {
      key: "follow", layout: "top", tone: "follow",
      eyebrow: stageLabel, dot: "cool",
      headline: fill(copy.reading, { side: side(reading.x) }),
      sub: fill(ui.readOf, { read, total: onBoard.length }),
      voice: utter?.text,
      floats: [peopleFloat, ...(justFloat ? [justFloat] : [])],
      scene: {
        band: { i: 0.9, pos: 0.15 + 0.7 * (reading.x / W), tilt: 0.25 },
        orbs: [{ id: "people", x: pc.x, y: pc.y, i: 0.6 + Math.min(0.4, people.people / 10), hue: "#E7A6BF", flash: 0.4 }, ...justGlow],
      },
    };
  }

  function orbsFor(onBoard, lastSeen, t, strength) {
    return onBoard.map((n) => ({
      id: n.id, x: ax(n.x), y: ay(n.y),
      i: strength * (n.lastSeenAt == null ? 0.4 : 0.75),
      hue: n.color === "blue" ? "#93A4D8" : "#F1AC93",
      flash: 0,
    }));
  }
  // 묶음마다 세로 빛줄기: 보드 위 위치 순서대로, 겹치지 않게 벌린다
  function pillarsFor(clusters, i, order) {
    const ps = clusters.map((c) => ({ id: c.id, x: bx(c.x ?? W / 2), i: order && order[0] !== c.id ? i * 0.5 : i })).sort((a, b) => a.x - b.x);
    for (let n = 1; n < ps.length; n++) if (ps[n].x - ps[n - 1].x < 0.22) ps[n].x = ps[n - 1].x + 0.22;
    const over = ps.length ? ps[ps.length - 1].x - 0.84 : 0;
    if (over > 0) ps.forEach((p) => (p.x -= over));
    return ps;
  }

  // ── 그리기 ──
  function render(st, t, stepper) {
    const v = viewFor(st, t);
    // 에이전트의 상태: 듣는 중이면 테두리가 밝게 두근거리고, 생각 중이면 빠르게 흐른다
    const thinking = st.focus?.mode === "thinking" || Object.values(st.pending).some((p) => p.kind === "request");
    const edge = { ...(EDGE[v.tone] ?? EDGE.idle) };
    if (thinking) { edge.i = Math.max(edge.i, 0.7); edge.speed = 0.35; }
    if (st.listening) { edge.i = 1; edge.pulse = 1; edge.speed = 0.2; }
    light.setScene({ ...(v.scene ?? {}), edge });
    document.body.dataset.tone = v.tone;
    document.body.classList.toggle("listening", !!st.listening);
    document.body.classList.toggle("thinking", thinking);

    if (v.key !== lastKey) {
      // 장면이 바뀜 → 살짝 사라졌다가 새 내용으로
      lastKey = v.key;
      clearTimeout(swapTimer);
      els.main.classList.add("out");
      els.row.classList.add("out");
      swapTimer = setTimeout(() => {
        els.main.dataset.layout = v.layout;
        els.main.innerHTML = mainHTML(v);
        headlineText = v.headline;
        chipsKey = JSON.stringify(v.chips ?? []);
        els.row.innerHTML = rowHTML(v);
        rowKey = JSON.stringify(v.row ?? []);
        els.main.classList.remove("out");
        els.row.classList.remove("out");
        updateLive(v);
      }, 450);
    } else {
      updateLive(v);
    }

    renderFloats(v.floats ?? []);
    renderHeard(st, t);
    renderSim(stepper);
  }

  // 문장은 단어 하나씩 떠오른다 (에이전트가 말하는 느낌)
  const words = (text) => String(text ?? "").split(/\s+/).filter(Boolean)
    .map((w, i) => `<span class="w" style="--i:${i}">${esc(w)}</span>`).join(" ");

  function mainHTML(v) {
    return `
      ${v.eyebrow ? `<div class="eyebrow">${v.dot ? `<span class="dot ${v.dot}"></span>` : ""}<span data-eyebrow>${esc(v.eyebrow)}</span></div>` : ""}
      <h1 class="headline" data-headline>${words(v.headline)}</h1>
      ${v.count != null ? `<div class="count"><span class="num" data-count>${v.count}</span><span class="unit">${esc(v.countLabel)}</span></div>` : ""}
      <p class="sub" data-sub>${esc(v.sub ?? "")}</p>
      <div class="meter" data-meter><div class="meter-fill"><i></i></div><span data-meter-label></span></div>
      <p class="voice" data-voice></p>
      <div class="chips" data-chips>${(v.chips ?? []).map(chipHTML).join("")}</div>`;
  }
  function chipHTML(c, n = 0) {
    const tag = c.action ? "button" : "span";
    const attrs = c.action ? ` data-action="${c.action}" data-payload='${esc(JSON.stringify(c.payload))}'` : "";
    const cls = ["pill", c.primary && "primary", c.ghost && "ghost", c.action && "tap"].filter(Boolean).join(" ");
    return `<${tag} class="${cls}" style="--n:${n}"${attrs}>${c.index ? `<b class="idx">${c.index}</b>` : ""}<span class="label">${esc(c.label)}</span>${c.meta ? `<em>${esc(c.meta)}</em>` : ""}</${tag}>`;
  }
  function rowHTML(v) {
    if (!v.row) return "";
    return v.row.map((r) => `<span class="pillar-label" style="left:${(r.x * 100).toFixed(1)}%"><span>${esc(r.label)}</span><em>${esc(r.meta)}</em></span>`).join("");
  }

  let chipsKey = "", rowKey = "", headlineText = "";
  function updateLive(v) {
    const set = (sel, val) => { const el = els.main.querySelector(sel); if (el && el.textContent !== String(val ?? "")) el.textContent = val ?? ""; };
    set("[data-eyebrow]", v.eyebrow);
    // 같은 장면 안에서 문장이 바뀌면 (예: 읽는 쪽이 왼쪽 → 오른쪽) 단어를 다시 띄운다
    if (v.headline !== headlineText) {
      headlineText = v.headline;
      const h = els.main.querySelector("[data-headline]");
      if (h) h.innerHTML = words(v.headline);
    }
    set("[data-count]", v.count);
    set("[data-sub]", v.sub);
    const rk = JSON.stringify(v.row ?? []);
    if (rk !== rowKey) { rowKey = rk; els.row.innerHTML = rowHTML(v); }
    const chips = els.main.querySelector("[data-chips]");
    const key = JSON.stringify(v.chips ?? []);
    if (chips && key !== chipsKey) { chipsKey = key; chips.innerHTML = (v.chips ?? []).map(chipHTML).join(""); }
    // 기다리는 시간: 빛이 차오르는 / 줄어드는 알약
    const meter = els.main.querySelector("[data-meter]");
    if (meter) {
      meter.classList.toggle("on", !!v.meter);
      if (v.meter) {
        meter.style.setProperty("--p", v.meter.p.toFixed(3));
        set("[data-meter-label]", v.meter.label);
      }
    }
    const voice = els.main.querySelector("[data-voice]");
    if (voice) {
      const text = v.voice && v.voice !== v.headline ? v.voice : "";
      if (voice.textContent !== text) { voice.textContent = text; voice.classList.toggle("on", !!text); }
    }
  }

  // 칸 위에 뜨는 카드들 (방금 읽은 메모 / 사람들이 보는 곳 / 다시 가져온 메모)
  // 빛과 같은 칸, 빛 바로 아래에. 같은 칸에 둘이면 하나를 조금 아래로.
  const live = new Map(); // id → { el, chipsKey }
  function renderFloats(list) {
    const taken = new Set();
    const seen = new Set();
    for (const f of list) {
      seen.add(f.id);
      let item = live.get(f.id);
      if (!item) {
        const el = document.createElement("div");
        el.className = "fl";
        el.innerHTML = `
          <div class="note-card${f.kind === "people" ? " people" : ""}" data-color="${esc(f.color ?? "yellow")}">
            <div class="nc-head">${f.kind === "people" ? `<span class="pulse"></span>` : `<span class="swatch"></span>`}<em></em></div>
            <div class="nc-text">${esc(f.text)}</div>
          </div>
          <div class="fl-chips"></div>`;
        els.float.appendChild(el);
        item = { el, chipsKey: "" };
        live.set(f.id, item);
        requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("on")));
      }
      // 같은 칸에 이미 카드가 있으면 옆 칸으로
      let k = f.cell;
      if (taken.has(`${k.c}-${k.r}`)) {
        const alt = [k.c + 1, k.c - 1].find((c) => c >= 0 && c < grid.cols && !taken.has(`${c}-${k.r}`));
        if (alt != null) k = { ...k, ...cellAt(alt, k.r), y: k.y };
      }
      taken.add(`${k.c}-${k.r}`);
      item.el.style.left = `${(k.x * 100).toFixed(2)}%`;
      item.el.style.top = `${(k.y * 100).toFixed(2)}%`;
      const label = item.el.querySelector("em");
      if (label.textContent !== f.label) label.textContent = f.label;
      const text = item.el.querySelector(".nc-text");
      if (text.textContent !== f.text) text.textContent = f.text;
      const ck = JSON.stringify(f.chips ?? []);
      if (ck !== item.chipsKey) { item.chipsKey = ck; item.el.querySelector(".fl-chips").innerHTML = (f.chips ?? []).map(chipHTML).join(""); }
    }
    for (const [id, item] of live) {
      if (seen.has(id)) continue;
      live.delete(id);
      item.el.classList.remove("on");
      item.el.classList.add("gone");
      setTimeout(() => item.el.remove(), 900);
    }
  }

  // 말하기 버튼 위: 로봇이 들은 말
  function renderHeard(st, t) {
    const s = st.lastSay;
    const show = s && t - s.t < 5 && t >= s.t;
    const html = show ? `<em>${esc(ui.heard)}</em>“${esc(s.text)}”` : "";
    if (els.heard.innerHTML !== html) els.heard.innerHTML = html;
    els.heard.classList.toggle("on", !!show);
  }

  // 모의 진행 버튼 (메인 링크에서만): 다음에 방문객이 할 일
  let simKey = "";
  function renderSim(stepper) {
    const el = els.sim;
    if (!stepper || stepper.hidePill) { el.hidden = true; return; }
    el.hidden = false;
    const step = stepper.steps[stepper.index];
    const k = `${stepper.index}|${step?.action}`;
    if (k !== simKey) {
      simKey = k;
      const dots = stepper.steps.map((_, i) => `<i class="${i < stepper.index ? "done" : i === stepper.index ? "on" : ""}"></i>`).join("");
      el.innerHTML = `<button class="sim-btn" data-action="next"><span class="sim-text"><small>${esc(ui.simulate)}<span class="sim-dots">${dots}</span></small><span>${esc(step?.action ?? "")}</span></span><span class="sim-go" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12h13M13 6l6 6-6 6"/></svg></span></button>`;
    }
    el.classList.toggle("ready", stepper.waiting === "next");
    el.classList.toggle("quiet", stepper.waiting === "human");
  }

  return { render };
}
