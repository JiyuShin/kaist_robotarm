// 목소리 후보 샘플 만들기 (ElevenLabs)
// 실행: node scripts/voice-samples.mjs            → voice-samples/index.html 에서 비교해 듣기
//       node scripts/voice-samples.mjs Alice,River → 이름으로 후보 지정
// 키: .env.local 의 ELEVENLABS_API_KEY (커밋하지 않는다)
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const OUT = path.join(ROOT, "voice-samples");

// .env.local 에서 키 읽기 (값은 출력하지 않는다)
function readKey() {
  if (process.env.ELEVENLABS_API_KEY) return process.env.ELEVENLABS_API_KEY.trim();
  const f = path.join(ROOT, ".env.local");
  if (!fs.existsSync(f)) return null;
  const m = fs.readFileSync(f, "utf8").match(/^[ \t]*ELEVENLABS_API_KEY[ \t]*=[ \t]*["']?([^"'\r\n]+)/m);
  return m ? m[1].trim() : null;
}
const KEY = readKey();
if (!KEY) {
  console.error("ELEVENLABS_API_KEY 가 없습니다. .env.local 에 ELEVENLABS_API_KEY=... 한 줄을 넣어 주세요.");
  process.exit(1);
}

const MODEL = process.env.VOICE_MODEL || "eleven_multilingual_v2";

// 우리 플로우의 대사 3개: 인사(밝게) · 기다림(차분하게) · 놓친 메모(조심스럽게 권하기)
const LINES = [
  { id: "hello", label: "02 Listening · 인사", text: "Hi, I'm the robot on this board. What shall we talk about today?" },
  { id: "wait", label: "05 Pushed · 기다림", text: "Oh, someone's right below me. I'll wait until the space is clear." },
  { id: "missed", label: "07b Missed · 놓친 메모", text: "'Reading reviews' hasn't been seen in a while. Shall we bring it back?" },
];

// 로봇에 어울릴 만한 차분하고 또렷한 목소리 위주 (계정에 있는 것만 쓴다)
const PREFERRED = ["Alice", "River", "Matilda", "Daniel", "Will", "Laura", "Charlotte", "Brian", "Jessica", "Lily"];
const want = (process.argv[2] || "").split(",").map((s) => s.trim()).filter(Boolean);

const api = (p, init = {}) =>
  fetch(`https://api.elevenlabs.io${p}`, { ...init, headers: { "xi-api-key": KEY, ...(init.headers || {}) } });

async function listVoices() {
  const r = await api("/v1/voices");
  if (!r.ok) throw new Error(`목소리 목록을 못 받았습니다 (${r.status}). 키 권한에 Voices 읽기가 있는지 확인해 주세요.`);
  return (await r.json()).voices || [];
}

async function tts(voiceId, text) {
  const r = await api(`/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "audio/mpeg" },
    body: JSON.stringify({
      text,
      model_id: MODEL,
      voice_settings: { stability: 0.55, similarity_boost: 0.75, style: 0.15, use_speaker_boost: true },
    }),
  });
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
  return Buffer.from(await r.arrayBuffer());
}

const all = await listVoices();
const byName = (n) => all.find((v) => v.name.toLowerCase().split(/[\s-]/)[0] === n.toLowerCase());
let picked = (want.length ? want : PREFERRED).map(byName).filter(Boolean);
if (!want.length) picked = picked.slice(0, 6);
if (!picked.length) picked = all.slice(0, 6);
if (want.length && picked.length < want.length) console.warn("계정에 없는 이름:", want.filter((n) => !byName(n)).join(", "));

fs.mkdirSync(OUT, { recursive: true });
const rows = [];
for (const v of picked) {
  const safe = v.name.replace(/[^\w-]+/g, "_");
  const files = [];
  for (const L of LINES) {
    const file = `${safe}-${L.id}.mp3`;
    try {
      fs.writeFileSync(path.join(OUT, file), await tts(v.voice_id, L.text));
      files.push(file);
      console.log("ok  ", v.name, L.id);
    } catch (e) {
      files.push(null);
      console.log("fail", v.name, L.id, String(e.message).slice(0, 160));
    }
  }
  const lb = v.labels || {};
  rows.push({ name: v.name, id: v.voice_id, desc: [lb.gender, lb.age, lb.accent, lb.description || lb.descriptive, lb.use_case].filter(Boolean).join(" · "), files });
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const html = `<!doctype html><meta charset="utf-8"><title>목소리 후보</title>
<style>
body{font:15px/1.5 -apple-system,system-ui,sans-serif;background:#191c22;color:#eee;margin:32px}
h1{font-weight:500;margin:0 0 4px}p.sub{color:#999;margin:0 0 24px}
table{border-collapse:collapse;width:100%}th,td{padding:12px 10px;border-bottom:1px solid #333;vertical-align:top;text-align:left}
th{font-weight:500;color:#bbb}td.v b{font-size:17px}td.v small{display:block;color:#999}code{color:#8aa;font-size:12px}
audio{width:100%;min-width:200px}.line{color:#aaa;font-size:13px;font-weight:400}
</style>
<h1>목소리 후보</h1><p class="sub">모델 ${esc(MODEL)} · 같은 대사를 목소리별로 비교</p>
<table><tr><th>목소리</th>${LINES.map((L) => `<th>${esc(L.label)}<div class="line">“${esc(L.text)}”</div></th>`).join("")}</tr>
${rows.map((r) => `<tr><td class="v"><b>${esc(r.name)}</b><small>${esc(r.desc)}</small><code>${esc(r.id)}</code></td>${r.files.map((f) => `<td>${f ? `<audio controls preload="none" src="${esc(f)}"></audio>` : "실패"}</td>`).join("")}</tr>`).join("\n")}
</table>`;
fs.writeFileSync(path.join(OUT, "index.html"), html);
console.log("\n→", path.join(OUT, "index.html"));
