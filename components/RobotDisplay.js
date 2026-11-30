import { useEffect, useRef, useState } from "react";
import { SLIDES } from "@/data/slides";
import { mountRobotDisplay } from "@/lib/robotDisplay";

function nextLive(i) {
  for (let n = i + 1; n < SLIDES.length; n++) if (!SLIDES[n].off) return n;
  return -1;
}
function dwellOf(s) {
  let ms = 4200;
  if (s.splitAt) ms = Math.max(ms, s.splitAt + 2200);
  if (s.playFor) ms = Math.max(ms, s.playFor);
  if (s.count) ms = Math.max(ms, 9600);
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
      <span className="gap" />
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
  const [now, setNow] = useState(0);
  const [playing, setPlaying] = useState(false);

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
          onStep: setNow,
        });
        engineRef.current = engine;
      });
    return () => {
      cancelled = true;
      engine?.destroy();
    };
  }, []);

  // 재생: 지금 장면이 끝난 뒤 다음 장면으로, 마지막까지 이어진다
  useEffect(() => {
    if (!playing) return;
    const next = nextLive(now);
    const id = setTimeout(() => {
      if (!playRef.current) return;
      if (next < 0) { playRef.current = false; setPlaying(false); return; }
      engineRef.current?.go(next);
    }, dwellOf(SLIDES[now]));
    return () => clearTimeout(id);
  }, [playing, now]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      playRef.current = false;
      setPlaying(false);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  const stopPlay = () => { playRef.current = false; setPlaying(false); };
  const togglePlay = () => {
    if (playRef.current) { stopPlay(); return; }
    if (!engineRef.current) return;
    playRef.current = true;
    setPlaying(true);
    if (nextLive(now) < 0) engineRef.current.go(0);
  };

  // 전시 화면이 실수로 확대·축소되지 않게 막는다 (Cmd/Ctrl + 0으로 되돌리는 것은 그대로 둔다)
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && ["+", "=", "-", "_"].includes(e.key)) e.preventDefault();
    };
    const onWheel = (e) => {
      if (e.ctrlKey) e.preventDefault();
    };
    const onGesture = (e) => e.preventDefault();
    addEventListener("keydown", onKey);
    addEventListener("wheel", onWheel, { passive: false });
    addEventListener("gesturestart", onGesture);
    addEventListener("gesturechange", onGesture);
    return () => {
      removeEventListener("keydown", onKey);
      removeEventListener("wheel", onWheel);
      removeEventListener("gesturestart", onGesture);
      removeEventListener("gesturechange", onGesture);
    };
  }, []);

  // #layer·#status·#hint·#listen의 내용과 클래스는 엔진이 직접 바꾸므로 여기서는 props를 고정해 둔다
  return (
    <>
      <canvas id="gl" ref={canvasRef} />
      <div className="screen">
        <div className="top">
          <span className="logo" aria-hidden="true">
            <img src="/logo.png" alt="" />
          </span>
          <span className="status" id="status" ref={statusRef} />
        </div>
        <StepNav now={now} playing={playing} onPlay={togglePlay} onGo={(i) => { stopPlay(); engineRef.current?.go(i); }} />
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
    </>
  );
}
