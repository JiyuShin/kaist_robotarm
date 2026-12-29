// 효과음 만들기 (ElevenLabs Sound Effects) — data/sfx.js 기준
// 실행: node scripts/sfx.mjs --dry   → 만들 것과 예상 크레딧만 (크레딧 0)
//       node scripts/sfx.mjs         → 새로 생겼거나 바뀐 것만 만든다 (1초에 약 10~40 크레딧: Starter에서 실제 1초 10)
// 키: .env.local 의 ELEVENLABS_API_KEY (값은 출력하지 않는다)
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { SFX, SFX_MODEL } from "../data/sfx.js";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const OUT = path.join(ROOT, "public", "sfx");
const MANIFEST = path.join(OUT, "manifest.json");
const DRY = process.argv.includes("--dry");

const sig = (s) => crypto.createHash("sha1").update(JSON.stringify([s.prompt, s.seconds, SFX_MODEL])).digest("hex").slice(0, 12);
fs.mkdirSync(OUT, { recursive: true });
const manifest = fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, "utf8")) : {};
const todo = Object.entries(SFX).filter(([name, s]) => !(manifest[name]?.sig === sig(s) && fs.existsSync(path.join(OUT, name + ".mp3"))));
console.log(`만들 효과음 ${todo.length}개 · 예상 약 ${Math.round(todo.reduce((n, [, s]) => n + s.seconds * 10, 0))} 크레딧`);
for (const [name, s] of todo) console.log(`  ${name.padEnd(6)} ${s.seconds}초  ${s.prompt}`);
if (DRY || !todo.length) process.exit(0);

function readKey() {
  if (process.env.ELEVENLABS_API_KEY) return process.env.ELEVENLABS_API_KEY.trim();
  const f = path.join(ROOT, ".env.local");
  if (!fs.existsSync(f)) return null;
  const m = fs.readFileSync(f, "utf8").match(/^[ \t]*ELEVENLABS_API_KEY[ \t]*=[ \t]*["']?([^"'\r\n]+)/m);
  return m ? m[1].trim() : null;
}
const KEY = readKey();
if (!KEY) { console.error("ELEVENLABS_API_KEY 가 없습니다."); process.exit(1); }

let cost = 0;
for (const [name, s] of todo) {
  const res = await fetch("https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128", {
    method: "POST",
    headers: { "xi-api-key": KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ text: s.prompt, duration_seconds: s.seconds, prompt_influence: 0.5, model_id: SFX_MODEL }),
  });
  if (!res.ok) { console.error(`실패 ${name}: ${res.status} ${(await res.text()).slice(0, 300)}`); break; }
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(path.join(OUT, name + ".mp3"), buf);
  const c = Number(res.headers.get("character-cost") || 0);
  cost += c;
  manifest[name] = { sig: sig(s), prompt: s.prompt, seconds: s.seconds };
  fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + "\n");
  console.log(`ok   ${name.padEnd(6)} ${c || "?"} 크레딧`);
}
console.log(`합계 ${cost} 크레딧`);
