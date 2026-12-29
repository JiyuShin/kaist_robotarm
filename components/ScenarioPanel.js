import { useEffect, useRef, useState } from "react";
import { SLIDES } from "@/data/slides";
import { mountSiteScene } from "@/lib/siteScene";
import VoiceLines from "@/components/VoiceLines";
import { CAPTION } from "@/data/captions";

// ?panel 로 열었을 때만 붙는 오른쪽 아래 패널: 지금 장면을 현장(보드·위아래 보드 팔·화면 팔·메모지)으로 보여 주고, 재생을 다룬다
const SPEEDS = [0.5, 1, 1.5, 2];   // 컴포넌트 외의 export를 두면 이 파일을 고칠 때 Fast Refresh가 페이지 전체를 새로고침한다
const LIVE = SLIDES.map((s, i) => (s.off ? -1 : i)).filter((i) => i >= 0);

const Icon = {
  prev: <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 2.5v11" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /><path d="M13 3.2v9.6a.6.6 0 0 1-.92.5L5.4 8.5a.6.6 0 0 1 0-1l6.68-4.8a.6.6 0 0 1 .92.5Z" fill="currentColor" /></svg>,
  next: <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M13 2.5v11" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /><path d="M3 3.2v9.6a.6.6 0 0 0 .92.5l6.68-4.8a.6.6 0 0 0 0-1L3.92 2.7a.6.6 0 0 0-.92.5Z" fill="currentColor" /></svg>,
  play: <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 2.6v10.8a.7.7 0 0 0 1.06.6l8.6-5.4a.7.7 0 0 0 0-1.2l-8.6-5.4a.7.7 0 0 0-1.06.6Z" fill="currentColor" /></svg>,
  pause: <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><rect x="3.5" y="2.5" width="3.2" height="11" rx="1" fill="currentColor" /><rect x="9.3" y="2.5" width="3.2" height="11" rx="1" fill="currentColor" /></svg>,
  down: <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 5.5 7 9.5l4-4" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  up: <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 8.5 7 4.5l4 4" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>,
};

export default function ScenarioPanel({ engine, now, playing, speed, dwell, canPrev, canNext, onPrev, onNext, onPlay, onSpeed }) {
  const canvasRef = useRef(null);
  const barRef = useRef(null);
  const siteRef = useRef(null);
  const live = useRef({ speed, dwell, open: true });
  const [open, setOpen] = useState(true);
  const [tab, setTab] = useState("site");   // site: 현장 3D · lines: 대사 고치기

  useEffect(() => { live.current.speed = speed; live.current.dwell = dwell; }, [speed, dwell]);

  useEffect(() => {
    if (!engine) return;
    const site = mountSiteScene({
      canvas: canvasRef.current,
      getScene: engine.scene,
      getSpeed: () => live.current.speed,
      // 진행 막대: 이 장면이 들어온 뒤 흐른 시간 / 자동 재생에서 머무는 시간
      onFrame: ({ age }) => { if (barRef.current) barRef.current.style.transform = `scaleX(${Math.min(1, age / live.current.dwell)})`; },
    });
    site.setVisible(live.current.open);
    siteRef.current = site;
    return () => { site.destroy(); siteRef.current = null; };
  }, [engine]);

  useEffect(() => {
    live.current.open = open && tab === "site";
    siteRef.current?.setVisible(live.current.open);
  }, [open, tab]);

  const s = SLIDES[now];
  const pos = LIVE.indexOf(now) + 1;

  return (
    <aside className={open ? "sp" : "sp shut"} aria-label="Scenario panel">
      <div className="sp-card" inert={!open}>
        <div className="sp-head">
          <span className="sp-n">{pos}<i> / {LIVE.length}</i></span>
          <span className="sp-t">{s.label}</span>
          {s.status ? <span className="sp-st">{s.status}</span> : null}
          <div className="sp-tabs" role="tablist" aria-label="Panel view">
            <button type="button" role="tab" aria-selected={tab === "site"} onClick={() => setTab("site")}>3D</button>
            <button type="button" role="tab" aria-selected={tab === "lines"} onClick={() => setTab("lines")}>대사</button>
          </div>
          <button type="button" className="sp-ic" onClick={() => setOpen(false)} aria-label="Hide panel" title="Hide panel">{Icon.down}</button>
        </div>
        <div className="sp-view" hidden={tab !== "site"}>
          <canvas ref={canvasRef} />
          <span className="sp-hint">Drag to orbit · scroll to zoom · double-click to reset</span>
        </div>
        {tab === "site" ? <p className="sp-cap">{CAPTION[s.label] ?? ""}</p> : <VoiceLines label={s.label} />}
        <div className="sp-bar"><i ref={barRef} /></div>
        <div className="sp-ctl">
          <div className="sp-tr">
            <button type="button" onClick={onPrev} disabled={!canPrev} aria-label="Previous step" title="Previous step">{Icon.prev}</button>
            <button type="button" className="sp-play" onClick={onPlay} aria-label={playing ? "Pause" : "Play"} aria-pressed={playing} title={playing ? "Pause" : "Play"}>{playing ? Icon.pause : Icon.play}</button>
            <button type="button" onClick={onNext} disabled={!canNext} aria-label="Next step" title="Next step">{Icon.next}</button>
          </div>
          <div className="sp-speed" role="group" aria-label="Playback speed">
            {SPEEDS.map((v) => (
              <button type="button" key={v} aria-pressed={speed === v} onClick={() => onSpeed(v)}>{v}×</button>
            ))}
          </div>
        </div>
      </div>
      <button type="button" className="sp-tab" onClick={() => setOpen(true)} inert={open} aria-label="Show panel">
        <span className="sp-dot" aria-hidden="true" />
        <span className="sp-tab-t">{pos}/{LIVE.length} · {s.label}</span>
        {Icon.up}
      </button>
    </aside>
  );
}
