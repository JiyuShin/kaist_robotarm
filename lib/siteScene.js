import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { SLIDES } from "@/data/slides";
import { READ_LEAD, READ_STEP } from "@/lib/robotDisplay";
// k번째(1부터) 메모가 화면에 나오는 순간과, 시간 a에 몇 장째인지 (엔진의 메모 읽기 박자와 같다)
const noteAt = (k) => READ_LEAD + (k - 1) * READ_STEP;
const readK = (a, max) => (a < READ_LEAD ? 0 : Math.min(max, 1 + Math.floor((a - READ_LEAD) / READ_STEP)));

// ───────── 현장 3D: 화이트보드 · 로봇팔 · 메모지 · 사람 ─────────
// 장면은 (지금 슬라이드, 그 슬라이드가 들어온 뒤 흐른 시간)만으로 정해진다. 어디로 건너뛰어도 같은 모습이 되고,
// 모든 물체는 그 목표를 부드럽게 따라가므로 넘길 때 미끄러지듯 옮겨 간다
// 단위는 m, y가 위. 보드는 z=0에서 +z(사람 쪽)를 본다

const I = Object.fromEntries(SLIDES.map((s, i) => [s.label, i]));
const BY = 1.35, BZ = 0.016;                         // 보드 중심 높이, 메모가 붙는 면
const onBoard = (u, v) => new THREE.Vector3(u * 1.38, BY + v * 0.6, BZ);
// 화면 팔: 보드 오른쪽 틀에 붙어, 이 인터페이스(얼굴 화면)를 사람들 쪽으로 내민다. 어깨 자리와 두 마디 길이
const MX = 1.68, MY = 1.62, MZ = 0.1, L1 = 0.55, L2 = 0.5;
// 보드 팔 둘: 보드 위 끝·아래 끝 레일을 따라 좌우로 움직이며 메모를 붙이고 뗀다 (y 레일 높이, sy 어깨 높이)
const RAIL = { top: { y: 2.14, sy: 2.08 }, bot: { y: 0.56, sy: 0.62 } };
const BL1 = 0.6, BL2 = 0.6, SZ = 0.12, TOUCH_Z = 0.05;          // 두 마디 길이, 어깨의 보드 앞 거리, 집게가 보드에 닿는 z
// 쉬는 자세: 받침은 레일 끝(cx)에, 팔은 레일을 따라 옆으로 길게 눕혀 접는다 (tip 집게 끝, bend 팔꿈치가 꺾이는 쪽)
const PARK = {
  top: { cx: -1.3, tip: [-0.5, 2.0, 0.16], bend: [0, -0.3, 1] },
  bot: { cx: 1.3, tip: [0.5, 0.68, 0.16], bend: [0, 0.3, 1] },
};
const OUT = [0, 0, 1];   // 보드에서 일할 때 팔꿈치는 사람 쪽(+z)으로
const HOLD_OUT = [0.0, 1.18, 0.62];                               // 아래 팔이 메모를 사람들 쪽으로 내미는 자리
const CARRY = [0.32, 0.82];                                       // 옮기기 한 번에서 메모를 집고 있는 구간 (0–1)
const PEOPLE_AT = new THREE.Vector3(0, 1.5, 2.2);

const COLORS = { y: "#FFE27A", p: "#FFB9CB", o: "#FFC9A0", g: "#CDE8A8", b: "#BCD6FF", v: "#DCC8FF", w: "#F7F4EF" };
// free: 묶기 전 자리 / grp: Direction 이후 묶음 자리 / by: 이 메모를 붙이는 사람
const NOTES = [
  { id: "L1", c: "y", free: [-0.88, 0.52], grp: [-0.86, 0.3] },
  { id: "L2", c: "b", free: [-0.8, -0.08], grp: [-0.7, 0.3] },
  { id: "L3", c: "g", free: [-0.32, 0.3], grp: [-0.86, 0] },
  { id: "L4", c: "o", free: [-0.3, -0.55], grp: [-0.7, 0] },
  { id: "M1", c: "v", free: [-0.18, 0.05], grp: [-0.86, -0.3] },          // Reading reviews
  { id: "R1", c: "y", free: [0.88, 0.05], grp: [-0.7, -0.3] },
  { id: "R2", c: "p", free: [0.84, 0.55], grp: [-0.86, -0.6] },
  { id: "R3", c: "b", free: [0.8, -0.55], grp: [-0.7, -0.6] },
  { id: "N1", c: "p", free: [-0.58, 0.55], grp: [-0.3, 0.3], by: 0 },
  { id: "N2", c: "y", free: [0.55, 0], grp: [0.34, 0.3], by: 2 },
  { id: "N3", c: "o", free: [-0.62, -0.5], grp: [-0.14, 0.3], by: 1 },
  { id: "N4", c: "g", free: [0.56, 0.52], grp: [0.5, 0.3], by: 3 },
  { id: "N5", c: "b", free: [-0.55, 0.02], grp: [-0.22, -0.02], by: 0 },
  { id: "N6", c: "v", free: [0.5, -0.52], grp: [0.34, -0.02], by: 2 },
  { id: "M2", c: "o", free: [0.16, -0.28], grp: [0.5, -0.02] },           // Checking the weather app
  { id: "M3", c: "p", free: [0.3, 0.45], grp: [-0.05, -0.62], placed: [0.42, -0.34] }, // Time spent getting lost
  { id: "G", c: "w" },                                                    // 출력해서 내미는 메모
];
const NEW = ["N1", "N2", "N3", "N4", "N5", "N6"];
const READ = ["L1", "L2", "L3", "L4", "M1", "R1", "R2", "R3"];
const W_GROUP = ["N1", "N3", "N5"], R_GROUP = ["N2", "N4", "N6", "M2"];
// Direction: 캡슐이 뜨는 순서(400 · 2200 · 4000ms)대로 메모가 묶음 자리로 옮겨 간다
const DIR_AT = {
  ...Object.fromEntries(READ.map((id, k) => [id, k * 90])),
  ...Object.fromEntries(W_GROUP.map((id, k) => [id, 400 + k * 160])),
  M3: 2200,
  ...Object.fromEntries(R_GROUP.map((id, k) => [id, 4000 + k * 160])),
};
const HEADERS = [
  { text: "Read", at: [-0.78, 0.6], show: 0 },
  { text: "Waiting can be rest", at: [-0.22, 0.6], show: 400 },
  { text: "On hold", at: [-0.05, -0.4], show: 2200 },
  { text: "Rest on the move", at: [0.42, 0.6], show: 4000 },
];
// Direction: 위·아래 팔이 메모를 한 장씩 집어 묶음 자리로 옮긴다. 옮기는 길의 가운데가 보드 위쪽이면 위 팔, 아래쪽이면 아래 팔
// 각 팔은 차례로 하나씩, 장면이 끝나기 전(DIR_END)까지 다 옮기도록 한 번의 시간을 나눈다
const DIR_END = 6900;
const DIR_MOVES = {};
const ARM_MOVES = { top: [], bot: [] };
for (const arm of ["top", "bot"]) {
  const list = NOTES.filter((n) => DIR_AT[n.id] != null && ((n.free[1] + n.grp[1]) / 2 >= 0 ? "top" : "bot") === arm)
    .sort((p, q) => DIR_AT[p.id] - DIR_AT[q.id]);
  const dur = Math.min(1100, (DIR_END - DIR_AT[list[0].id]) / list.length);
  let t = 0;
  for (const n of list) {
    const start = Math.max(DIR_AT[n.id], t);
    const m = { id: n.id, arm, start, dur, from: onBoard(...n.free), to: onBoard(...n.grp) };
    DIR_MOVES[n.id] = m;
    ARM_MOVES[arm].push(m);
    t = start + dur;
  }
}
// Notes: k번째 메모가 붙는 순간(엔진의 숫자가 오르는 박자)에 맞춰, 붙이는 사람이 보드 앞까지 걸어가
// 팔을 뻗어 붙이고 제자리로 돌아온다. 사람은 메모 왼쪽에 서서 오른팔로 붙인다
const WALK_TO = 1500, STICK = 650, WALK_BACK = 1500, SPOT_Z = 0.55, ARM_Y = 1.3;
const VISITS = NEW.map((id, k) => {
  const n = NOTES.find((o) => o.id === id), at = onBoard(...n.free);
  return { who: n.by, at: noteAt(k + 1), spot: [at.x - 0.2, SPOT_Z], aim: Math.atan2(SPOT_Z - BZ, ARM_Y - at.y) };
});
const visitOf = (who, a) => VISITS.find((v) => v.who === who && a > v.at - WALK_TO && a < v.at + STICK + WALK_BACK) ?? null;
const smooth = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

const PEOPLE = [
  { home: [-1.25, 2.1], exit: [-3.8, 2.3], c: "#7f8db5" },
  { home: [-0.6, 2.4], exit: [-3.6, 2.6], c: "#c48c8c" },
  { home: [0.05, 2.25], exit: [3.6, 2.4], c: "#8fb39a" },
  { home: [0.7, 2.5], exit: [3.8, 2.6], c: "#b9a27a" },
];
const notePos = (id, key = "free") => { const n = NOTES.find((o) => o.id === id); return onBoard(...n[key]); };

// ───────── 장면별 동작 ─────────
// 반환: head·look·beam 화면 팔(얼굴 화면 자리, 보는 곳, 읽는 빛) / top·bot 보드 팔 집게 끝이 갈 곳 / armRate 보드 팔 빠르기
//       hl 빛나는 메모 / people 사람 수 / near·step 사람 자리 / print 출력 진행
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const MOUNT = V(MX, MY, MZ);
const clamp01 = (u) => Math.max(0, Math.min(1, u));
// 보드 팔 목표: 받침 x(cx) · 집게 끝(tip) · 팔꿈치가 꺾이는 쪽(bend). 보드에서 일할 때는 받침이 집게와 같은 x로 간다
const goalAt = (p) => ({ cx: p.x, tip: p, bend: V(...OUT) });
const park = (arm) => ({ cx: PARK[arm].cx, tip: V(...PARK[arm].tip), bend: V(...PARK[arm].bend) });
const touch = (p, gap = 0) => goalAt(V(p.x, p.y, TOUCH_Z + gap));      // 보드 면에 집게를 댄다 (gap만큼 띄워서)
// ── 화면 팔: 이 인터페이스만 보여 준다. 메모를 읽지 않고, 사람들 쪽에서 숨 쉬듯 움직이며 일이 벌어지는 쪽으로 살짝 고개만 돌린다
let T = 0;   // 지금 시각(초): 살아 있는 듯한 흔들림에 쓴다
const face = (out) => Object.assign(out, {
  head: V(1.2 + 0.03 * Math.sin(T * 0.7), 1.56 + 0.025 * Math.sin(T * 1.3), 0.8 + 0.03 * Math.sin(T * 0.5)),
  look: PEOPLE_AT.clone().add(V(0.25 * Math.sin(T * 0.4), 0.06 * Math.sin(T * 0.9), 0)),
});
const glance = (out, p) => { face(out); out.look.lerp(p, 0.4); out.head.x -= 0.06; return out; };   // 보는 쪽으로 살짝
const offer = (out) => Object.assign(out, { head: V(1.12, 1.48 + 0.02 * Math.sin(T * 1.1), 0.98), look: V(0, 1.4, 2.4) });
const rest = (out) => Object.assign(out, { head: V(1.36, 1.38 + Math.sin(T * 0.9) * 0.02, 0.6), look: V(0.6, 1.0, 2.2) });

// ── 보드 팔: 각자의 카메라로 자기 쪽(위 팔은 보드 위쪽, 아래 팔은 아래쪽) 메모를 읽는다
const armOf = (p) => (p.y >= BY ? "top" : "bot");
// 메모 앞으로 다가가 본다 (far: 사람들이 보드 앞에 있을 때는 레일 가까이에서 멀리 본다)
function see(p, out, far = false) {
  const arm = armOf(p);
  const tip = far ? V(p.x, arm === "top" ? 1.98 : 0.72, 0.3) : V(p.x, p.y + (arm === "top" ? 0.3 : -0.3), 0.36);
  out[arm] = goalAt(tip);
  out.see[arm] = p.clone();
  return arm;
}
// 메모 여러 장을 a0–a1 동안 훑는다: 위·아래 팔이 자기 쪽 메모를 동시에 나눠 본다
function scan(ids, a0, a1, a, out) {
  for (const arm of ["top", "bot"]) {
    const mine = ids.filter((id) => armOf(notePos(id)) === arm);
    if (!mine.length) continue;
    const id = mine[Math.min(mine.length - 1, Math.floor(clamp01((a - a0) / (a1 - a0)) * mine.length))];
    see(notePos(id), out);
    out.hl.push(id);
  }
}

// 옮기기 한 번(p 0–1): 메모에 다가가 집고 → 살짝 띄워 옮기고 → 붙이고 물러난다
function moveTip(m, p) {
  if (p < CARRY[0]) return touch(m.from, 0.12 * (1 - smooth(p / CARRY[0])));
  if (p < 0.8) {
    const q = smooth((p - CARRY[0]) / (0.8 - CARRY[0]));
    const v = m.from.clone().lerp(m.to, q);
    v.z = TOUCH_Z + 0.1 * Math.sin(Math.PI * q);
    return goalAt(v);
  }
  return touch(m.to, 0.14 * smooth((p - 0.85) / 0.15));
}
function dirTip(arm, a) {
  const list = ARM_MOVES[arm];
  const cur = list.find((m) => a >= m.start && a < m.start + m.dur);
  if (cur) return moveTip(cur, (a - cur.start) / cur.dur);
  const next = list.find((m) => m.start > a);
  return next ? touch(next.from, 0.12) : park(arm);
}

function choreo(i, a, t) {
  T = t;
  const s = SLIDES[i] || SLIDES[0];
  const out = { head: null, look: null, top: park("top"), bot: park("bot"), see: { top: null, bot: null }, armRate: 3, hl: [], people: 4, near: -1, step: -1, print: 0 };
  switch (s.label) {
    case "Waiting":
      out.people = 0;
      rest(out);
      break;
    case "Refine":
      face(out); out.head.y += Math.sin(t * 2.2) * 0.025;
      break;
    case "Reading":
      face(out);
      scan(READ.slice(0, 4), 0, 3600, a, out);
      break;
    case "Notes": {
      // 사람들이 보드 앞에서 붙이므로, 그 메모 쪽 팔이 레일 가까이에서 멀리 본다
      const k = readK(a, NEW.length);
      face(out);
      if (k > 0) { const q = notePos(NEW[k - 1]); see(q, out, true); out.hl = [NEW[k - 1]]; glance(out, q); }
      break;
    }
    case "Pushed":
      // 위 팔 바로 아래에 사람이 들어왔다: 팔을 위로 접고 멈춰 기다린다. 화면 팔은 그 사람을 본다
      face(out);
      Object.assign(out, { look: V(0.15, 1.1, 0.6), near: 1, top: goalAt(V(0.15, 1.92, 0.22)) });
      out.see.top = V(0.15, 1.2, 0.62);
      break;
    case "Follow": {
      const k = readK(a, 3);
      const ids = ["R1", "R2", "R3"];
      face(out);
      if (k > 0) { const q = notePos(ids[k - 1]); see(q, out); out.hl = [ids[k - 1]]; glance(out, q); }
      break;
    }
    case "Missed":
      face(out);
      if (a < 3400) scan(READ.slice(0, 4), 0, 3400, a, out);                    // 왼쪽 보드를 위·아래 팔이 나눠 훑고
      else if (a < 8600) scan(["R1", "R2", "R3", "M2"], 3400, 8600, a, out);     // 오른쪽 보드도
      else {
        // 묶음에서 빠진 세 장을 위·아래 팔이 짚어 보여 준다
        out.hl = ["M1", "M2", "M3"];
        out.top = touch(notePos(a < 11000 ? "M3" : "M1"), 0.12);
        out.bot = touch(notePos("M2"), 0.12);
      }
      break;
    case "Offer":
      offer(out); out.hl = ["M1"];
      break;
    case "Group":
      // 아래 팔이 메모를 출력해 들고 → 사람들 쪽으로 내민다 → 한 사람이 다가와 받아 간다
      face(out);
      out.print = clamp01((a - 700) / 2200);
      if (a >= 700) out.bot = a < 2900 ? goalAt(V(0.25, 0.92, 0.3)) : a < 10200 ? goalAt(V(0.25, 1.2, 0.95)) : park("bot");
      if (a > 2900 && a < 10200) offer(out);
      if (a > 9400 && a < 12600) out.step = 1;
      out.armRate = 2.4;
      break;
    case "Ask": case "Answered":
      face(out); out.hl = ["M2"];
      break;
    case "Heard":
      face(out); out.head.y += Math.sin(t * 2.2) * 0.02;
      break;
    case "Direction":
      // 들은 대로 위·아래 팔이 메모를 집어 묶음 자리로 옮겨 붙인다. 화면 팔은 묶음이 생기는 쪽으로 고개를 돌린다
      glance(out, a < 2200 ? onBoard(-0.22, 0.15) : a < 4000 ? onBoard(-0.05, -0.55) : onBoard(0.42, 0.15));
      out.top = dirTip("top", a);
      out.bot = dirTip("bot", a);
      out.armRate = 10;
      break;
    case "On hold": {
      // 아래 팔이 보류함의 메모를 보고 떼어 들고, 사람들 쪽으로 내밀어 어디에 둘지 묻는다
      const p = notePos("M3", "grp");
      face(out);
      if (a < 1700) { out.bot = touch(p, 0.12 * (1 - clamp01((a - 900) / 700))); if (a < 900) out.see.bot = p; }
      else out.bot = goalAt(V(...HOLD_OUT));
      out.armRate = 4;
      break;
    }
    case "Place":
      // 아래 팔은 메모를 든 채 기다리고, 영향이 큰 묶음부터 다시 본다 (위쪽 두 묶음은 위 팔, 보류 자리는 아래 팔이 든 채로)
      face(out);
      out.bot = goalAt(V(...HOLD_OUT));
      if (a >= 5200) {
        const n = Math.floor((a - 5200) / 1300);
        if (n < 2) { const q = n === 0 ? onBoard(-0.22, 0.15) : onBoard(0.42, 0.15); see(q, out); glance(out, q); }
        else { out.see.bot = onBoard(-0.05, -0.55); glance(out, out.see.bot); }
      }
      break;
    case "Placed": {
      // 아래 팔이 '이동 중의 쉼' 옆에 메모를 붙이고 물러난다
      const p = notePos("M3", "placed");
      face(out);
      if (a < 2600) { out.hl = ["M3"]; glance(out, p); }
      out.bot = a < 1900 ? touch(p, 0.1 * (1 - clamp01((a - 1100) / 700))) : a < 2600 ? touch(p, 0.14) : park("bot");
      out.armRate = 4;
      break;
    }
    case "Done":
      if (a < 5200) face(out);
      else { out.people = 0; rest(out); }
      break;
    default:
      face(out);
  }
  return out;
}

// 메모 하나의 목표: 보이는지 / 어디에(보드 · 위 팔 top · 아래 팔 bot · 사람 손) / 처음 나타날 자리
function noteGoal(n, i, a) {
  const g = { vis: 1, mode: "board", at: null, from: null };
  const m = DIR_MOVES[n.id];
  const p = m && i === I.Direction ? (a - m.start) / m.dur : null;
  const grouped = !!m && (i > I.Direction || (p != null && p >= CARRY[1]));
  g.at = n.free ? onBoard(...(grouped ? n.grp : n.free)) : null;   // 자리가 없는 메모(G)는 아래 팔 집게에서 시작
  if (p != null && p >= CARRY[0] && p < CARRY[1]) g.mode = m.arm;     // 팔이 집어 옮기는 중
  if (n.by != null) {
    if (i < I.Notes) g.vis = 0;
    else if (i === I.Notes) g.vis = a > noteAt(NEW.indexOf(n.id) + 1) ? 1 : 0;
    g.from = { person: n.by };
  }
  if (n.id === "M3") {
    if ((i === I["On hold"] && a > 1700) || i === I.Place || (i === I.Placed && a < 1900)) g.mode = "bot";
    else if (i > I.Placed || (i === I.Placed && a >= 1900)) g.at = onBoard(...n.placed);
  }
  if (n.id === "G") {
    g.from = { arm: "bot" };
    if (i < I.Group || (i === I.Group && a < 700)) g.vis = 0;
    else if (i === I.Group && a < 10200) g.mode = "bot";
    else g.mode = "person";
  }
  return g;
}

// ───────── 그림 재료 ─────────
function canvasTex(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const FONT = (w, px) => `${w} ${px}px "Wanted Sans", system-ui, sans-serif`;

function boardTexture() {
  return canvasTex(2048, 956, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, "#f7f6f2"); bg.addColorStop(1, "#ecebe6");
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = "#3a3d4a"; g.font = FONT(500, 64); g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText("Rest in Seoul, 2030", w / 2, 84);
    g.strokeStyle = "rgba(58,61,74,.16)"; g.lineWidth = 4; g.setLineDash([18, 16]);
    g.beginPath(); g.moveTo(w / 2, 150); g.lineTo(w / 2, h - 60); g.stroke();
  });
}
function noteTexture(printed) {
  return canvasTex(128, 128, (g) => {
    g.fillStyle = "#fff"; g.fillRect(0, 0, 128, 128);
    g.fillStyle = "rgba(0,0,0,.06)"; g.fillRect(0, 0, 128, 18);           // 접착 띠
    g.strokeStyle = printed ? "rgba(40,40,60,.55)" : "rgba(60,50,70,.42)"; g.lineWidth = printed ? 5 : 6; g.lineCap = "round";
    [[34, 0.78], [56, 0.62], [78, 0.7], [100, 0.4]].forEach(([y, f]) => { g.beginPath(); g.moveTo(18, y); g.lineTo(18 + 92 * f, y + (printed ? 0 : 2)); g.stroke(); });
  });
}
const haloTexture = () => canvasTex(128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 18, 64, 64, 64);
  r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.45, "rgba(255,255,255,.55)"); r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
});
const screenTexture = () => canvasTex(256, 160, (g, w, h) => {
  g.fillStyle = "#12141c"; g.fillRect(0, 0, w, h);
  const r = g.createRadialGradient(w / 2, h * 0.62, 6, w / 2, h * 0.62, h * 0.5);
  r.addColorStop(0, "#1a2142"); r.addColorStop(0.62, "#3E63A8"); r.addColorStop(0.8, "#f7a3c6"); r.addColorStop(0.9, "#ffb392"); r.addColorStop(1, "rgba(18,20,28,0)");
  g.fillStyle = r; g.fillRect(0, 0, w, h);
});
function labelTexture(text) {
  return canvasTex(512, 72, (g, w, h) => {
    g.fillStyle = "#3a3d4a"; g.font = FONT(500, 40); g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(text, w / 2, h / 2);
    g.fillRect(w / 2 - 40, h - 6, 80, 3);
  });
}

// ───────── 장면 만들기 ─────────
// orbit: false면 시점을 고정한다 (폰 리모컨: 화면을 끌어도 페이지가 스크롤되게)
export function mountSiteScene({ canvas, getScene, getSpeed, onFrame, orbit = true }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#15171d");
  scene.fog = new THREE.Fog("#15171d", 7, 14);
  const camera = new THREE.PerspectiveCamera(38, 1.6, 0.1, 40);
  const HOME_CAM = V(3.2, 3.2, 3.5), HOME_TARGET = V(-0.1, 0.95, 0.9);
  camera.position.copy(HOME_CAM);
  const controls = new OrbitControls(camera, canvas);
  controls.enabled = orbit;
  controls.target.copy(HOME_TARGET);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.08, enablePan: false, minDistance: 2.2, maxDistance: 9, maxPolarAngle: 1.48 });
  const resetView = () => { camera.position.copy(HOME_CAM); controls.target.copy(HOME_TARGET); };
  canvas.addEventListener("dblclick", resetView);

  scene.add(new THREE.HemisphereLight("#dfe6ff", "#1a1c22", 0.9));
  const sun = new THREE.DirectionalLight("#fff1e6", 1.6);
  sun.position.set(2.2, 4.5, 3.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -2, near: 0.5, far: 12 });
  sun.shadow.bias = -0.0008;
  scene.add(sun);
  const fill = new THREE.PointLight("#f7a3c6", 0.8, 6);
  fill.position.set(-2, 1.4, 2);
  scene.add(fill);

  const own = [];   // 다 쓰고 버릴 것들
  const keep = (x) => (own.push(x), x);
  const std = (color, o = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.05, ...o }));

  // 바닥
  const floor = new THREE.Mesh(keep(new THREE.PlaneGeometry(30, 30)), std("#22252e", { roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const grid = new THREE.GridHelper(12, 24, "#2e323d", "#2a2d37");
  grid.position.y = 0.001;
  scene.add(grid);
  own.push(grid.geometry, grid.material);

  // 화이트보드 (바퀴 달린 이동식)
  const board = new THREE.Group();
  const rim = new THREE.Mesh(keep(new THREE.BoxGeometry(3.1, 1.5, 0.04)), std("#9aa0ab", { metalness: 0.5, roughness: 0.35 }));
  rim.position.set(0, BY, -0.012);
  rim.castShadow = true;
  const face_ = new THREE.Mesh(keep(new THREE.PlaneGeometry(3.0, 1.4)), keep(new THREE.MeshStandardMaterial({ map: keep(boardTexture()), roughness: 0.4 })));
  face_.position.set(0, BY, 0.0095);
  const tray = new THREE.Mesh(keep(new THREE.BoxGeometry(2.0, 0.03, 0.08)), std("#9aa0ab", { metalness: 0.5, roughness: 0.35 }));
  tray.position.set(0, BY - 0.74, 0.03);
  board.add(rim, face_, tray);
  for (const x of [-1.42, 1.42]) {
    const leg = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.02, 0.02, BY - 0.6, 12)), std("#7d838e", { metalness: 0.6, roughness: 0.3 }));
    leg.position.set(x, (BY - 0.6) / 2, -0.012);
    const foot = new THREE.Mesh(keep(new THREE.BoxGeometry(0.06, 0.04, 0.6)), std("#5d626c"));
    foot.position.set(x, 0.04, -0.012);
    leg.castShadow = foot.castShadow = true;
    board.add(leg, foot);
  }
  scene.add(board);

  // 보드 위 묶음 이름표 (Direction부터)
  const headers = HEADERS.map((h) => {
    const m = new THREE.Mesh(keep(new THREE.PlaneGeometry(0.56, 0.079)), keep(new THREE.MeshBasicMaterial({ map: keep(labelTexture(h.text)), transparent: true, opacity: 0, depthWrite: false })));
    m.position.copy(onBoard(...h.at)).setZ(0.011);
    scene.add(m);
    return { ...h, m, o: 0 };
  });

  // 화면 팔: 보드 오른쪽 틀의 받침 → 회전 → 어깨 → 팔꿈치 → 손목(이 인터페이스가 보이는 얼굴 화면)
  const robot = new THREE.Group();
  robot.position.set(MX, MY - 0.95, MZ);
  const white = std("#e9eaee", { roughness: 0.42, metalness: 0.08 });
  const dark = std("#2a2d36", { roughness: 0.5, metalness: 0.3 });
  const add = (parent, geo, mat, pos) => { const m = new THREE.Mesh(keep(geo), mat); if (pos) m.position.set(...pos); m.castShadow = true; parent.add(m); return m; };
  // 보드 틀에서 뻗어 나온 받침대와, 듣는 중에 빛나는 고리
  add(robot, new THREE.BoxGeometry(0.24, 0.07, 0.17), dark, [1.6 - MX, 0.79, 0.04 - MZ]);
  const ringMat = keep(new THREE.MeshBasicMaterial({ color: "#ff8a78", toneMapped: false }));
  add(robot, new THREE.TorusGeometry(0.128, 0.007, 8, 48), ringMat, [0, 0.815, 0]).rotation.x = Math.PI / 2;
  const yaw = new THREE.Group();
  yaw.position.y = 0.86;
  robot.add(yaw);
  add(yaw, new THREE.CylinderGeometry(0.12, 0.12, 0.1, 32), dark);
  const shoulder = new THREE.Group();
  shoulder.position.y = 0.09;
  yaw.add(shoulder);
  add(shoulder, new THREE.CylinderGeometry(0.075, 0.075, 0.16, 28), dark).rotation.z = Math.PI / 2;
  add(shoulder, new THREE.CylinderGeometry(0.05, 0.055, L1, 24), white, [0, 0, L1 / 2]).rotation.x = Math.PI / 2;
  const elbow = new THREE.Group();
  elbow.position.z = L1;
  shoulder.add(elbow);
  add(elbow, new THREE.CylinderGeometry(0.062, 0.062, 0.13, 28), dark).rotation.z = Math.PI / 2;
  add(elbow, new THREE.CylinderGeometry(0.042, 0.048, L2, 24), white, [0, 0, L2 / 2]).rotation.x = Math.PI / 2;
  const wrist = new THREE.Group();
  wrist.position.z = L2;
  elbow.add(wrist);
  const head = new THREE.Group();
  wrist.add(head);
  add(head, new RoundedBoxGeometry(0.3, 0.2, 0.09, 4, 0.035), white, [0, 0, 0.02]);
  const screenMat = keep(new THREE.MeshBasicMaterial({ map: keep(screenTexture()), toneMapped: false }));
  add(head, new THREE.PlaneGeometry(0.26, 0.16), screenMat, [0, 0, 0.0655]).castShadow = false;
  scene.add(robot);
  // 보드 팔 카메라가 보는 빛: 집게 끝에서 보는 메모까지 옅은 원뿔 (+z 쪽으로 길이 1, 매 프레임 늘리고 돌린다)
  const beamGeo = keep(new THREE.ConeGeometry(0.08, 1, 32, 1, true));
  beamGeo.translate(0, -0.5, 0);
  beamGeo.rotateX(-Math.PI / 2);

  // 보드 팔 둘: 레일 → 받침(좌우로 미끄러짐) → 어깨 → 팔꿈치 → 집게. 마디는 매 프레임 두 점 사이에 놓는다
  const Yaxis = V(0, 1, 0);
  const linkGeo = keep(new THREE.CylinderGeometry(1, 1, 1, 20));
  function makeBoardArm(key) {
    const R = RAIL[key];
    add(scene, new THREE.BoxGeometry(3.0, 0.035, 0.05), dark, [0, R.y, 0.03]);          // 레일
    const cart = add(scene, new THREE.BoxGeometry(0.16, 0.09, 0.1), white, [0, R.y, 0.07]);
    const j0 = add(scene, new THREE.SphereGeometry(0.055, 20, 14), dark);
    const j1 = add(scene, new THREE.SphereGeometry(0.048, 20, 14), dark);
    const up = add(scene, linkGeo, white), lo = add(scene, linkGeo, white);
    const hand = new THREE.Group();
    add(hand, new THREE.CylinderGeometry(0.038, 0.044, 0.07, 20), dark, [0, -0.075, 0]);   // 손목 (끝이 집게 끝 자리)
    for (const x of [-0.026, 0.026]) add(hand, new THREE.BoxGeometry(0.012, 0.05, 0.028), dark, [x, -0.025, 0]);
    scene.add(hand);
    const beamMat = keep(new THREE.MeshBasicMaterial({ color: "#ffc4d4", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.visible = false;
    scene.add(beam);
    const g = park(key);
    return { key, R, cart, j0, j1, up, lo, hand, beam, beamMat, beamO: 0, seeAt: V(0, BY, 0), cx: g.cx, tip: g.tip, bend: g.bend, tipW: g.tip.clone() };
  }
  function placeLink(m, A, B, r) {
    tmpL.copy(B).sub(A);
    const len = tmpL.length();
    m.position.copy(A).add(B).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(Yaxis, tmpL.normalize());
    m.scale.set(r, Math.max(0.001, len), r);
  }
  // 2관절 IK: 어깨(받침 위)에서 집게 끝까지, 팔꿈치는 bend 쪽으로 꺾는다
  function poseBoardArm(A) {
    A.cart.position.x = A.cx;
    const S = V(A.cx, A.R.sy, SZ);
    A.j0.position.copy(S);
    const u = A.tip.clone().sub(S), dist = u.length() || 1;
    u.divideScalar(dist);
    const d = Math.max(0.05, Math.min(BL1 + BL2 - 0.002, dist));
    const along = (BL1 * BL1 - BL2 * BL2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, BL1 * BL1 - along * along));
    const n = A.bend.clone().addScaledVector(u, -A.bend.dot(u));
    if (n.lengthSq() < 1e-6) n.set(0, 0, 1);
    n.normalize();
    const E = S.clone().addScaledVector(u, along).addScaledVector(n, h);
    const T = S.clone().addScaledVector(u, d);
    A.j1.position.copy(E);
    placeLink(A.up, S, E, 0.04);
    const dir = T.clone().sub(E).normalize();
    placeLink(A.lo, E, T.clone().addScaledVector(dir, -0.1), 0.034);
    A.hand.position.copy(T);
    A.hand.quaternion.setFromUnitVectors(Yaxis, dir);
    A.tipW.copy(T);
  }
  const tmpL = new THREE.Vector3();
  const arms = { top: makeBoardArm("top"), bot: makeBoardArm("bot") };
  poseBoardArm(arms.top);
  poseBoardArm(arms.bot);
  const HELD = V(0, 0, -0.03);   // 집게 끝에서 메모가 붙들린 자리

  // 사람
  const people = PEOPLE.map((p) => {
    const g = new THREE.Group();
    const mat = std(p.c, { roughness: 0.8, transparent: true, opacity: 0 });
    const body = new THREE.Mesh(keep(new THREE.CapsuleGeometry(0.17, 1.0, 6, 16)), mat);
    body.position.y = 0.67;
    const hd = new THREE.Mesh(keep(new THREE.SphereGeometry(0.125, 24, 16)), mat);
    hd.position.y = 1.52;
    body.castShadow = hd.castShadow = true;
    // 팔: 오른팔은 어깨에서 앞(보드 쪽)으로 들어 올릴 수 있고, 왼팔은 늘어뜨린다
    const armGeo = keep(new THREE.CapsuleGeometry(0.045, 0.45, 4, 10));
    const shoulder = new THREE.Group();
    shoulder.position.set(0.2, ARM_Y, 0);
    const arm = new THREE.Mesh(armGeo, mat);
    arm.position.y = -0.27;
    const tip = new THREE.Object3D();
    tip.position.y = -0.56;
    shoulder.add(arm, tip);
    const left = new THREE.Mesh(armGeo, mat);
    left.position.set(-0.2, ARM_Y - 0.27, 0);
    arm.castShadow = left.castShadow = true;
    g.add(body, hd, shoulder, left);
    g.position.set(p.exit[0], 0, p.exit[1]);
    scene.add(g);
    return { ...p, g, mat, shoulder, tip, o: 0, arm: 0.08, gait: 0 };
  });
  const handOf = (k) => people[k].tip.getWorldPosition(new THREE.Vector3());

  // 메모지
  const noteGeo = keep(new THREE.BoxGeometry(0.15, 0.15, 0.003));
  const haloGeo = keep(new THREE.PlaneGeometry(0.36, 0.36));
  const plainTex = keep(noteTexture(false)), printTex = keep(noteTexture(true)), haloTex = keep(haloTexture());
  const notes = NOTES.map((n, k) => {
    const side = std(COLORS[n.c], { roughness: 0.75 });
    const front = std(COLORS[n.c], { roughness: 0.75, map: n.id === "G" ? printTex : plainTex });
    const m = new THREE.Mesh(noteGeo, [side, side, side, side, front, side]);
    m.castShadow = true;
    const halo = new THREE.Mesh(haloGeo, keep(new THREE.MeshBasicMaterial({ map: haloTex, color: "#ff5f86", transparent: true, opacity: 0, depthWrite: false })));
    halo.position.z = -0.0025;
    m.add(halo);
    m.scale.setScalar(0.001);
    m.visible = false;
    scene.add(m);
    const tilt = ((k * 37) % 11 - 5) * 0.012;   // 손으로 붙인 듯 조금씩 기울게
    return { ...n, m, halo, vis: 0, hl: 0, tilt };
  });

  // 움직임 상태 (화면 팔)
  const st = { yaw: 0, head: V(1.36, 1.38, 0.6), look: V(0.6, 1.0, 2.2), t: 0 };
  const tmpQ = new THREE.Quaternion(), boardQ = new THREE.Quaternion(), tmpE = new THREE.Euler();
  const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3();
  const k = (dt, rate) => 1 - Math.exp(-dt * rate);

  function solveArm() {
    const dx = st.head.x - MX, dz = st.head.z - MZ;
    if (Math.hypot(dx, dz) > 0.06) {
      const want = Math.atan2(dx, dz);
      let d = want - st.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      st.yaw += d * Math.min(1, st._k);
    }
    yaw.rotation.y = st.yaw;
    // 팔이 놓인 평면에서 2관절 IK (팔꿈치는 위로)
    const r = dx * Math.sin(st.yaw) + dz * Math.cos(st.yaw);
    const h = st.head.y - MY;
    const d = Math.max(0.15, Math.min(L1 + L2 - 0.002, Math.hypot(r, h)));
    const a1 = Math.atan2(h, r);
    const a2 = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
    const inner = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2))));
    shoulder.rotation.x = -(a1 + a2);
    elbow.rotation.x = Math.PI - inner;
    robot.updateMatrixWorld(true);
    head.lookAt(st.look);
  }

  let visible = true, alive = true, raf = 0, last = performance.now();
  function frame() {
    if (!alive) return;
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000) * (getSpeed?.() || 1);
    last = now;
    st.t += dt;
    const { i, age } = getScene();
    const P = choreo(i, age, st.t);
    const listening = !!SLIDES[i]?.listening;

    // 화면 팔
    st.head.lerp(P.head, k(dt, 2.4));
    st.look.lerp(P.look, k(dt, 3));
    st._k = k(dt, 3.2);
    solveArm();
    const glow = listening ? 0.82 + 0.18 * Math.sin(st.t * 3.2) : 0.92 + 0.05 * Math.sin(st.t * 1.1);
    screenMat.color.setScalar(glow);
    ringMat.color.set(listening ? "#ff9ab4" : "#ff8a78").multiplyScalar(0.6 + 0.4 * glow);

    // 보드 팔: 집게 끝이 목표를 따라간다 (받침은 레일 안에서만)
    for (const A of [arms.top, arms.bot]) {
      const goal = P[A.key], r = k(dt, P.armRate);
      A.cx += (Math.max(-1.35, Math.min(1.35, goal.cx)) - A.cx) * r;
      A.tip.lerp(goal.tip, r);
      A.bend.lerp(goal.bend, r);
      poseBoardArm(A);
      // 카메라 빛: 보는 메모가 있으면 켜지고, 보는 곳을 따라간다
      const at = P.see[A.key];
      if (at) { if (A.beamO < 0.02) A.seeAt.copy(at); else A.seeAt.lerp(at, k(dt, 6)); }
      A.beamO += ((at ? 1 : 0) - A.beamO) * k(dt, 4);
      A.beam.visible = A.beamO > 0.01;
      if (A.beam.visible) {
        A.beam.position.copy(A.tipW);
        A.beam.lookAt(A.seeAt);
        A.beam.scale.set(1, 1, Math.max(0.05, A.tipW.distanceTo(A.seeAt) - 0.02));
        A.beamMat.opacity = A.beamO * (0.12 + 0.04 * Math.sin(st.t * 4));
      }
    }

    // 사람
    const holdsG = i > I.Group || (i === I.Group && age >= 10200);
    people.forEach((p, n) => {
      const here = n < P.people;
      let [x, z] = here ? p.home : p.exit;
      let rate = 1.1, arm = 0.08, atBoard = false;
      // Notes: 차례가 오면 보드 앞으로 → 팔을 뻗어 붙이고 → 제자리로
      const v = here && i === I.Notes ? visitOf(n, age) : null;
      if (v) {
        const u = smooth((age - (v.at - WALK_TO)) / (WALK_TO - 250)) * (1 - smooth((age - v.at - STICK) / WALK_BACK));
        x = p.home[0] + (v.spot[0] - p.home[0]) * u;
        z = p.home[1] + (v.spot[1] - p.home[1]) * u;
        rate = 8;
        const reach = smooth((age - (v.at - 550)) / 400) * (1 - smooth((age - v.at - STICK + 100) / 350));
        arm = 0.08 + (v.aim - 0.08) * reach;
        atBoard = u > 0.6;
      }
      if (here && P.near === n) { x = 0.15; z = 0.62; }                 // 위 팔 바로 아래
      if (here && P.step === n) { x = 0.32; z = 1.55; arm = 1.25; }      // 아래 팔이 내민 메모를 받으러
      if (n === 1 && holdsG) arm = Math.max(arm, 0.7);
      const px = p.g.position.x, pz = p.g.position.z;
      p.g.position.x += (x - px) * k(dt, rate);
      p.g.position.z += (z - pz) * k(dt, rate);
      // 걸을 때는 가는 쪽을, 서 있을 때는 화면 팔(얼굴 화면) 쪽을 본다. 걸음에 맞춰 살짝 들썩인다
      const vx = p.g.position.x - px, vz = p.g.position.z - pz;
      const sp = dt > 0 ? Math.hypot(vx, vz) / dt : 0;
      const want = atBoard ? 0 : sp > 0.25 ? Math.atan2(-vx, -vz) : Math.atan2(-(st.head.x - p.g.position.x), -(st.head.z - p.g.position.z));
      const turn = Math.atan2(Math.sin(want - p.g.rotation.y), Math.cos(want - p.g.rotation.y));
      p.g.rotation.y += turn * k(dt, 6);
      p.gait += sp * dt * 7;
      p.g.position.y = Math.abs(Math.sin(p.gait)) * 0.035 * Math.min(1, sp / 0.8);
      p.arm += (arm - p.arm) * k(dt, 7);
      p.shoulder.rotation.x = p.arm;
      p.o += ((here ? 1 : 0) - p.o) * k(dt, here ? 1.6 : 0.9);
      p.mat.opacity = p.o;
      p.g.visible = p.o > 0.01;
      p.mat.depthWrite = p.o > 0.98;
    });

    // 묶음 이름표
    headers.forEach((h) => {
      const on = i > I.Direction || (i === I.Direction && age > h.show);
      h.o += ((on ? 1 : 0) - h.o) * k(dt, 2.5);
      h.m.material.opacity = h.o;
      h.m.visible = h.o > 0.01;
    });

    // 메모
    notes.forEach((n) => {
      const g = noteGoal(n, i, age);
      let pos = g.at, q = boardQ.setFromEuler(tmpE.set(0, 0, n.tilt));
      if (g.mode === "top" || g.mode === "bot") pos = tmpV2.copy(arms[g.mode].tipW).add(HELD);   // 보드 팔 집게에 들려 있다
      if (g.mode === "person") { pos = handOf(1); q = boardQ.setFromEuler(tmpE.set(-0.5, 0.4, 0)); }
      if (!pos) pos = tmpV2.copy(arms.bot.tipW).add(HELD);   // 아직 자리가 없는 메모(출력 전)는 아래 팔 집게에
      // 처음 나타날 때는 붙이는 사람의 손 / 보드 팔 집게에서
      if (n.vis < 0.02 && g.vis > 0) {
        const from = g.from?.person != null ? handOf(g.from.person) : g.from?.arm ? arms[g.from.arm].tipW.clone().add(HELD) : pos;
        n.m.position.copy(from);
        n.m.quaternion.copy(q);
      }
      const fast = g.mode === "board" ? 3.2 : 14;
      n.m.position.lerp(pos, k(dt, fast));
      n.m.quaternion.slerp(q, k(dt, fast));
      n.vis += (g.vis - n.vis) * k(dt, 5);
      let s = n.vis;
      if (n.id === "G") s *= Math.max(0.05, P.print || (i > I.Group ? 1 : 0)) * (g.mode === "person" ? people[1].o : 1);
      n.m.scale.setScalar(Math.max(0.001, s * (1 + 0.18 * n.hl)));   // 읽는 메모는 조금 커진다
      n.m.visible = s > 0.01;
      n.hl += ((P.hl.includes(n.id) ? 1 : 0) - n.hl) * k(dt, 4);
      n.halo.material.opacity = n.hl * (0.8 + 0.2 * Math.sin(st.t * 5));
      n.halo.visible = n.hl > 0.01;
    });

    controls.update();
    if (visible) renderer.render(scene, camera);
    onFrame?.({ i, age });
    raf = requestAnimationFrame(frame);
  }
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();
  raf = requestAnimationFrame(frame);

  return {
    setVisible(v) { visible = !!v; if (visible) resize(); },
    resetView,
    destroy() {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener("dblclick", resetView);
      controls.dispose();
      own.forEach((o) => o.dispose?.());
      renderer.dispose();
    },
  };
}
