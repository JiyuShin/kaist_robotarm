// 현장에서 고친 대사를 프로젝트에 반영 (크레딧 0)
// 실행: node scripts/voice-import.mjs ~/Downloads/voice-edits-….json
// ?panel → 대사 → '내보내기'로 받은 파일을 읽어서
//   public/voice/<id>.mp3 를 바꾸고, public/voice/manifest.json 과 data/voiceLines.js(LINES·AT)를 고친다
// 그 뒤 커밋·배포하면 모든 기기에서 고친 대사가 기본이 된다
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { VOICE, lineId } from "../data/voiceLines.js";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const OUT = path.join(ROOT, "public", "voice");
const MANIFEST = path.join(OUT, "manifest.json");
const LINES_FILE = path.join(ROOT, "data", "voiceLines.js");

const file = process.argv[2];
if (!file || !fs.existsSync(file)) {
  console.error("내보낸 파일 경로를 주세요: node scripts/voice-import.mjs <voice-edits-….json>");
  process.exit(1);
}
const { lines = [] } = JSON.parse(fs.readFileSync(file, "utf8"));
const manifest = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
let src = fs.readFileSync(LINES_FILE, "utf8");

const sig = (text, voiceId, model) =>
  crypto.createHash("sha1").update(JSON.stringify([text, voiceId, model, VOICE.settings])).digest("hex").slice(0, 12);
const keyLit = (k) => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k));

// export const NAME = { … }; 안에서 key 한 줄을 바꾸거나, 없으면 끝에 넣는다
function setEntry(block, key, valueLit) {
  const start = src.indexOf(`export const ${block} = {`);
  const end = src.indexOf("\n};", start);
  if (start < 0 || end < 0) throw new Error(`${block} 를 찾지 못했습니다`);
  const body = src.slice(start, end);
  const esc = keyLit(key).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // 값은 "문자열"(안의 쉼표 포함) 또는 숫자
  const re = new RegExp(`^(  ${esc}: )(?:"(?:[^"\\\\]|\\\\.)*"|[\\d.]+),((?: //.*)?)$`, "m");
  const next = re.test(body) ? body.replace(re, (_, a, c) => `${a}${valueLit},${c}`) : `${body}\n  ${keyLit(key)}: ${valueLit},`;
  src = src.slice(0, start) + next + src.slice(end);
}

let n = 0;
for (const e of lines) {
  if (!e?.key) continue;
  if (e.audio) {
    if (e.voiceId && e.voiceId !== VOICE.voiceId) console.warn(`주의 ${e.key}: 다른 목소리(${e.voiceId})로 만든 음성입니다`);
    const id = lineId(e.key);
    const buf = Buffer.from(e.audio, "base64");
    fs.writeFileSync(path.join(OUT, id + ".mp3"), buf);
    manifest[e.key] = { id, sig: sig(e.text, e.voiceId || VOICE.voiceId, e.model || VOICE.model), text: e.text, ms: e.ms || Math.round((buf.length * 8) / 128) };
    setEntry("LINES", e.key, JSON.stringify(e.text));
  }
  if (Number.isFinite(e.at)) setEntry("AT", e.key, String(e.at));
  console.log(`ok   ${e.key.padEnd(10)} ${e.audio ? "음성+문장" : "시점만"}${Number.isFinite(e.at) ? ` · ${e.at}ms` : ""}  ${e.text ?? ""}`);
  n++;
}
fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + "\n");
fs.writeFileSync(LINES_FILE, src);
console.log(`${n}줄 반영 (크레딧 0). 이제 커밋·배포하면 됩니다. 패널의 '원래대로'로 이 기기의 고친 기록을 지워도 됩니다.`);
