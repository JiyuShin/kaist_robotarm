// ───────── 로봇 목소리: 장면 대사 재생 (public/voice/*.mp3, data/voiceLines.js) ─────────
// Web Audio로 튼다: iPad에서 첫 탭 한 번에 소리가 열리고, 일시정지는 오디오 시계째 멈췄다가 그 자리에서 이어진다
// 재생 속도(SPEED)는 목소리에 적용하지 않는다 (음 높이가 바뀌므로). 언제 말할지만 엔진 시계를 따른다
// 현장에서 ?panel로 고친 대사(lib/voiceStore.js)가 있으면 그것이 기본 대사보다 앞선다
import { LINES, AT, lineId } from "@/data/voiceLines";
import MANIFEST from "@/public/voice/manifest.json";
import { loadEdits } from "@/lib/voiceStore";
import { SFX, SFX_GAIN } from "@/data/sfx";
import SFX_MANIFEST from "@/public/sfx/manifest.json";

// ── 고친 대사 (이 기기) ──
const EDITS = new Map();   // key → { key, text, at, ms, audio }
const listeners = new Set();
let editsLoaded = null;
export const voiceEdits = () => [...EDITS.values()];
export const onVoiceEdits = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const changed = (key) => listeners.forEach((fn) => fn(key));
export function loadVoiceEdits() {
  if (!editsLoaded) editsLoaded = loadEdits().then((list) => { for (const e of list) EDITS.set(e.key, e); changed(null); });
  return editsLoaded;
}
export function setVoiceEdit(key, entry) {
  if (entry) EDITS.set(key, entry); else EDITS.delete(key);
  changed(key);
}

// ── 대사 정보: 고친 것이 있으면 그것, 없으면 data/voiceLines.js ──
const num = (k, label) => (k === label ? 0 : Number(k.slice(label.length + 1)));
// 장면 label → 그 장면의 대사 키 ("Done" → ["Done", "Done 2"])
export const linesFor = (label) =>
  [...new Set([...Object.keys(LINES), ...EDITS.keys()])]
    .filter((k) => k === label || (k.startsWith(label + " ") && /^\d+$/.test(k.slice(label.length + 1))))
    .sort((a, b) => num(a, label) - num(b, label));
export const voiceText = (key) => EDITS.get(key)?.text ?? LINES[key] ?? "";
export const voiceDefault = (key) => LINES[key] ?? "";
export const voiceAt = (key) => EDITS.get(key)?.at ?? AT[key] ?? 300;
export const voiceMs = (key) => EDITS.get(key)?.ms ?? MANIFEST[key]?.ms ?? 0;
export const voiceEdited = (key) => EDITS.has(key);
// 그 장면에서 마지막 대사가 끝나고 숨 한 번 쉴 때까지 (ms, 엔진 시계)
export const voiceEnd = (label) => Math.max(0, ...linesFor(label).map((k) => voiceAt(k) + voiceMs(k) + 700));
// 기본 대사 파일 주소
export const voiceUrl = (key) => (MANIFEST[key] ? `/voice/${MANIFEST[key].id || lineId(key)}.mp3?v=${MANIFEST[key].sig || ""}` : null);

// muted: 처음부터 소리 없이 (?mute). 리모컨·패널에서 켜고 끌 수 있다
export function createVoice({ muted: startMuted = false } = {}) {
  const AC = typeof window !== "undefined" && (window.AudioContext || window.webkitAudioContext);
  if (!AC) return null;

  const ctx = new AC();
  try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch {}   // iOS: 무음 스위치와 상관없이 들리게
  // 대사 → analyser(테두리 빛이 읽는 말소리 크기) → master(볼륨) → 스피커
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 512;
  const master = ctx.createGain();
  analyser.connect(master);
  master.connect(ctx.destination);
  let muted = !!startMuted, volume = 1;
  const wave = new Uint8Array(analyser.fftSize);

  // 기본 파일은 미리 받아 두고, 소리가 열린 뒤 풀어 둔다. 고친 대사는 이 기기에 저장된 음성을 쓴다
  const raw = new Map(), decoded = new Map();
  for (const key of Object.keys(LINES)) {
    const url = voiceUrl(key);
    if (url) raw.set(key, fetch(url).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null));
  }
  // 효과음 (data/sfx.js): 대사와 따로 울린다 (말하는 중 표시·듣기 미루기에 영향 없음)
  const sfxRaw = new Map(), sfxBuf = new Map();
  for (const name of Object.keys(SFX)) {
    if (!SFX_MANIFEST[name]) continue;
    sfxRaw.set(name, fetch(`/sfx/${name}.mp3?v=${SFX_MANIFEST[name].sig}`).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null));
  }
  const sfxBuffer = (name) => {
    if (!sfxBuf.has(name)) sfxBuf.set(name, (sfxRaw.get(name) || Promise.resolve(null)).then((b) => (b ? new Promise((res) => ctx.decodeAudioData(b.slice(0), res, () => res(null))) : null)));
    return sfxBuf.get(name);
  };
  const source = (key) => {
    const e = EDITS.get(key);
    return e?.audio ? Promise.resolve(e.audio) : raw.get(key) || Promise.resolve(null);
  };
  const buffer = (key) => {
    const e = EDITS.get(key);
    const tag = e ? `edit:${e.savedAt}` : "base";
    const hit = decoded.get(key);
    if (hit && hit.tag === tag) return hit.p;
    const p = source(key).then((b) => (b ? new Promise((res) => ctx.decodeAudioData(b.slice(0), res, () => res(null))) : null));
    decoded.set(key, { tag, p });
    return p;
  };
  const offEdits = onVoiceEdits((key) => { if (key) decoded.delete(key); else decoded.clear(); });
  loadVoiceEdits();

  let held = false;     // 화면 일시정지
  let cur = null;       // { src, g }
  let seq = 0, level = 0, unlocked = false;

  // 첫 탭·클릭·키에 소리를 연다 (iOS는 사용자 동작 안에서 한 번 소리를 내야 열린다)
  const EVENTS = ["pointerdown", "touchend", "click", "keydown"];
  const unlock = () => {
    const b = ctx.createBuffer(1, 1, 22050), s = ctx.createBufferSource();
    s.buffer = b; s.connect(ctx.destination); s.start(0);
    (held ? Promise.resolve() : ctx.resume()).then(() => {
      unlocked = true;
      for (const k of raw.keys()) buffer(k);
      for (const n of sfxRaw.keys()) sfxBuffer(n);
      EVENTS.forEach((ev) => removeEventListener(ev, unlock, true));
    }).catch(() => {});
  };
  EVENTS.forEach((ev) => addEventListener(ev, unlock, true));

  function stop(fade = 0.18) {
    seq++;
    if (!cur) return;
    const { src, g } = cur;
    cur = null;
    try {
      const t = ctx.currentTime;
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(g.gain.value, t);
      g.gain.linearRampToValueAtTime(0, t + fade);
      src.stop(t + fade + 0.02);
    } catch {}
  }

  // offset(초): 그 지점부터 (탐색으로 대사 중간에 도착했을 때)
  async function play(key, offset = 0) {
    stop(0.12);
    if (muted) return;
    const my = seq;
    const buf = await buffer(key);
    if (!buf || my !== seq) return;
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buf;
    src.connect(g); g.connect(analyser);
    src.onended = () => { if (cur?.src === src) cur = null; };
    src.start(0, Math.max(0, Math.min(offset, buf.duration - 0.05)));
    cur = { src, g };
  }

  async function playSfx(name) {
    if (muted || held || !unlocked) return;
    const buf = await sfxBuffer(name);
    if (!buf) return;
    const src = ctx.createBufferSource(), g = ctx.createGain();
    g.gain.value = SFX_GAIN;
    src.buffer = buf;
    src.connect(g); g.connect(master);
    src.start();
  }

  return {
    play,
    stop,
    playSfx,
    // 소리가 나갈 수 있는 상태인가 (열렸고, 멈춤이 아니고, 끄지 않았다)
    ready: () => unlocked && !held && !muted && ctx.state === "running",
    // 브라우저가 소리를 열어 줬는가 (이 기기에서 한 번 눌러야 열린다)
    unlocked: () => unlocked,
    muted: () => muted,
    setMuted(v) { muted = !!v; if (muted) stop(0.25); },
    volume: () => volume,
    setVolume(v) {
      volume = Math.max(0, Math.min(1, Number(v)));
      if (!Number.isFinite(volume)) volume = 1;
      master.gain.setTargetAtTime(volume, ctx.currentTime, 0.05);
    },
    // 지금 말하는 중인가
    speaking: () => !!cur,
    // 목소리 크기 0..1 (테두리 빛이 말에 맞춰 일렁인다). 붙을 때는 빠르게, 떨어질 때는 천천히
    level(dt) {
      let want = 0;
      if (cur && ctx.state === "running") {
        analyser.getByteTimeDomainData(wave);
        let sum = 0;
        for (let i = 0; i < wave.length; i++) { const v = (wave[i] - 128) / 128; sum += v * v; }
        want = Math.min(1, Math.sqrt(sum / wave.length) * 5);
      }
      level += (want - level) * (1 - Math.exp(-dt * (want > level ? 18 : 5)));
      return level;
    },
    setHeld(v) {
      held = !!v;
      if (held) ctx.suspend().catch(() => {});
      else if (unlocked) ctx.resume().catch(() => {});
    },
    destroy() {
      stop(0);
      offEdits();
      EVENTS.forEach((ev) => removeEventListener(ev, unlock, true));
      ctx.close().catch(() => {});
    },
  };
}
