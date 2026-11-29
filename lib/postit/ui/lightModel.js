// 빛의 '목표값'과 '지금값'
// 화면(face.js)은 장면(scene)만 정하고, 실제 빛은 그 목표를 향해 천천히 따라간다 → 숨 쉬듯 부드러운 전환.
// WebGL 셰이더(lightGL.js)와 2D 캔버스(light2d.js)가 같은 값을 읽어서 그린다.
//
// 빛의 종류 (첫 번째 피그마 화면 참고)
//   horizon  아래쪽에 낮게 깔린 따뜻한 빛 (0 기다림, S 잠깐 멈춤, 10 마무리)
//   band     비스듬한 빛의 띠 (5 읽고 따라보기) — 팔이 읽는 쪽으로 움직인다
//   sides    양옆에서 열리는 두 갈래 빛 (7 질문)
//   spot     한 점에 모인 빛 (6 놓친 메모)
//   pillars  세로 빛줄기 = 사람이 만든 묶음 (8 묶기)
//   orbs     메모 하나하나 = 작은 빛 (4 쓰고 붙이기)

// 앞부분(Robot Arm Display)의 톤에 맞춘 팔레트: 어두운 남색 바탕, 산호·분홍·파랑 빛
export const PALETTE = {
  base: "#14161D", plum: "#4A3550", navy: "#1C2747", blue: "#2E6FC9", periwinkle: "#8FB0FF",
  lavender: "#B9A8E8", pink: "#F7A3C6", salmon: "#FFB392", coral: "#FF7D5A", amber: "#FF9D6B",
};
export const PILLAR_HUES = [PALETTE.lavender, PALETTE.periwinkle, PALETTE.salmon, PALETTE.pink];

const EMPTY = () => ({
  horizon: { i: 0, y: 0.92, warm: 0.4 },
  band: { i: 0, pos: 0.5, tilt: 0.25 },
  sides: { i: 0, open: 0.5 },
  spot: { i: 0, x: 0.5, y: 0.5, r: 0.12 },
  // 화면 가장자리 빛 = 에이전트가 깨어 있다는 표시 (i 세기, warm 따뜻함, speed 흐르는 빠르기, pulse 두근거림)
  edge: { i: 0.35, warm: 0.3, speed: 0.3, pulse: 0 },
  dim: 0,
});

export const hexRGB = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };

export function createLightModel() {
  const cur = EMPTY();
  let target = { ...EMPTY(), pillars: [], orbs: [] };
  const orbs = new Map();    // id → { x, y, i, hue, flash }
  const pillars = new Map(); // id → { x, i, hue }
  let edgePhase = 0;

  function setScene(scene = {}) {
    const e = EMPTY();
    target = {
      dim: scene.dim ?? 0,
      horizon: { ...e.horizon, ...scene.horizon },
      band: { ...e.band, ...scene.band },
      sides: { ...e.sides, ...scene.sides },
      spot: { ...e.spot, ...scene.spot },
      edge: { ...e.edge, ...scene.edge },
      pillars: scene.pillars ?? [],
      orbs: scene.orbs ?? [],
    };
  }

  const lerp = (a, b, k) => a + (b - a) * k;
  const follow = (obj, tgt, k) => { for (const key of Object.keys(tgt)) if (typeof tgt[key] === "number") obj[key] = lerp(obj[key], tgt[key], k); };

  function step(dt) {
    const k = 1 - Math.exp(-dt * 1.05);   // 빛이 목표를 따라가는 빠르기 (느긋하게)
    const kFast = 1 - Math.exp(-dt * 2.5);
    follow(cur.horizon, target.horizon, k);
    follow(cur.band, target.band, k * 0.8);
    follow(cur.sides, target.sides, k);
    follow(cur.spot, target.spot, k);
    follow(cur.edge, target.edge, k * 1.3);
    edgePhase += dt * cur.edge.speed; // 테두리 색이 둘레를 따라 흐르는 위치
    cur.dim = lerp(cur.dim, target.dim, k);

    const seen = new Set();
    for (const o of target.orbs) {
      seen.add(o.id);
      const c = orbs.get(o.id) ?? { x: o.x, y: o.y, i: 0, hue: o.hue, flash: 0 };
      c.x = lerp(c.x, o.x, k); c.y = lerp(c.y, o.y, k);
      c.i = lerp(c.i, o.i, k);
      c.flash = lerp(c.flash, o.flash ?? 0, kFast);
      c.hue = o.hue;
      orbs.set(o.id, c);
    }
    for (const [id, c] of orbs) if (!seen.has(id)) { c.i = lerp(c.i, 0, k); c.flash = lerp(c.flash, 0, k); if (c.i < 0.01) orbs.delete(id); }

    const seenP = new Set();
    target.pillars.forEach((p, n) => {
      seenP.add(p.id);
      const c = pillars.get(p.id) ?? { x: p.x, i: 0, hue: PILLAR_HUES[n % PILLAR_HUES.length] };
      c.x = lerp(c.x, p.x, k); c.i = lerp(c.i, p.i, k);
      pillars.set(p.id, c);
    });
    for (const [id, c] of pillars) if (!seenP.has(id)) { c.i = lerp(c.i, 0, k); if (c.i < 0.01) pillars.delete(id); }
  }

  return { setScene, step, cur, orbs, pillars, get edgePhase() { return edgePhase; } };
}
