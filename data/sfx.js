// ───────── 효과음 (ElevenLabs Sound Effects) ─────────
// 문장(prompt)이나 길이를 고친 뒤 `node scripts/sfx.mjs` → 바뀐 것만 다시 만든다 (이 계정 실제: 1초에 약 10 크레딧)
// 파일: public/sfx/<name>.mp3 · 무엇으로 만들었는지: public/sfx/manifest.json
export const SFX = {
  // 사람이 다가와 Waiting → Listening으로 넘어갈 때 (지평선이 밝아지는 순간)
  start: {
    seconds: 1,
    prompt: "Soft warm interface start chime, gentle two-note rising bell with a light airy synth shimmer, clean, minimal, friendly, short tail",
  },
  // Done 화면이 들어올 때 (오늘 정리를 마치며)
  done: {
    seconds: 1.5,
    prompt: "Soft calm interface completion chime, gentle descending three-note glass bell over a warm pad, peaceful, minimal, friendly, short tail",
  },
};
export const SFX_MODEL = "eleven_text_to_sound_v2";
// 화면에서의 크기 (대사보다 작게)
export const SFX_GAIN = 0.55;
