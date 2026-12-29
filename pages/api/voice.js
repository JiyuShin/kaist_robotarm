// 현장에서 고친 대사를 음성으로 만든다 (?panel의 '만들기'). POST { key, text } → audio/mpeg
// ElevenLabs 키는 서버(Vercel 환경변수 ELEVENLABS_API_KEY)에만 있고 화면 코드에는 들어가지 않는다
// 암호 없이 열려 있으므로: 같은 사이트에서 온 요청만, 장면 대사 키만, 문장 길이 제한 (크레딧 보호)
import { SLIDES } from "@/data/slides";
import { VOICE, MAX_CHARS } from "@/data/voiceLines";

export const config = { maxDuration: 30, api: { bodyParser: { sizeLimit: "4kb" } } };

// "Done" · "Done 2" 처럼 장면 이름(+ 번호)만 받는다
const LABELS = new Set(SLIDES.map((s) => s.label));
const validKey = (k) => typeof k === "string" && (LABELS.has(k) || (/ \d+$/.test(k) && LABELS.has(k.replace(/ \d+$/, ""))));

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST만 됩니다" });

  // 다른 사이트에서 이 주소를 불러 크레딧을 쓰지 못하게: Origin이 있으면 이 사이트 주소와 같아야 한다
  const origin = req.headers.origin;
  if (origin) {
    let host = "";
    try { host = new URL(origin).host; } catch {}
    if (host !== req.headers.host) return res.status(403).json({ error: "다른 사이트에서 온 요청입니다" });
  }

  const key = req.body?.key;
  const text = typeof req.body?.text === "string" ? req.body.text.replace(/\s+/g, " ").trim() : "";
  if (!validKey(key)) return res.status(400).json({ error: "알 수 없는 장면입니다" });
  if (!text) return res.status(400).json({ error: "문장이 비어 있습니다" });
  if (text.length > MAX_CHARS) return res.status(400).json({ error: `문장이 너무 깁니다 (${MAX_CHARS}자까지)` });

  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) return res.status(500).json({ error: "서버에 ELEVENLABS_API_KEY 가 없습니다 (Vercel 환경변수)" });

  try {
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE.voiceId}?output_format=mp3_44100_128`, {
      method: "POST",
      headers: { "xi-api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({ text, model_id: VOICE.model, voice_settings: VOICE.settings }),
    });
    if (!r.ok) {
      let msg = `ElevenLabs ${r.status}`;
      try { const j = await r.json(); msg += ": " + (j.detail?.message || j.detail?.status || JSON.stringify(j.detail || j)); } catch {}
      return res.status(502).json({ error: msg });
    }
    const buf = Buffer.from(await r.arrayBuffer());
    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Credit-Cost", r.headers.get("character-cost") || "");
    res.setHeader("X-Voice-Id", VOICE.voiceId);
    res.setHeader("X-Voice-Model", VOICE.model);
    return res.status(200).send(buf);
  } catch (e) {
    return res.status(502).json({ error: "ElevenLabs에 연결하지 못했습니다" });
  }
}
