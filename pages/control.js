import Head from "next/head";
import { useEffect, useRef, useState } from "react";
import { cleanRoom, joinRoom, newRoom, remoteConfigured } from "@/lib/remote";
import LineCard from "@/components/LineCard";

// ───────── 폰 리모컨: /control?room=… ─────────
// PC에서 /?room=… 로 연 화면을 조종한다 (재생·장면·속도·소리·볼륨·대사 고치기). 연결은 lib/remote.js (Supabase Realtime)
// 대사 만들기는 PC가 한다: 폰은 문장만 보내고, 음성은 PC에 저장되어 PC 스피커로 나온다
const SPEEDS = [0.5, 1, 1.5, 2];

export default function Control() {
  const [room, setRoom] = useState(undefined);
  useEffect(() => { setRoom(cleanRoom(new URLSearchParams(location.search).get("room"))); }, []);
  return (
    <>
      <Head>
        <title>Robot Arm · Remote</title>
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content="#111318" />
        <link rel="icon" type="image/png" sizes="32x32" href="/icons/favicon-32.png" />
        {[400, 500].map((w) => (
          <link key={w} rel="preload" href={`/fonts/WantedSans-${w}.woff2`} as="font" type="font/woff2" crossOrigin="anonymous" />
        ))}
      </Head>
      <main className="ctl">
        {room === undefined ? null : !remoteConfigured() ? (
          <p className="ctl-note bad">Supabase 환경변수(NEXT_PUBLIC_SUPABASE_URL · NEXT_PUBLIC_SUPABASE_ANON_KEY)가 없습니다.</p>
        ) : room ? <Remote room={room} /> : <Pair />}
      </main>
    </>
  );
}

// 첫 화면: PC 화면의 QR을 찍어 들어오는 것이 기본. QR이 안 되면 방 이름을 넣거나, 여기서 방을 만들어 PC 링크를 연다
function Pair() {
  const [origin, setOrigin] = useState("");
  const [typed, setTyped] = useState("");
  const [made, setMade] = useState("");
  const [copied, setCopied] = useState("");
  useEffect(() => setOrigin(location.origin), []);
  const copy = (t) => { navigator.clipboard?.writeText(t).then(() => { setCopied(t); setTimeout(() => setCopied(""), 1600); }, () => {}); };
  const pcStart = `${origin}/?remote`;
  const pcRoom = made ? `${origin}/?room=${made}` : "";
  const host = origin.replace(/^https?:\/\//, "");
  return (
    <section className="ctl-pair">
      <div className="ctl-hero">
        <i className="ctl-orb" aria-hidden="true" />
        <p className="ctl-k">Robot Arm Display</p>
        <h1>리모컨</h1>
        <p className="ctl-lead">PC 화면에 뜬 <b>QR 코드를 폰 카메라로 찍으면</b> 바로 연결됩니다.</p>
      </div>

      <ol className="ctl-flow">
        <li>
          <span className="ctl-num">1</span>
          <div>
            <b>PC에서 이 주소를 엽니다</b>
            <button type="button" className="ctl-url" onClick={() => copy(pcStart)}>
              <span>{host}/?remote</span><em>{copied === pcStart ? "복사됨" : "복사"}</em>
            </button>
          </div>
        </li>
        <li>
          <span className="ctl-num">2</span>
          <div><b>PC 화면의 QR을 폰으로 찍습니다</b><span>이 페이지가 아니라 폰 기본 카메라로 찍으면 됩니다.</span></div>
        </li>
        <li>
          <span className="ctl-num">3</span>
          <div><b>PC에서 ‘시작하기’를 누릅니다</b><span>그 클릭으로 PC 소리가 켜지고, 이후는 폰에서 조종합니다.</span></div>
        </li>
      </ol>

      <div className="ctl-card ctl-join">
        <span className="ctl-k">QR이 안 되면 · 방 이름으로 들어가기</span>
        <div className="ctl-row">
          <input value={typed} onChange={(e) => setTyped(e.target.value.trim())} placeholder="PC 화면 아래의 방 이름" autoCapitalize="off" autoCorrect="off" spellCheck={false} />
          <button type="button" className="pri" disabled={!cleanRoom(typed)} onClick={() => location.assign(`/control?room=${typed}`)}>들어가기</button>
        </div>
      </div>

      <details className="ctl-more" onToggle={(e) => { if (e.currentTarget.open && !made) setMade(newRoom()); }}>
        <summary>이 폰에서 방 만들기</summary>
        {made ? (
          <div className="ctl-card">
            <span className="ctl-k">PC에서 열 링크</span>
            <code className="ctl-link">{pcRoom}</code>
            <div className="ctl-row">
              <button type="button" onClick={() => copy(pcRoom)}>{copied === pcRoom ? "복사됨" : "복사"}</button>
              <button type="button" className="pri" onClick={() => location.assign(`/control?room=${made}`)}>리모컨 열기</button>
            </div>
          </div>
        ) : null}
      </details>
    </section>
  );
}

function Remote({ room }) {
  const [st, setSt] = useState(null);         // PC가 보낸 상태
  const [conn, setConn] = useState("connecting");
  const [pc, setPc] = useState(0);            // 접속한 PC 화면 수
  const [msgs, setMsgs] = useState({});
  const [busy, setBusy] = useState({});
  const [extra, setExtra] = useState([]);
  const [vol, setVol] = useState(null);       // 슬라이더를 움직이는 동안의 값
  const link = useRef(null);
  const recv = useRef(0);
  const barRef = useRef(null);

  useEffect(() => {
    let alive = true;
    joinRoom(room, "control", {
      onStatus: setConn,
      onPeers: (p) => { setPc(p.screen); if (p.screen) link.current?.send("hello"); },
      onMessage: (e, d) => {
        if (e === "state") { recv.current = performance.now(); setSt(d); }
        if (e === "line:result") {
          if (d.key) setMsgs((m) => ({ ...m, [d.key]: d.msg }));
          else setMsgs((m) => ({ ...m, _: d.msg }));
          if (d.key) setBusy((b) => ({ ...b, [d.key]: !!d.busy }));
        }
      },
    }).then((l) => { if (alive) { link.current = l; l.send("hello"); } else l.close(); });
    return () => { alive = false; link.current?.close(); };
  }, [room]);

  // 장면이 바뀌면 그 장면에서 추가하던 줄·메시지를 비운다
  const label = st?.label;
  useEffect(() => { setExtra([]); setMsgs({}); setBusy({}); }, [label]);

  // 진행 막대: 마지막으로 받은 상태에서 흐른 만큼 폰에서 이어 그린다
  useEffect(() => {
    let raf = 0;
    const draw = () => {
      if (barRef.current && st) {
        const run = st.playing && !st.paused ? (performance.now() - recv.current) * st.speed : 0;
        barRef.current.style.transform = `scaleX(${Math.min(1, Math.max(0, (st.age + run) / st.dwell))})`;
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [st]);

  const send = (e, d) => link.current?.send(e, d);
  const volT = useRef(0);
  const sendVol = (v) => {
    setVol(v);
    clearTimeout(volT.current);
    volT.current = setTimeout(() => send("volume", { v }), 60);
  };

  const online = conn === "live" && pc > 0 && st;
  const pos = st ? st.steps.findIndex((x) => x.i === st.i) : -1;
  const lines = st ? [...st.lines, ...extra.filter((k) => !st.lines.some((l) => l.key === k)).map((k) => ({ key: k, text: "", def: "", at: 300, ms: 0, edited: false, audio: false }))] : [];
  const addKey = () => {
    const keys = lines.map((l) => l.key);
    let k = label, n = 2;
    if (keys.includes(k)) { while (keys.includes(`${label} ${n}`)) n++; k = `${label} ${n}`; }
    setExtra((x) => [...x, k]);
  };
  const lineMsg = (key, msg) => setMsgs((m) => ({ ...m, [key]: msg }));

  return (
    <>
      <header className="ctl-head">
        <span className={online ? "ctl-dot on" : conn === "error" ? "ctl-dot bad" : "ctl-dot"} />
        <span>{conn === "error" ? "연결 실패" : conn !== "live" ? "연결 중…" : pc ? "PC 연결됨" : "PC 기다리는 중"}</span>
        <span className="ctl-room">방 {room}</span>
      </header>

      {conn === "live" && !pc ? (
        <div className="ctl-card ctl-wait">
          <i className="ctl-orb sm" aria-hidden="true" />
          <b>PC 화면을 기다리는 중</b>
          <span>PC에서 아래 주소를 열면 자동으로 연결됩니다.</span>
          <code className="ctl-link">{typeof location !== "undefined" ? `${location.origin}/?room=${room}` : ""}</code>
        </div>
      ) : null}
      {online && !st.begun ? <p className="ctl-note warn">PC 화면에서 <b>‘시작하기’</b>를 눌러 주세요. 그 클릭으로 PC 소리가 켜집니다.</p>
        : online && !st.unlocked && !st.muted ? <p className="ctl-note warn">PC 화면을 한 번 클릭해야 소리가 나옵니다.</p> : null}

      {online ? (
        <>
          <section className="ctl-card ctl-now">
            <div className="ctl-now-t">
              <span className="ctl-n">{pos + 1}<i> / {st.steps.length}</i></span>
              <b>{st.label}</b>
              {st.status ? <span className="ctl-st">{st.status}</span> : null}
              {st.speaking ? <span className="ctl-say">말하는 중</span> : null}
            </div>
            <div className="ctl-bar"><i ref={barRef} /></div>
            <div className="ctl-tr">
              <button type="button" onClick={() => send("prev")} disabled={pos <= 0} aria-label="이전">◀︎◀︎</button>
              <button type="button" className="ctl-play" onClick={() => send(st.playing ? "pause" : "play")} aria-label={st.playing ? "일시정지" : "재생"}>{st.playing ? "❚❚" : "▶︎"}</button>
              <button type="button" onClick={() => send("next")} disabled={pos >= st.steps.length - 1} aria-label="다음">▶︎▶︎</button>
              <button type="button" className="ctl-again" onClick={() => send("go", { i: st.i })}>이 장면 다시</button>
            </div>
          </section>

          <section className="ctl-steps">
            {st.steps.map((x) => (
              <button type="button" key={x.i} aria-current={x.i === st.i ? "step" : undefined} className={x.part === 1 ? "p1" : undefined} onClick={() => send("go", { i: x.i })}>{x.label}</button>
            ))}
          </section>

          <section className="ctl-card ctl-opts">
            <div className="ctl-opt">
              <span className="ctl-k">속도</span>
              <div className="ctl-seg">
                {SPEEDS.map((v) => <button type="button" key={v} aria-pressed={st.speed === v} onClick={() => send("speed", { v })}>{v}×</button>)}
              </div>
            </div>
            <div className="ctl-opt">
              <span className="ctl-k">소리</span>
              <button type="button" className={st.muted ? "ctl-sw" : "ctl-sw on"} aria-pressed={!st.muted} onClick={() => send("mute", { v: !st.muted })}>{st.muted ? "꺼짐" : "켜짐"}</button>
              <input
                type="range" min="0" max="1" step="0.05" aria-label="볼륨"
                value={vol ?? st.volume} disabled={st.muted}
                onChange={(e) => sendVol(Number(e.target.value))}
                onPointerUp={() => setTimeout(() => setVol(null), 400)} onTouchEnd={() => setTimeout(() => setVol(null), 400)}
              />
              <span className="ctl-vol">{Math.round((vol ?? st.volume) * 100)}</span>
            </div>
          </section>

          <section className="ctl-lines">
            <h2>대사 · {st.label}</h2>
            <div className="vl">
              {lines.length ? lines.map((l) => (
                <LineCard
                  key={l.key}
                  line={l}
                  busy={!!busy[l.key]}
                  msg={msgs[l.key]}
                  onMake={(text, at) => { setBusy((b) => ({ ...b, [l.key]: true })); lineMsg(l.key, "PC로 보내는 중…"); send("line:make", { key: l.key, text, at }); }}
                  onAt={(at) => send("line:at", { key: l.key, at })}
                  onReset={() => { send("line:reset", { key: l.key }); if (!l.def) setExtra((x) => x.filter((e) => e !== l.key)); }}
                  onListen={() => send("line:listen", { key: l.key })}
                />
              )) : <p className="vl-empty">이 장면에는 대사가 없습니다.</p>}
              <button type="button" className="vl-add" onClick={addKey}>+ 대사 추가</button>
            </div>
            <p className="ctl-note small">듣기·만들기 소리는 PC 스피커로 나옵니다. 고친 대사는 PC 브라우저에 저장됩니다.</p>
            <div className="ctl-row">
              <span className="ctl-k">PC에 고친 대사 {st.edits}개{msgs._ ? ` · ${msgs._}` : ""}</span>
              <button type="button" disabled={!st.edits} onClick={() => send("export")}>PC에서 내보내기</button>
            </div>
          </section>
        </>
      ) : null}
    </>
  );
}
