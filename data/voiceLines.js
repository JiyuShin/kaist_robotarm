// ───────── 로봇 대사 (ElevenLabs 음성) ─────────
// 키 = 장면 label (data/slides.js). 한 장면에 두 줄이면 "Done 2"처럼 뒤에 번호.
// 문장을 고친 뒤 `node scripts/voice-lines.mjs` 를 실행하면 바뀐 줄만 다시 만든다 (크레딧 절약).
// 음성 파일: public/voice/<id>.mp3 · 무엇으로 만들었는지: public/voice/manifest.json
export const VOICE = {
  voiceId: "LRIbhY0hH5CweTTmUDjb", // Marie - Friendly & Conversational (Voice Library) · 이전: Misa XlDdozLmuTofIxK4BjPD
  model: "eleven_multilingual_v2",
  settings: { stability: 0.55, similarity_boost: 0.75, style: 0.15, use_speaker_boost: true },
};

export const LINES = {
  Listening: "Hi, I'm the robot on this board. What shall we talk about today?",
  Refine: "What would you like to talk about on this topic? Just say it freely.",
  Notes: "Write your ideas on post-its and stick them on the board. I'll read them as you go.",
  Pushed: "Someone is below me. I'll wait, and move again when the space is clear.",
  Follow: "Now I'm looking at the right side.",
  Missed: "'Reading reviews' hasn't been seen in a while. I brought out three notes that were missed.",
  Group: "Here's one people walked past: 'The day someone said my name right.' Would you like to take it?",
  Direction: "Which note goes in which spot? Tell me, and I'll pick it up and move it.",
  "On hold": "'Time spent getting lost' has been waiting on hold. Is it closer to Waiting can be rest, or Rest on the move?",
  Place: "Looking again, biggest impact first.",
  Placed: "Okay, it goes with Rest on the move.",
  Done: "Done for now. 'Reading reviews' got a second look today.",
  "Done 2": "Waiting for the next group.",
};

// 언제 말할지: 장면 화면이 들어온 뒤 몇 ms (엔진 시계라 일시정지·속도와 함께 움직인다)
// 한 장면 안에서 문구가 바뀌는 곳(.later)은 그 문구가 뜨는 때에 맞춘다
export const AT = {
  Listening: 200,
  Refine: 300,
  Notes: 300,
  Pushed: 300,
  Follow: 300,
  Missed: 8900, // 'Reading reviews' 문장이 뜰 때 (splitAt 8600 + 280)
  Group: 300,
  Direction: 300,
  "On hold": 300, // 두 번째 문장(Is it closer…)은 질문이 뜰 무렵에 나온다
  Place: 5500, // 'Looking again' 문장이 뜰 때 (splitAt 5200 + 280)
  Placed: 300,
  Done: 1000, // 끝음(data/sfx.js done, 1.5초)이 잦아든 뒤에
  "Done 2": 5500, // 'Waiting for the next group' 이 뜰 때
};

// 현장에서 ?panel로 새로 만들 때 한 줄 최대 글자 수 (pages/api/voice.js가 막는다)
export const MAX_CHARS = 240;
// 크레딧 어림: Multilingual v2 · 이 계정에서 실제로 글자당 약 0.4 크레딧
export const CREDIT_PER_CHAR = 0.41;

// 파일 이름: "On hold" → "on-hold", "Done 2" → "done-2"
export const lineId = (key) => key.toLowerCase().replace(/[^a-z0-9]+/g, "-");
