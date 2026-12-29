// 로봇 대사 음성 만들기 (ElevenLabs) — data/voiceLines.js 기준
// 실행: node scripts/voice-lines.mjs --dry   → 만들 줄과 글자 수만 보여 준다 (크레딧 0)
//       node scripts/voice-lines.mjs         → 새로 생겼거나 바뀐 줄만 만든다
// 이미 같은 문장·목소리·설정으로 만든 줄은 건너뛴다 (public/voice/manifest.json 으로 비교)
// 키: .env.local 의 ELEVENLABS_API_KEY (값은 출력하지 않는다)
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { VOICE, LINES, lineId } from "../data/voiceLines.js";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const OUT = path.join(ROOT, "public", "voice");
const MANIFEST = path.join(OUT, "manifest.json");
const DRY = process.argv.includes("--dry");

const sig = (text) =>
  crypto.createHash("sha1").update(JSON.stringify([text, VOICE.voiceId, VOICE.model, VOICE.settings])).digest("hex").slice(0, 12);

fs.mkdirSync(OUT, { recursive: true });
const manifest = fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, "utf8")) : {};

const todo = Object.entries(LINES).filter(([key, text]) => {
  const id = lineId(key);
  return !(manifest[key]?.sig === sig(text) && fs.existsSync(path.join(OUT, id + ".mp3")));
});

const chars = todo.reduce((n, [, t]) => n + t.length, 0);
console.log(`만들 줄 ${todo.length}개 / 전체 ${Object.keys(LINES).length}개 · ${chars}자`);
for (const [key, text] of todo) console.log(`  ${key.padEnd(10)} ${text.length}자  ${text}`);
if (DRY || !todo.length) process.exit(0);

function readKey() {
  if (process.env.ELEVENLABS_API_KEY) return process.env.ELEVENLABS_API_KEY.trim();
  const f = path.join(ROOT, ".env.local");
  if (!fs.existsSync(f)) return null;
  const m = fs.readFileSync(f, "utf8").match(/^[ \t]*ELEVENLABS_API_KEY[ \t]*=[ \t]*["']?([^"'\r\n]+)/m);
  return m ? m[1].trim() : null;
}
const KEY = readKey();
if (!KEY) {
  console.error("ELEVENLABS_API_KEY 가 없습니다. .env.local 에 넣어 주세요.");
  process.exit(1);
}

let cost = 0;
for (const [key, text] of todo) {
  const id = lineId(key);
  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${VOICE.voiceId}?output_format=mp3_44100_128`,
    {
      method: "POST",
      headers: { "xi-api-key": KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ text, model_id: VOICE.model, voice_settings: VOICE.settings }),
    },
  );
  if (!res.ok) {
    console.error(`실패 ${key}: ${res.status} ${(await res.text()).slice(0, 300)}`);
    break; // 한 번 실패하면 멈춘다 (크레딧 낭비 방지)
  }
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(path.join(OUT, id + ".mp3"), buf);
  const c = Number(res.headers.get("character-cost") || 0);
  cost += c;
  // 길이(ms): 128kbps 고정이라 파일 크기로 잰다 (화면이 말 끝날 때까지 기다리는 데 쓴다. 재생할 때는 실제 길이로 다시 잰다)
  manifest[key] = { id, sig: sig(text), text, ms: Math.round((buf.length * 8) / 128) };
  fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + "\n");
  console.log(`ok   ${key.padEnd(10)} ${c} 크레딧`);
}
console.log(`합계 ${cost} 크레딧`);
