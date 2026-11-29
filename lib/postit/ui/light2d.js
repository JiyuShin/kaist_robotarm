// 빛 — 2D 캔버스 버전 (WebGL을 못 쓰는 기기용)
// 작은 캔버스(가로 240px)에 그리고 CSS로 크게 늘려 흐리게 해서 부드러운 빛처럼 보이게 한다.
import { createLightModel, PALETTE } from "./lightModel.js";

const rgba = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(1, a))})`;
};
const mix = (a, b, k) => {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (s) => Math.round(((pa >> s) & 255) * (1 - k) + ((pb >> s) & 255) * k);
  return "#" + [16, 8, 0].map((s) => ch(s).toString(16).padStart(2, "0")).join("");
};

export function createLight2D(canvas) {
  const ctx = canvas.getContext("2d");
  const W = 240;
  let H = 150;
  const model = createLightModel();
  function resize() { H = Math.round(W * (window.innerHeight / window.innerWidth)); canvas.width = W; canvas.height = H; }
  resize();
  window.addEventListener("resize", resize);

  function glow(x, y, r, color, a) {
    if (a <= 0.005) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(color, a)); g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  function stroke(p, width, color, a) {
    ctx.strokeStyle = rgba(color, a); ctx.lineWidth = width; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.bezierCurveTo(p[2], p[3], p[4], p[5], p[6], p[7]); ctx.stroke();
  }

  function frame(dt, time) {
    model.step(dt);
    const cur = model.cur;
    const breathe = 0.5 + 0.5 * Math.sin(time * 0.9);
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = PALETTE.base; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = "lighter";
    glow(W * 0.15, H * 0.05, W * 0.55, PALETTE.plum, 0.22 * (1 - cur.dim));
    glow(W * 0.9, H * 0.95, W * 0.6, PALETTE.navy, 0.35 * (1 - cur.dim));

    const hz = cur.horizon;
    if (hz.i > 0.01) {
      const y = H * (hz.y + 0.012 * Math.sin(time * 0.7));
      const R = W * 1.1, cx = W / 2, cy = y + R * 0.42;
      const warm = mix(PALETTE.salmon, PALETTE.amber, hz.warm);
      ctx.save(); ctx.translate(cx, cy); ctx.scale(1, 0.42);
      let g = ctx.createRadialGradient(0, 0, R * 0.82, 0, 0, R * 1.18);
      g.addColorStop(0, rgba(PALETTE.navy, 0)); g.addColorStop(0.4, rgba(PALETTE.blue, 0.45 * hz.i));
      g.addColorStop(0.48, rgba(PALETTE.pink, 0.55 * hz.i)); g.addColorStop(0.52, rgba(warm, hz.i));
      g.addColorStop(0.6, rgba(PALETTE.plum, 0.4 * hz.i)); g.addColorStop(1, rgba(PALETTE.base, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R * 1.18, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    const bd = cur.band;
    if (bd.i > 0.01) {
      const x = W * bd.pos + Math.sin(time * 0.35) * W * 0.02;
      const pts = [x - W * 0.55, H * 1.15, x - W * 0.05, H * 0.75, x + W * 0.02, H * 0.3, x + W * bd.tilt, -H * 0.15];
      stroke(pts, W * 0.34, PALETTE.blue, 0.3 * bd.i); stroke(pts, W * 0.07, PALETTE.pink, 0.28 * bd.i);
      stroke(pts, W * 0.03, PALETTE.salmon, (0.85 + 0.15 * breathe) * bd.i);
    }
    const sd = cur.sides;
    if (sd.i > 0.01) {
      const o = sd.open * W * 0.22;
      for (const dir of [-1, 1]) {
        const cx = W / 2;
        const pts = [cx + dir * W * 0.62, H * 1.1, cx + dir * W * 0.42, H * 0.75, cx + dir * (W * 0.12 + o), H * 0.45, cx + dir * (W * 0.05 + o * 0.6), -H * 0.1];
        stroke(pts, W * 0.2, PALETTE.blue, 0.22 * sd.i); stroke(pts, W * 0.026, PALETTE.salmon, 0.9 * sd.i);
      }
    }
    for (const p of model.pillars.values()) {
      if (p.i < 0.01) continue;
      ctx.save(); ctx.translate(W * p.x, H * 0.5); ctx.scale(1, 7);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, W * 0.07);
      g.addColorStop(0, rgba("#FFFFFF", 0.4 * p.i)); g.addColorStop(0.25, rgba(p.hue, 0.5 * p.i)); g.addColorStop(1, rgba(p.hue, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, W * 0.07, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    for (const o of model.orbs.values()) {
      if (o.i < 0.01) continue;
      const r = W * (0.05 + 0.03 * o.flash);
      glow(W * o.x, H * o.y, r, o.hue, (0.4 + 0.08 * breathe) * o.i);
      if (o.flash > 0.02) glow(W * o.x, H * o.y, r * 0.45, "#FFE9D6", 0.9 * o.flash * o.i);
    }
    const sp = cur.spot;
    if (sp.i > 0.01) {
      const r = W * sp.r * (1 + 0.08 * breathe);
      glow(W * sp.x, H * sp.y, r * 1.6, PALETTE.coral, 0.25 * sp.i);
      glow(W * sp.x, H * sp.y, r, PALETTE.salmon, 0.6 * sp.i);
      glow(W * sp.x, H * sp.y, r * 0.35, "#FFF1E4", 0.95 * sp.i);
    }
    if (cur.dim > 0.01) { ctx.globalCompositeOperation = "source-over"; ctx.fillStyle = rgba(PALETTE.base, cur.dim * 0.55); ctx.fillRect(0, 0, W, H); }
    // 가장자리 빛 (간단 버전)
    const e = cur.edge;
    if (e.i > 0.01) {
      ctx.globalCompositeOperation = "lighter";
      const c = mix(PALETTE.periwinkle, PALETTE.salmon, e.warm);
      ctx.strokeStyle = rgba(c, 0.5 * e.i * (1 + e.pulse * 0.3 * Math.sin(time * 4)));
      ctx.lineWidth = 6;
      ctx.strokeRect(2, 2, W - 4, H - 4);
    }
  }
  return { setScene: model.setScene, frame };
}
