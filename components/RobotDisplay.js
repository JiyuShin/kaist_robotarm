import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/router";
import { SLIDES } from "@/data/slides";
import { mountRobotDisplay, readDwell } from "@/lib/robotDisplay";
import { cleanRoom, joinRoom, newRoom, remoteConfigured } from "@/lib/remote";
import RemoteStart from "@/components/RemoteStart";
import { onVoiceEdits, voiceEdits } from "@/lib/robotVoice";
import { exportEdits } from "@/lib/voiceStore";
import { lineInfo, generateLine, setLineAt, resetLine, previewLine } from "@/lib/voiceEdit";

// 전체 속도: 1 = 기본, 0.8 = 20% 느리게, 1.2 = 20% 빠르게. 장면 시간·대기·화면 애니메이션·배경이 함께 바뀐다
// (?panel의 속도 버튼은 이 값에서 시작해 그때그때 바꾸는 것)
const SPEED = 1;

// ?panel 일 때만 불러온다 (three.js가 전시 화면 번들에 섞이지 않게)
const ScenarioPanel = dynamic(() => import("@/components/ScenarioPanel"), { ssr: false });

function nextLive(i) {
  for (let n = i + 1; n < SLIDES.length; n++) if (!SLIDES[n].off) return n;
  return -1;
}
function prevLive(i) {
  for (let n = i - 1; n >= 0; n--) if (!SLIDES[n].off) return n;
  return -1;
}
function dwellOf(s, engine) {
  let ms = 4200;
  if (s.splitAt) ms = Math.max(ms, s.splitAt + 2200);
  if (s.playFor) ms = Math.max(ms, s.playFor);
  if (s.count) ms = Math.max(ms, readDwell(s));
  // 목소리: Listening은 인사를 다 말한 만큼 뒤로 밀리고, 어느 장면이든 마지막 대사가 끝나기 전에는 넘어가지 않는다
  if (engine) {
    const i = SLIDES.indexOf(s);
    ms = Math.max(ms + engine.lead(i), engine.voiceHold(i));
  }
  return ms;
}

function StepNav({ now, playing, onGo, onPlay }) {
  const btn = (s, i) => (
    <button
      key={i}
      className={i < now ? "done" : undefined}
      aria-current={i === now ? "step" : undefined}
      title={s.label}
      onClick={() => onGo(i)}
    >
      {s.label}
    </button>
  );
  return (
    <nav className="steps" aria-label="Situations">
      <button type="button" className={playing ? "play on" : "play"} aria-label={playing ? "Pause" : "Play"} aria-pressed={playing} onClick={onPlay}><i /></button>
      <div className="part">{SLIDES.map((s, i) => (s.part === 1 && !s.off ? btn(s, i) : null))}</div>
      <div className="part">{SLIDES.map((s, i) => (s.part === 2 && !s.off ? btn(s, i) : null))}</div>
    </nav>
  );
}

export default function RobotDisplay() {
  const canvasRef = useRef(null);
  const layerRef = useRef(null);
  const statusRef = useRef(null);
  const hintRef = useRef(null);
  const listenRef = useRef(null);
  const engineRef = useRef(null);
  const playRef = useRef(false);
  const nowRef = useRef(0);   // 개발 중 코드 수정으로 엔진이 다시 붙어도 보던 장면에서 이어 가도록
  const [now, setNow] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);   // 일시정지: 지금 화면 그대로 멈춰 있다
  const [engine, setEngine] = useState(null);
  const [panel, setPanel] = useState(false);
  const [speed, setSpeed] = useState(SPEED);
  // 재생 방식: all = 처음부터 끝 장면까지 이어서 / single = 한 장면만 틀고 그 장면 끝에서 멈춘다
  const [mode, setMode] = useState("all");
  const [seekN, setSeekN] = useState(0);   // 탐색이 끝날 때마다 늘어난다 (남은 재생 시간을 다시 잰다)
  const [room, setRoom] = useState(null);   // ?room=… : 폰 리모컨(/control?room=…)과 연결
  const [remote, setRemote] = useState({ status: "connecting", phones: 0 });
  const [begun, setBegun] = useState(false);   // 시작 창에서 '시작하기'를 눌렀다 (이 클릭으로 소리가 열린다)

  const router = useRouter();
  useEffect(() => {
    if (!router.isReady) return;   // Next가 첫 로딩 직후 주소를 다시 쓰므로, 그 뒤에 읽고 바꾼다
    const q = new URLSearchParams(location.search);
    setPanel(q.has("panel"));
    // ?remote: 새 방을 만들어 주소를 ?room=… 으로 바꾼다 (새로고침해도 같은 방)
    let r = cleanRoom(q.get("room"));
    if (!r && q.has("remote")) {
      r = newRoom();
      const { remote: _, ...rest } = router.query;
      router.replace({ pathname: router.pathname, query: { ...rest, room: r } }, undefined, { shallow: true });
    }
    setRoom(r);
  }, [router.isReady]);

  useEffect(() => {
    let engine = null, cancelled = false;
    // 캡슐 폭을 글자 크기로 재기 때문에 폰트가 준비된 뒤 시작한다
    Promise.all([300, 400, 500].map((w) => document.fonts.load(`${w} 16px "Wanted Sans"`)))
      .catch(() => {})
      .then(() => {
        if (cancelled) return;
        engine = mountRobotDisplay({
          canvas: canvasRef.current,
          layer: layerRef.current,
          status: statusRef.current,
          hint: hintRef.current,
          listen: listenRef.current,
          start: nowRef.current,
          muted: new URLSearchParams(location.search).has("mute"),   // ?mute: 목소리 없이 시작 (리모컨·패널에서 켤 수 있다)
          onStep: (i) => { nowRef.current = i; setNow(i); },
          onSeek: () => setSeekN((n) => n + 1),
          onEnter: () => setSeekN((n) => n + 1),   // 장면 화면이 실제로 들어온 순간부터 머무는 시간을 다시 잰다
        });
        engineRef.current = engine;
        setEngine(engine);
      });
    return () => {
      cancelled = true;
      engine?.destroy();
    };
  }, []);

  // 재생속도: 엔진의 시계·대기·화면 애니메이션이 함께 빨라지거나 느려진다
  useEffect(() => { engine?.setSpeed(speed); }, [engine, speed]);
  // 멈춤과 '장면 안에서 다음 단계로 스스로 넘어가기'(재생 중일 때만)를 엔진에 알린다
  useEffect(() => { engine?.setPaused(paused); }, [engine, paused]);
  useEffect(() => { engine?.setAuto(playing && mode === "all"); }, [engine, playing, mode]);

  // 상단 단계 바: 지금 단계의 막대가 장면 진행만큼 채워진다 (엔진 시계 기준이라 일시정지하면 그 자리에서 선다)
  useEffect(() => {
    if (!engine) return;
    let raf = 0;
    const draw = () => {
      const btn = document.querySelector(".steps [aria-current=step]");
      if (btn) {
        const { i, age } = engine.scene();
        const p = Math.min(1, Math.max(0, age / dwellOf(SLIDES[i], engine)));
        btn.style.setProperty("--p", p.toFixed(4));
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [engine]);

  // 재생: 지금 장면이 끝난 뒤 다음 장면으로, 마지막까지 이어진다
  // 머무는 시간은 엔진 시계 기준이라, 도중에 속도를 바꾸면 남은 시간만 새 속도로 다시 잰다
  useEffect(() => {
    if (!playing) return;
    const next = nextLive(now);
    const age = engineRef.current?.scene().age ?? 0;
    const id = setTimeout(() => {
      if (!playRef.current) return;
      // 한 장면 모드이거나 마지막 장면이면 여기서 멈춘다 (화면은 장면 끝 모습 그대로)
      if (mode === "single" || next < 0) { playRef.current = false; setPlaying(false); return; }
      engineRef.current?.go(next);
    }, Math.max(0, dwellOf(SLIDES[now], engineRef.current) - age) / speed);
    return () => clearTimeout(id);
  }, [playing, now, speed, mode, seekN]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      if (e.target.closest?.("input, textarea")) return;
      playRef.current = false;
      setPlaying(false);
      engineRef.current?.setPaused(false);   // 화살표로 옮기면 멈춤도 풀고 그 장면을 보여 준다
      setPaused(false);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  const stopPlay = () => { playRef.current = false; setPlaying(false); };
  const unpause = () => { engineRef.current?.setPaused(false); setPaused(false); };
  // 재생 ↔ 일시정지: 일시정지하면 지금 화면 그대로 멈추고, 다시 누르면 멈춘 지점부터 이어서 끝까지 재생한다
  const togglePlay = () => {
    const engine = engineRef.current;
    if (!engine) return;
    if (playRef.current) {
      stopPlay();
      engine.setAuto(false);
      engine.setPaused(true);
      setPaused(true);
      return;
    }
    unpause();
    engine.setAuto(mode === "all");
    playRef.current = true;
    setPlaying(true);
    const ended = engine.scene().age >= dwellOf(SLIDES[now], engine) - 150;
    if (mode === "single") { if (ended) engine.go(now, true); }   // 끝난 장면이면 처음부터 한 번 더
    else if (nextLive(now) < 0 && ended) engine.go(0);
  };
  // 패널의 이전·다음: 재생 중이면 재생은 이어지고, 멈춰 있었으면 멈춤을 풀고 그 장면을 보여 준다
  const goPrev = () => { const p = prevLive(now); if (p >= 0) { if (mode === "single") return goStep(p); unpause(); engineRef.current?.go(p); } };
  const goNext = () => { const n = nextLive(now); if (n >= 0) { if (mode === "single") return goStep(n); unpause(); engineRef.current?.go(n); } };

  // 재생/일시정지를 원하는 쪽으로 (리모컨은 토글이 아니라 상태로 보낸다: 두 번 눌려도 어긋나지 않게)
  const setPlay = (want) => { if (!!want !== playRef.current) togglePlay(); };
  // 장면 고르기: 전체 모드에서는 재생을 멈추고 그 장면을 보여 주고, 한 장면 모드에서는 그 장면을 한 번 틀고 끝에서 멈춘다
  const goStep = (i) => {
    engineRef.current?.setAuto(false);
    unpause();
    engineRef.current?.go(i, true);
    if (mode === "single") { playRef.current = true; setPlaying(true); } else stopPlay();
  };
  // 탐색: 지금 장면의 ms 지점으로 (장면 끝 조금 앞까지)
  const seekTo = (ms) => {
    const engine = engineRef.current;
    if (!engine) return;
    const dwell = dwellOf(SLIDES[now], engine);
    engine.seek(Math.max(0, Math.min(Number(ms) || 0, dwell - 200)));
    if (mode === "single" && !paused && !playRef.current) { playRef.current = true; setPlaying(true); }
  };

  // ───────── 리모컨 (폰 /control?room=…) ─────────
  // 폰이 보낸 명령을 이 화면에서 실행하고, 지금 상태를 폰으로 보낸다 (폰이 접속해 있을 때만)
  const live = useRef({});
  live.current = { now, playing, paused, speed, begun, mode, setPlay, goStep, goPrev, goNext, setSpeed, setMode, seekTo };
  const pushState = useRef(null);
  // 장면·재생·속도가 바뀌면 바로 폰에 알린다 (주기 전송을 기다리지 않고)
  useEffect(() => { pushState.current?.(); }, [now, playing, paused, speed, begun, mode, seekN]);
  useEffect(() => {
    if (!engine || !room || !remoteConfigured()) return;
    let link = null, controls = 0, alive = true;
    const voice = engine.voice;
    const snapshot = () => {
      const L = live.current, s = SLIDES[L.now], sc = engine.scene();
      return {
        i: L.now, label: s.label, status: s.status,
        steps: SLIDES.map((x, i) => (x.off ? null : { i, label: x.label, part: x.part })).filter(Boolean),
        playing: L.playing, paused: L.paused, speed: L.speed, mode: L.mode, seeking: engine.seeking(),
        muted: voice ? voice.muted() : true, volume: voice ? voice.volume() : 0,
        unlocked: voice ? voice.unlocked() : false, speaking: voice ? voice.speaking() : false, begun: live.current.begun,
        age: sc.age, dwell: dwellOf(s, engine), lines: lineInfo(s.label), edits: voiceEdits().length, t: Date.now(),
      };
    };
    const sendState = () => { if (link && controls) link.send("state", snapshot()); };
    pushState.current = sendState;
    const result = (key, r) => { link?.send("line:result", { key, ...r }); sendState(); };
    const handle = async (e, d = {}) => {
      const L = live.current;
      if (e === "hello") return sendState();
      if (e === "play") L.setPlay(true);
      else if (e === "pause") L.setPlay(false);
      else if (e === "go" && Number.isInteger(d.i) && SLIDES[d.i] && !SLIDES[d.i].off) L.goStep(d.i);
      else if (e === "prev") L.goPrev();
      else if (e === "next") L.goNext();
      else if (e === "speed" && Number(d.v) > 0) L.setSpeed(Number(d.v));
      else if (e === "mode" && (d.v === "all" || d.v === "single")) L.setMode(d.v);
      else if (e === "seek") L.seekTo(d.ms);
      else if (e === "mute") voice?.setMuted(!!d.v);
      else if (e === "volume") voice?.setVolume(d.v);
      else if (e === "line:make") { link?.send("line:result", { key: d.key, ok: true, busy: true, msg: "만드는 중…" }); return result(d.key, await generateLine(d.key, d.text, d.at)); }
      else if (e === "line:at") return result(d.key, await setLineAt(d.key, d.at));
      else if (e === "line:reset") return result(d.key, await resetLine(d.key));
      else if (e === "line:listen") return result(d.key, await previewLine(d.key, voice ? voice.volume() : 1));
      else if (e === "export") { if (voiceEdits().length) exportEdits(voiceEdits()); return result(null, { ok: true, msg: "PC에 파일을 내려받았습니다" }); }
      setTimeout(sendState, 60);   // 바뀐 상태가 반영된 뒤
    };
    joinRoom(room, "screen", {
      onMessage: (e, d) => { handle(e, d); },
      onPeers: (p) => { controls = p.control; setRemote((x) => ({ ...x, phones: p.control })); sendState(); },
      onStatus: (st) => setRemote((x) => ({ ...x, status: st })),
    }).then((l) => { if (alive) link = l; else l.close(); });
    const beat = setInterval(sendState, 800);
    const off = onVoiceEdits(() => sendState());
    return () => { alive = false; pushState.current = null; clearInterval(beat); off(); link?.close(); };
  }, [engine, room]);

  // 전시 화면이 실수로 확대·축소되지 않게 막는다 (Cmd/Ctrl + 0으로 되돌리는 것은 그대로 둔다)
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && ["+", "=", "-", "_"].includes(e.key)) e.preventDefault();
    };
    const onWheel = (e) => {
      if (e.ctrlKey) e.preventDefault();
    };
    const onGesture = (e) => e.preventDefault();
    // 손가락으로 끌어도 페이지가 따라 움직이지 않게 (탭·버튼 누르기는 그대로)
    const onTouchMove = (e) => { if (e.target.closest?.(".vl")) return; if (e.cancelable) e.preventDefault(); };   // 패널의 대사 목록은 스크롤된다
    addEventListener("touchmove", onTouchMove, { passive: false });
    addEventListener("keydown", onKey);
    addEventListener("wheel", onWheel, { passive: false });
    addEventListener("gesturestart", onGesture);
    addEventListener("gesturechange", onGesture);
    return () => {
      removeEventListener("keydown", onKey);
      removeEventListener("wheel", onWheel);
      removeEventListener("gesturestart", onGesture);
      removeEventListener("gesturechange", onGesture);
      removeEventListener("touchmove", onTouchMove);
    };
  }, []);

  // #layer·#status·#hint·#listen의 내용과 클래스는 엔진이 직접 바꾸므로 여기서는 props를 고정해 둔다
  return (
    <>
      <canvas id="gl" ref={canvasRef} />
      <div className="screen">
        <div className="top">
          <span className="status" id="status" ref={statusRef} />
        </div>
        <StepNav now={now} playing={playing} onPlay={togglePlay} onGo={goStep} />
        <div id="layer" ref={layerRef} />
        <div className="bottom">
          <span className="hint" id="hint" ref={hintRef} />
          <div className="listen" id="listen" ref={listenRef}>
            <span className="mic" aria-hidden="true">
              <i className="x" />
              <i />
              <i />
              <i />
              <i className="x" />
            </span>
            <span className="mic-label">
              <span className="ma">Speak to enter</span>
              <span className="mb">Listening…</span>
            </span>
          </div>
        </div>
      </div>
      {room && !begun ? (
        <RemoteStart
          room={room}
          status={remote.status}
          phones={remote.phones}
          configured={remoteConfigured()}
          onStart={(full) => {
            if (full) document.documentElement.requestFullscreen?.().catch(() => {});
            setBegun(true);
          }}
        />
      ) : null}
      {panel ? (
        <ScenarioPanel
          engine={engine}
          now={now}
          playing={playing}
          speed={speed}
          dwell={dwellOf(SLIDES[now], engine)}
          canPrev={prevLive(now) >= 0}
          canNext={nextLive(now) >= 0}
          onPrev={goPrev}
          onNext={goNext}
          onPlay={togglePlay}
          onSpeed={setSpeed}
        />
      ) : null}
    </>
  );
}
