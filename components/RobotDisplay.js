import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { SLIDES } from "@/data/slides";
import { mountRobotDisplay, readDwell } from "@/lib/robotDisplay";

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
function dwellOf(s) {
  let ms = 4200;
  if (s.splitAt) ms = Math.max(ms, s.splitAt + 2200);
  if (s.playFor) ms = Math.max(ms, s.playFor);
  if (s.count) ms = Math.max(ms, readDwell(s));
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

  useEffect(() => {
    setPanel(new URLSearchParams(location.search).has("panel"));
  }, []);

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
          onStep: (i) => { nowRef.current = i; setNow(i); },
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
  useEffect(() => { engine?.setAuto(playing); }, [engine, playing]);

  // 상단 단계 바: 지금 단계의 막대가 장면 진행만큼 채워진다 (엔진 시계 기준이라 일시정지하면 그 자리에서 선다)
  useEffect(() => {
    if (!engine) return;
    let raf = 0;
    const draw = () => {
      const btn = document.querySelector(".steps [aria-current=step]");
      if (btn) {
        const { i, age } = engine.scene();
        const p = Math.min(1, Math.max(0, age / dwellOf(SLIDES[i])));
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
      if (next < 0) { playRef.current = false; setPlaying(false); return; }
      engineRef.current?.go(next);
    }, Math.max(0, dwellOf(SLIDES[now]) - age) / speed);
    return () => clearTimeout(id);
  }, [playing, now, speed]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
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
    engine.setAuto(true);
    playRef.current = true;
    setPlaying(true);
    if (nextLive(now) < 0) engine.go(0);
  };
  // 패널의 이전·다음: 재생 중이면 재생은 이어지고, 멈춰 있었으면 멈춤을 풀고 그 장면을 보여 준다
  const goPrev = () => { const p = prevLive(now); if (p >= 0) { unpause(); engineRef.current?.go(p); } };
  const goNext = () => { const n = nextLive(now); if (n >= 0) { unpause(); engineRef.current?.go(n); } };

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
    const onTouchMove = (e) => { if (e.cancelable) e.preventDefault(); };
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
        <StepNav now={now} playing={playing} onPlay={togglePlay} onGo={(i) => { stopPlay(); engineRef.current?.setAuto(false); unpause(); engineRef.current?.go(i, true); }} />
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
      {panel ? (
        <ScenarioPanel
          engine={engine}
          now={now}
          playing={playing}
          speed={speed}
          dwell={dwellOf(SLIDES[now])}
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
