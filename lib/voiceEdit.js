// ───────── 대사 고치기: ?panel의 '대사' 탭과 폰 리모컨(/control)이 같이 쓴다 ─────────
// 만들기는 이 기기(화면을 트는 쪽)가 /api/voice를 불러서 하고, 결과는 이 기기 브라우저에 저장된다 (lib/voiceStore.js)
import { CREDIT_PER_CHAR, MAX_CHARS } from "@/data/voiceLines";
import { linesFor, voiceText, voiceDefault, voiceAt, voiceMs, voiceEdited, voiceUrl, voiceEdits, setVoiceEdit } from "@/lib/robotVoice";
import { saveEdit, removeEdit } from "@/lib/voiceStore";

export { MAX_CHARS };
export const cleanText = (t) => String(t ?? "").replace(/\s+/g, " ").trim();
export const creditsFor = (text) => Math.max(1, Math.round(cleanText(text).length * CREDIT_PER_CHAR));

// 장면의 대사 목록 (리모컨에 보내는 모양)
export const lineInfo = (label) =>
  linesFor(label).map((key) => ({
    key, text: voiceText(key), def: voiceDefault(key), at: voiceAt(key), ms: voiceMs(key),
    edited: voiceEdited(key), audio: voiceEdited(key) || !!voiceUrl(key),
  }));

export async function generateLine(key, text, atMs) {
  text = cleanText(text);
  if (!text) return { ok: false, msg: "문장이 비어 있습니다" };
  if (text.length > MAX_CHARS) return { ok: false, msg: `문장이 너무 깁니다 (${MAX_CHARS}자까지)` };
  try {
    const r = await fetch("/api/voice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key, text }) });
    if (!r.ok) {
      let err = `실패 (${r.status})`;
      try { err = (await r.json()).error || err; } catch {}
      return { ok: false, msg: err };
    }
    const audio = await r.arrayBuffer();
    const cost = Number(r.headers.get("X-Credit-Cost")) || null;
    const entry = {
      key, text, at: Number.isFinite(atMs) ? Math.max(0, Math.round(atMs)) : voiceAt(key),
      ms: Math.round((audio.byteLength * 8) / 128), audio, cost,
      voiceId: r.headers.get("X-Voice-Id"), model: r.headers.get("X-Voice-Model"), savedAt: Date.now(),
    };
    await saveEdit(entry);
    setVoiceEdit(key, entry);
    return { ok: true, cost, msg: cost ? `${cost} 크레딧 사용 · 저장됨` : "저장됨" };
  } catch {
    return { ok: false, msg: "만들지 못했습니다 (네트워크)" };
  }
}

// 말하는 시점만 바꾼다 (다시 만들지 않음, 크레딧 0)
export async function setLineAt(key, atMs) {
  const ms = Math.max(0, Math.round(Number(atMs) || 0));
  if (ms === voiceAt(key)) return { ok: true, msg: "" };
  const cur = voiceEdits().find((x) => x.key === key);
  if (!cur && !voiceUrl(key)) return { ok: false, msg: "먼저 만들어 주세요" };
  const entry = cur ? { ...cur, at: ms } : { key, text: voiceDefault(key), at: ms, ms: voiceMs(key), audio: null, savedAt: Date.now() };
  await saveEdit(entry);
  setVoiceEdit(key, entry);
  return { ok: true, msg: "시점 저장됨" };
}

export async function resetLine(key) {
  await removeEdit(key);
  setVoiceEdit(key, null);
  return { ok: true, msg: voiceDefault(key) ? "원래 대사로 돌아왔습니다" : "지웠습니다" };
}

// 미리 듣기: 화면 재생과 따로, 이 기기 스피커로 (일시정지 중에도 들린다)
let preview = null;
export function previewLine(key, volume = 1) {
  preview?.pause();
  const e = voiceEdits().find((x) => x.key === key);
  const src = e?.audio ? URL.createObjectURL(new Blob([e.audio], { type: "audio/mpeg" })) : voiceUrl(key);
  if (!src) return Promise.resolve({ ok: false, msg: "음성이 없습니다" });
  preview = new Audio(src);
  preview.volume = Math.max(0, Math.min(1, volume));
  return preview.play().then(() => ({ ok: true, msg: "" }), () => ({ ok: false, msg: "재생하지 못했습니다 (이 기기에서 한 번 눌러 소리를 열어 주세요)" }));
}
export const stopPreview = () => preview?.pause();
