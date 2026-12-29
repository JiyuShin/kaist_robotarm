// ───────── 리모컨 연결 (Supabase Realtime Broadcast) ─────────
// PC 화면(/?room=…)과 폰 리모컨(/control?room=…)이 같은 room 이름의 채널에서 메시지를 주고받는다
// DB는 쓰지 않는다. 메시지는 저장되지 않고, 같은 방에 지금 접속한 기기끼리만 오간다
// supabase-js는 room이 있을 때만 불러온다 (전시 화면 번들을 가볍게)

// Supabase 대시보드의 사용량 페이지 (프로젝트 주소에서 프로젝트 id를 읽는다)
export const supabaseUsageUrl = () => {
  try { return `https://supabase.com/dashboard/project/${new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname.split(".")[0]}/usage`; } catch { return "https://supabase.com/dashboard"; }
};

export const remoteConfigured = () => !!(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

// 방 이름: 영문·숫자·-_ 만, 4~40자 (링크를 아는 사람만 들어온다)
export const cleanRoom = (r) => (typeof r === "string" && /^[A-Za-z0-9_-]{4,40}$/.test(r) ? r : null);
export const newRoom = () => {
  const a = "abcdefghjkmnpqrstuvwxyz23456789";
  const b = crypto.getRandomValues(new Uint8Array(10));
  return [...b].map((x) => a[x % a.length]).join("");
};

/**
 * role: "screen"(PC 화면) | "control"(리모컨)
 * onMessage(event, payload) · onPeers({ screen, control }) · onStatus("connecting"|"live"|"closed"|"error")
 */
export async function joinRoom(room, role, { onMessage, onPeers, onStatus } = {}) {
  const { createClient } = await import("@supabase/supabase-js");
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    realtime: { params: { eventsPerSecond: 20 } },
  });
  const me = `${role}-${Math.random().toString(36).slice(2, 8)}`;
  const ch = sb.channel(`robot-remote:${room}`, { config: { broadcast: { self: false }, presence: { key: me } } });

  // 이 연결에서 주고받은 메시지 수 (Supabase 무료 한도: 월 200만 개. 정확한 사용량은 대시보드)
  const stats = { sent: 0, recv: 0, since: Date.now() };
  ch.on("broadcast", { event: "m" }, ({ payload }) => { stats.recv++; onMessage?.(payload?.e, payload?.d); });
  ch.on("presence", { event: "sync" }, () => {
    const st = ch.presenceState();
    const peers = { screen: 0, control: 0 };
    for (const k of Object.keys(st)) {
      if (k === me) continue;
      const r = st[k]?.[0]?.role;
      if (r in peers) peers[r]++;
    }
    onPeers?.(peers);
  });
  onStatus?.("connecting");
  ch.subscribe((status) => {
    if (status === "SUBSCRIBED") { ch.track({ role }); onStatus?.("live"); }
    else if (status === "CLOSED") onStatus?.("closed");
    else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") onStatus?.("error");
  });

  return {
    send: (e, d) => { stats.sent++; return ch.send({ type: "broadcast", event: "m", payload: { e, d } }).catch(() => {}); },
    stats: () => ({ ...stats }),
    close: () => { sb.removeChannel(ch); },
  };
}
