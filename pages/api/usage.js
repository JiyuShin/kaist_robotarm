// 리모컨에 보여 줄 ElevenLabs 사용량: GET → { tier, used, limit, left, resetAt }
// 키에 'User' 읽기 권한이 있어야 한다 (ElevenLabs → API Keys → 키 편집 → User: Access). 크레딧은 들지 않는다
export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "GET만 됩니다" });
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) return res.status(200).json({ error: "서버에 ELEVENLABS_API_KEY 가 없습니다" });
  try {
    const r = await fetch("https://api.elevenlabs.io/v1/user/subscription", { headers: { "xi-api-key": apiKey } });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      const code = j?.detail?.status || j?.detail?.code;
      return res.status(200).json({
        error: code === "missing_permissions" ? "ElevenLabs 키에 User 권한을 켜 주세요" : `ElevenLabs ${r.status}`,
      });
    }
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({
      tier: j.tier,
      used: j.character_count,
      limit: j.character_limit,
      left: Math.max(0, (j.character_limit || 0) - (j.character_count || 0)),
      resetAt: j.next_character_count_reset_unix ? j.next_character_count_reset_unix * 1000 : null,
    });
  } catch {
    return res.status(200).json({ error: "ElevenLabs에 연결하지 못했습니다" });
  }
}
