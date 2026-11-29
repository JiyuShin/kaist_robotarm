// 빛 — WebGL 셰이더 버전 (기본)
// 화면 전체를 덮는 사각형 하나 + 프래그먼트 셰이더 하나로 lightModel의 값을 그린다.
// 픽셀마다 계산해서 빛의 띠, 수평선, 빛 점이 화면 해상도 그대로 선명하고 매끄럽다.
// WebGL을 못 쓰면 null → main.js가 light2d.js로 대신 그린다.
import { createLightModel, hexRGB, PALETTE } from "./lightModel.js";

const MAX_ORBS = 20;

const VERT = `attribute vec2 aPos; void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

const C = (h) => { const [r, g, b] = hexRGB(h); return `vec3(${r.toFixed(4)}, ${g.toFixed(4)}, ${b.toFixed(4)})`; };

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uTime, uDim;
uniform vec4 uHorizon;  // i, y, warm
uniform vec4 uBand;     // i, pos, tilt
uniform vec4 uSides;    // i, open
uniform vec4 uSpot;     // i, x, y, r
uniform vec4 uEdge;     // i, warm, phase, pulse
uniform vec4 uPillar[4];      // x, i
uniform vec3 uPillarCol[4];
uniform vec4 uOrb[${MAX_ORBS}];   // x, y, i, flash
uniform vec3 uOrbCol[${MAX_ORBS}];

const vec3 BASE = ${C(PALETTE.base)};
const vec3 PLUM = ${C(PALETTE.plum)};
const vec3 NAVY = ${C(PALETTE.navy)};
const vec3 BLUE = ${C(PALETTE.blue)};
const vec3 PERI = ${C(PALETTE.periwinkle)};
const vec3 LAV = ${C(PALETTE.lavender)};
const vec3 PINK = ${C(PALETTE.pink)};
const vec3 SALMON = ${C(PALETTE.salmon)};
const vec3 CORAL = ${C(PALETTE.coral)};
const vec3 AMBER = ${C(PALETTE.amber)};
const vec3 HOT = vec3(1.0, 0.92, 0.85);

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// 부드러운 빛 (거리 d, 폭 w)
float g(float d, float w) { return exp(-(d * d) / (w * w)); }
// 둥근 빛 (가로 폭 기준 좌표)
float r2(vec2 p, vec2 c, float r) { vec2 d = p - c; return exp(-dot(d, d) / (r * r) * 2.0); }

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  float x = uv.x, y = 1.0 - uv.y;            // y: 위가 0
  float a = uRes.y / uRes.x;                 // 세로/가로
  vec2 p = vec2(x, y * a);                   // 가로 폭 기준 등방 좌표
  float t = uTime;
  float breathe = 0.5 + 0.5 * sin(t * 0.55); // 느린 숨

  vec3 col = BASE;
  // 배경: 큰 색 덩어리 셋이 아주 천천히 떠다닌다 (거친 노이즈 없이, 무드만)
  float lift = 1.0 - uDim;
  col += PLUM * 0.34 * r2(p, vec2(0.14 + 0.06 * sin(t * 0.05), (0.06 + 0.05 * cos(t * 0.04)) * a), 0.62) * lift;
  col += NAVY * 0.6 * r2(p, vec2(0.88 + 0.05 * cos(t * 0.045), (0.92 + 0.04 * sin(t * 0.05)) * a), 0.7) * lift;
  col += mix(PLUM, BLUE, 0.5) * 0.14 * r2(p, vec2(0.55 + 0.18 * sin(t * 0.03), (0.5 + 0.12 * cos(t * 0.035)) * a), 0.55) * lift;

  // horizon — 낮게 깔린 따뜻한 빛
  if (uHorizon.x > 0.01) {
    float hy = uHorizon.y + 0.01 * sin(t * 0.45);
    float arc = hy + 0.5 * (x - 0.5) * (x - 0.5);   // 가운데가 높은 호
    float dy = y - arc;
    vec3 warm = mix(SALMON, AMBER, uHorizon.z);
    float hi = uHorizon.x;
    col += BLUE * 0.36 * g(dy + 0.05, 0.18) * hi;
    col += PINK * 0.38 * g(dy + 0.015, 0.07) * hi;
    col += warm * (0.7 + 0.12 * breathe) * g(dy, 0.032) * hi;
    col += HOT * 0.32 * g(dy, 0.011) * hi;
    col += mix(PLUM, warm, 0.5) * 0.32 * smoothstep(0.0, 0.1, dy) * exp(-max(dy, 0.0) * 2.2) * hi * (0.4 + 0.6 * uHorizon.z);
  }

  // band — 비스듬한 빛의 띠 (아래 왼쪽 → 위 오른쪽으로 휘어 오름)
  if (uBand.x > 0.01) {
    float pos = uBand.y + sin(t * 0.22) * 0.02;
    float xc = pos + (0.35 - y) * 0.25 - 2.0 * pow(max(y - 0.62, 0.0), 2.0) + uBand.z * max(0.3 - y, 0.0) * 0.8;
    float dx = x - xc;
    float bi = uBand.x;
    col += BLUE * 0.4 * g(dx, 0.2) * bi;
    col += PERI * 0.24 * g(dx, 0.095) * bi;
    col += PINK * 0.32 * g(dx, 0.045) * bi;
    col += SALMON * (0.62 + 0.1 * breathe) * g(dx, 0.02) * bi;
    col += HOT * 0.16 * g(dx, 0.007) * bi;
  }

  // sides — 양옆에서 열리는 두 갈래 빛
  if (uSides.x > 0.01) {
    float off = 0.07 + uSides.y * 0.1 + 0.48 * pow(y, 1.7);
    float si = uSides.x;
    for (int s = 0; s < 2; s++) {
      float xc = s == 0 ? 0.5 - off : 0.5 + off;
      float dx = x - xc;
      col += BLUE * 0.3 * g(dx, 0.13) * si;
      col += PINK * 0.3 * g(dx, 0.045) * si;
      col += SALMON * (0.6 + 0.1 * breathe) * g(dx, 0.019) * si;
      col += HOT * 0.12 * g(dx, 0.006) * si;
    }
  }

  // pillars — 세로 빛줄기 (묶음)
  for (int i = 0; i < 4; i++) {
    vec4 pl = uPillar[i];
    if (pl.y < 0.01) continue;
    float dx = x - pl.x;
    float q = (y - 0.46) / 0.5;
    float v = exp(-q * q * 1.3);
    col += uPillarCol[i] * (0.42 * g(dx, 0.07) + 0.22 * g(dx, 0.028)) * v * pl.y;
    col += HOT * 0.12 * g(dx, 0.009) * v * pl.y;
    col += uPillarCol[i] * 0.3 * r2(p, vec2(pl.x, 0.8 * a), 0.09) * pl.y;
  }

  // orbs — 메모 하나하나
  for (int i = 0; i < ${MAX_ORBS}; i++) {
    vec4 o = uOrb[i];
    if (o.z < 0.01) continue;
    vec2 c = vec2(o.x, o.y * a);
    float r = 0.06 + 0.05 * o.w;
    col += uOrbCol[i] * (0.36 + 0.06 * breathe) * r2(p, c, r) * o.z;
    col += HOT * 0.35 * o.w * r2(p, c, r * 0.5) * o.z;
  }

  // spot — 한 점에 모인 빛
  if (uSpot.x > 0.01) {
    vec2 c = vec2(uSpot.y, uSpot.z * a);
    float r = uSpot.w * (1.0 + 0.06 * breathe);
    col += CORAL * 0.26 * r2(p, c, r * 1.9) * uSpot.x;
    col += SALMON * 0.5 * r2(p, c, r) * uSpot.x;
    col += HOT * 0.45 * r2(p, c, r * 0.42) * uSpot.x;
  }

  // 전체 어둡게 (집중할 때)
  col = mix(col, BASE, uDim * 0.55);

  // 가장자리 빛 — 화면 테두리가 안쪽으로 은은하게 빛난다 (둥근 사각형 거리)
  if (uEdge.x > 0.01) {
    vec2 px = gl_FragCoord.xy;
    float m = min(uRes.x, uRes.y);
    float rad = m * 0.07;
    vec2 q = abs(px - uRes * 0.5) - (uRes * 0.5 - vec2(rad));
    float inside = -(length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rad);
    float d = max(inside, 0.0) / m;
    vec2 cp = (px - uRes * 0.5) / uRes;
    float ang = atan(cp.y, cp.x) / 6.2832 + 0.5;
    float w = fract(ang + uEdge.z);
    vec3 cool = mix(mix(BLUE * 1.3, PERI, smoothstep(0.0, 0.35, w)), mix(LAV, PINK, smoothstep(0.5, 0.8, w)), smoothstep(0.3, 0.6, w));
    cool = mix(cool, BLUE * 1.3, smoothstep(0.85, 1.0, w));
    vec3 warmC = mix(mix(SALMON, AMBER, smoothstep(0.1, 0.5, w)), mix(PINK, CORAL, smoothstep(0.55, 0.9, w)), smoothstep(0.4, 0.7, w));
    vec3 ec = mix(cool, warmC, uEdge.y);
    float pulse = 1.0 + uEdge.w * 0.3 * sin(t * 3.0);
    float ei = uEdge.x * pulse * (0.88 + 0.12 * sin(t * 0.5 + w * 6.2832));
    col += ec * (0.26 * exp(-d * 22.0) + 0.12 * exp(-d * 6.0)) * ei * 0.25;   // 앞부분처럼 화면 테두리 빛은 아주 약하게
  }

  // 부드럽게 눌러 주기 (하얗게 타지 않게, 어두운 곳은 깊게)
  col = 1.0 - exp(-col * 1.15);
  // 가장자리를 살짝 어둡게 (공간감)
  vec2 vc = uv - 0.5;
  col *= 1.0 - dot(vc, vc) * 0.5;
  // 색 띠만 막는 아주 작은 고정 디더링 (움직이지 않음, 눈에 안 보임)
  col += (hash(floor(gl_FragCoord.xy)) - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
}`;

export function createLightGL(canvas) {
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
  if (!gl) return null;
  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (e) {
    console.warn("WebGL light failed, falling back to 2D:", e);
    return null;
  }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, "aPos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
  const U = {};
  for (const n of ["uRes", "uTime", "uDim", "uHorizon", "uBand", "uSides", "uSpot", "uEdge", "uPillar", "uPillarCol", "uOrb", "uOrbCol"]) U[n] = gl.getUniformLocation(prog, n);

  function resize() {
    // 빛은 부드러워서 화면 해상도면 충분 (레티나에서도 최대 1.25배로 가볍게)
    const scale = Math.min(window.devicePixelRatio || 1, 1.25);
    canvas.width = Math.round(window.innerWidth * scale);
    canvas.height = Math.round(window.innerHeight * scale);
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  resize();
  window.addEventListener("resize", resize);
  canvas.classList.add("gl");

  const model = createLightModel();
  const pillarArr = new Float32Array(16), pillarCol = new Float32Array(12);
  const orbArr = new Float32Array(MAX_ORBS * 4), orbCol = new Float32Array(MAX_ORBS * 3);

  function frame(dt, time) {
    model.step(dt);
    const c = model.cur;
    pillarArr.fill(0); pillarCol.fill(0); orbArr.fill(0); orbCol.fill(0);
    let n = 0;
    for (const p of model.pillars.values()) { if (n >= 4) break; pillarArr.set([p.x, p.i, 0, 0], n * 4); pillarCol.set(hexRGB(p.hue), n * 3); n++; }
    n = 0;
    for (const o of model.orbs.values()) { if (n >= MAX_ORBS) break; orbArr.set([o.x, o.y, o.i, o.flash], n * 4); orbCol.set(hexRGB(o.hue), n * 3); n++; }

    gl.uniform2f(U.uRes, canvas.width, canvas.height);
    gl.uniform1f(U.uTime, time);
    gl.uniform1f(U.uDim, c.dim);
    gl.uniform4f(U.uHorizon, c.horizon.i, c.horizon.y, c.horizon.warm, 0);
    gl.uniform4f(U.uBand, c.band.i, c.band.pos, c.band.tilt, 0);
    gl.uniform4f(U.uSides, c.sides.i, c.sides.open, 0, 0);
    gl.uniform4f(U.uSpot, c.spot.i, c.spot.x, c.spot.y, c.spot.r);
    gl.uniform4f(U.uEdge, c.edge.i, c.edge.warm, model.edgePhase, c.edge.pulse);
    gl.uniform4fv(U.uPillar, pillarArr);
    gl.uniform3fv(U.uPillarCol, pillarCol);
    gl.uniform4fv(U.uOrb, orbArr);
    gl.uniform3fv(U.uOrbCol, orbCol);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  return { setScene: model.setScene, frame };
}
