import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { SLIDES } from "@/data/slides";
import { COUNT_MS } from "@/lib/robotDisplay";

// ───────── 현장 3D: 화이트보드 · 로봇팔 · 메모지 · 사람 ─────────
// 장면은 (지금 슬라이드, 그 슬라이드가 들어온 뒤 흐른 시간)만으로 정해진다. 어디로 건너뛰어도 같은 모습이 되고,
// 모든 물체는 그 목표를 부드럽게 따라가므로 넘길 때 미끄러지듯 옮겨 간다
// 단위는 m, y가 위. 보드는 z=0에서 +z(사람 쪽)를 본다

const I = Object.fromEntries(SLIDES.map((s, i) => [s.label, i]));
const BY = 1.35, BZ = 0.016;                         // 보드 중심 높이, 메모가 붙는 면
const onBoard = (u, v) => new THREE.Vector3(u * 1.38, BY + v * 0.6, BZ);
const BASE_Z = 0.85, SHOULDER_Y = 0.95, L1 = 0.55, L2 = 0.5;   // 이동형 받침 위의 팔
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
// Notes: k번째 메모가 붙는 순간(엔진의 숫자가 오르는 박자)에 맞춰, 붙이는 사람이 보드 앞까지 걸어가
// 팔을 뻗어 붙이고 제자리로 돌아온다. 사람은 메모 왼쪽에 서서 오른팔로 붙인다
const NOTE_GAP = COUNT_MS / (NEW.length + 1);
const WALK_TO = 1500, STICK = 650, WALK_BACK = 1500, SPOT_Z = 0.55, ARM_Y = 1.3;
const VISITS = NEW.map((id, k) => {
  const n = NOTES.find((o) => o.id === id), at = onBoard(...n.free);
  return { who: n.by, at: (k + 1) * NOTE_GAP, spot: [at.x - 0.2, SPOT_Z], aim: Math.atan2(SPOT_Z - BZ, ARM_Y - at.y) };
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
// 반환: bx 받침 x / head 머리 자리 / look 바라보는 곳 / beam 보드를 읽는 빛 / hl 빛나는 메모 / people 사람 수 / near·step 사람 자리
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clampX = (x) => Math.max(-1.15, Math.min(1.15, x));
function readAt(p, out, lean = 0.4) {
  out.bx = clampX(p.x * 0.85);
  out.head = V(p.x, p.y + 0.02, p.z + lean);
  out.look = p.clone();
  out.beam = 1;
  return out;
}
const face = (out, bx = 0) => Object.assign(out, { bx, head: V(bx, 1.62, 1.05), look: PEOPLE_AT.clone(), beam: 0 });
const offer = (out, bx = 0) => Object.assign(out, { bx, head: V(bx + 0.05, 1.42, 1.55), look: V(0, 1.4, 2.4), beam: 0 });

function choreo(i, a, t) {
  const s = SLIDES[i] || SLIDES[0];
  const out = { bx: 0, head: null, look: null, beam: 0, hl: [], people: 4, near: -1, step: -1, print: 0 };
  switch (s.label) {
    case "Waiting":
      out.people = 0;
      Object.assign(out, { head: V(0, 1.36 + Math.sin(t * 0.9) * 0.02, 1.0), look: V(0, 1.0, 2.2) });
      break;
    case "Refine":
      face(out); out.head.y += Math.sin(t * 2.2) * 0.025;
      break;
    case "Reading": {
      const k = Math.floor(a / 900) % 4;
      readAt(notePos(READ[k]), out); out.hl = [READ[k]];
      break;
    }
    case "Notes": {
      const k = Math.min(NEW.length, Math.floor(a / (COUNT_MS / (NEW.length + 1))));
      // 사람들이 보드 앞을 오가므로 다가가지 않고, 뒤에서 고개만 돌려 붙는 메모를 읽는다
      if (k > 0) {
        const q = notePos(NEW[k - 1]);
        Object.assign(out, { bx: 0, head: V(q.x * 0.3, 1.62, 1.0), look: q, beam: 1, hl: [NEW[k - 1]] });
      } else face(out);
      break;
    }
    case "Pushed":
      Object.assign(out, { bx: 0.15, head: V(0.15, 1.82, 0.78), look: V(0.6, 1.0, 1.4), near: 1 });
      break;
    case "Follow": {
      const k = Math.min(3, Math.floor(a / (COUNT_MS / 4)));
      const ids = ["R1", "R2", "R3"];
      if (k > 0) { readAt(notePos(ids[k - 1]), out); out.hl = [ids[k - 1]]; } else readAt(onBoard(0.7, 0), out);
      out.bx = 0.75;
      break;
    }
    case "Missed":
      if (a < 3400) { const id = READ.slice(0, 4)[Math.min(3, Math.floor(a / 850))]; readAt(notePos(id), out); out.bx = -0.55; }
      else if (a < 8600) { const ids = ["R1", "R2", "R3", "M2"]; readAt(notePos(ids[Math.min(3, Math.floor((a - 3400) / 1300))]), out); out.bx = 0.55; }
      else { face(out, 0.1); out.hl = ["M1", "M2", "M3"]; }
      break;
    case "Offer":
      offer(out); out.hl = ["M1"];
      break;
    case "Group":
      if (a < 700) face(out, 0.25);
      else if (a < 2900) { Object.assign(out, { bx: 0.25, head: V(0.25, 1.45, 1.15), look: V(0.25, 0.9, 1.7) }); }
      else offer(out, 0.25);
      out.print = Math.max(0, Math.min(1, (a - 700) / 2200));
      if (a > 9400 && a < 12600) out.step = 1;     // 한 사람이 다가와 받아 간다
      break;
    case "Ask": case "Answered":
      face(out); out.hl = ["M2"];
      break;
    case "Heard":
      face(out); out.head.y += Math.sin(t * 2.2) * 0.02;
      break;
    case "Direction":
      readAt(a < 2200 ? onBoard(-0.22, 0.15) : a < 4000 ? onBoard(-0.05, -0.55) : onBoard(0.42, 0.15), out, 0.55);
      out.bx = 0;
      break;
    case "On hold": {
      const p = notePos("M3", "grp");
      if (a < 1700) { readAt(p, out, 0.3); out.head.y += 0.14; }
      else if (a < 3400) Object.assign(out, { bx: p.x * 0.85, head: V(p.x, 1.55, 0.95), look: V(0, 1.3, 2.2), beam: 0 });
      else offer(out, -0.05);
      break;
    }
    case "Place":
      if (a < 3400) offer(out, -0.05);
      else {
        const spots = [onBoard(-0.22, 0.15), onBoard(0.42, 0.15), onBoard(-0.05, -0.55)];
        readAt(spots[Math.min(2, Math.floor((a - 3400) / 1300))], out, 0.55);
      }
      break;
    case "Placed": {
      const p = notePos("M3", "placed");
      if (a < 2600) { readAt(p, out, 0.3); out.head.y += 0.14; } else face(out, 0.2);
      break;
    }
    case "Done":
      if (a < 3400) face(out);
      else { out.people = 0; Object.assign(out, { head: V(0, 1.36 + Math.sin(t * 0.9) * 0.02, 1.0), look: V(0, 1.0, 2.2) }); }
      break;
    default:
      face(out);
  }
  return out;
}

// 메모 하나의 목표: 보이는지 / 어디에(보드·로봇 손·사람 손) / 처음 나타날 자리
function noteGoal(n, i, a) {
  const g = { vis: 1, mode: "board", at: null, from: null };
  const grouped = DIR_AT[n.id] != null && (i > I.Direction || (i === I.Direction && a > DIR_AT[n.id]));
  g.at = n.free ? onBoard(...(grouped ? n.grp : n.free)) : null;   // 자리가 없는 메모(G)는 로봇 손에서 시작
  if (n.by != null) {
    if (i < I.Notes) g.vis = 0;
    else if (i === I.Notes) g.vis = a > (NEW.indexOf(n.id) + 1) * (COUNT_MS / (NEW.length + 1)) ? 1 : 0;
    g.from = { person: n.by };
  }
  if (n.id === "M3") {
    if ((i === I["On hold"] && a > 1700) || i === I.Place || (i === I.Placed && a < 1900)) g.mode = "hand";
    else if (i > I.Placed || (i === I.Placed && a >= 1900)) g.at = onBoard(...n.placed);
  }
  if (n.id === "G") {
    g.from = { hand: true };
    if (i < I.Group || (i === I.Group && a < 700)) g.vis = 0;
    else if (i === I.Group && a < 10200) g.mode = "hand";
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
export function mountSiteScene({ canvas, getScene, getSpeed, onFrame }) {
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

  // 로봇: 이동형 받침 → 회전 → 어깨 → 팔꿈치 → 손목(얼굴 화면 + 집게)
  const robot = new THREE.Group();
  robot.position.set(0, 0, BASE_Z);
  const white = std("#e9eaee", { roughness: 0.42, metalness: 0.08 });
  const dark = std("#2a2d36", { roughness: 0.5, metalness: 0.3 });
  const add = (parent, geo, mat, pos) => { const m = new THREE.Mesh(keep(geo), mat); if (pos) m.position.set(...pos); m.castShadow = true; parent.add(m); return m; };
  add(robot, new THREE.CylinderGeometry(0.3, 0.32, 0.12, 40), dark, [0, 0.07, 0]);
  const ringMat = keep(new THREE.MeshBasicMaterial({ color: "#ff8a78", toneMapped: false }));
  add(robot, new THREE.TorusGeometry(0.305, 0.008, 8, 64), ringMat, [0, 0.1, 0]).rotation.x = Math.PI / 2;
  add(robot, new THREE.CylinderGeometry(0.085, 0.1, 0.72, 32), white, [0, 0.49, 0]);
  const yaw = new THREE.Group();
  yaw.position.y = 0.86;
  robot.add(yaw);
  add(yaw, new THREE.CylinderGeometry(0.12, 0.12, 0.1, 32), dark);
  const shoulder = new THREE.Group();
  shoulder.position.y = SHOULDER_Y - 0.86;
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
  for (const x of [-0.035, 0.035]) add(head, new THREE.BoxGeometry(0.014, 0.06, 0.03), dark, [x, -0.125, 0.04]);
  const grip = new THREE.Object3D();
  grip.position.set(0, -0.19, 0.06);
  head.add(grip);
  // 읽는 빛: 머리에서 보는 곳까지 옅은 원뿔
  const beamGeo = keep(new THREE.ConeGeometry(0.1, 1, 32, 1, true));
  beamGeo.translate(0, -0.5, 0);
  beamGeo.rotateX(-Math.PI / 2);
  const beamMat = keep(new THREE.MeshBasicMaterial({ color: "#ffc4d4", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.position.z = 0.066;
  head.add(beam);
  scene.add(robot);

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

  // 움직임 상태
  const st = { bx: 0, yaw: 0, head: V(0, 1.36, 1.0), look: V(0, 1.0, 2.2), beam: 0, t: 0 };
  const tmpQ = new THREE.Quaternion(), boardQ = new THREE.Quaternion(), tmpE = new THREE.Euler();
  const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3();
  const k = (dt, rate) => 1 - Math.exp(-dt * rate);

  function solveArm() {
    const dx = st.head.x - st.bx, dz = st.head.z - BASE_Z;
    if (Math.hypot(dx, dz) > 0.06) {
      const want = Math.atan2(dx, dz);
      let d = want - st.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      st.yaw += d * Math.min(1, st._k);
    }
    yaw.rotation.y = st.yaw;
    // 팔이 놓인 평면에서 2관절 IK (팔꿈치는 위로)
    const r = dx * Math.sin(st.yaw) + dz * Math.cos(st.yaw);
    const h = st.head.y - SHOULDER_Y;
    const d = Math.max(0.15, Math.min(L1 + L2 - 0.002, Math.hypot(r, h)));
    const a1 = Math.atan2(h, r);
    const a2 = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
    const inner = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2))));
    shoulder.rotation.x = -(a1 + a2);
    elbow.rotation.x = Math.PI - inner;
    robot.position.x = st.bx;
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

    // 로봇
    st.bx += (P.bx - st.bx) * k(dt, 1.3);
    st.head.lerp(P.head, k(dt, 2.4));
    st.look.lerp(P.look, k(dt, 3));
    st._k = k(dt, 3.2);
    solveArm();
    st.beam += (P.beam - st.beam) * k(dt, 3);
    beamMat.opacity = st.beam * (0.1 + 0.04 * Math.sin(st.t * 4));
    beam.scale.set(1, 1, Math.max(0.05, head.getWorldPosition(tmpV).distanceTo(st.look) - 0.07));
    const glow = listening ? 0.82 + 0.18 * Math.sin(st.t * 3.2) : 0.92 + 0.05 * Math.sin(st.t * 1.1);
    screenMat.color.setScalar(glow);
    ringMat.color.set(listening ? "#ff9ab4" : "#ff8a78").multiplyScalar(0.6 + 0.4 * glow);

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
      if (here && P.near === n) { x = st.bx + 0.5; z = 1.38; }
      if (here && P.step === n) { x = st.bx + 0.3; z = 1.85; arm = 1.25; }
      if (n === 1 && holdsG) arm = Math.max(arm, 0.7);
      const px = p.g.position.x, pz = p.g.position.z;
      p.g.position.x += (x - px) * k(dt, rate);
      p.g.position.z += (z - pz) * k(dt, rate);
      // 걸을 때는 가는 쪽을, 서 있을 때는 로봇·보드 쪽을 본다. 걸음에 맞춰 살짝 들썩인다
      const vx = p.g.position.x - px, vz = p.g.position.z - pz;
      const sp = dt > 0 ? Math.hypot(vx, vz) / dt : 0;
      const want = atBoard ? 0 : sp > 0.25 ? Math.atan2(-vx, -vz) : Math.atan2(-(st.bx - p.g.position.x), -(BASE_Z - p.g.position.z));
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
      if (g.mode === "hand" || !pos) { pos = grip.getWorldPosition(tmpV2); q = head.getWorldQuaternion(tmpQ); }
      if (g.mode === "person") { pos = handOf(1); q = boardQ.setFromEuler(tmpE.set(-0.5, 0.4, 0)); }
      // 처음 나타날 때는 붙이는 사람의 손 / 로봇 손에서
      if (n.vis < 0.02 && g.vis > 0) {
        const from = g.from?.person != null ? handOf(g.from.person) : g.from?.hand ? grip.getWorldPosition(new THREE.Vector3()) : pos;
        n.m.position.copy(from);
        n.m.quaternion.copy(q);
      }
      const fast = g.mode === "hand" || g.mode === "person" ? 9 : 3.2;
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
