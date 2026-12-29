import { useEffect, useRef, useState } from "react";
import { SLIDES } from "@/data/slides";
import { mountSiteScene } from "@/lib/siteScene";
import VoiceLines from "@/components/VoiceLines";

// ?panel 로 열었을 때만 붙는 오른쪽 아래 패널: 지금 장면을 현장(보드·위아래 보드 팔·화면 팔·메모지)으로 보여 주고, 재생을 다룬다
const SPEEDS = [0.5, 1, 1.5, 2];   // 컴포넌트 외의 export를 두면 이 파일을 고칠 때 Fast Refresh가 페이지 전체를 새로고침한다
const LIVE = SLIDES.map((s, i) => (s.off ? -1 : i)).filter((i) => i >= 0);
// 단계별 시나리오 설명 (국문)
const CAPTION = {
  Waiting: "보드 앞이 비어 있다. 위·아래 보드 팔은 쉬는 자세로 접혀 있고, 보드 옆의 화면 팔은 천천히 숨 쉬듯 움직이며 다음 그룹을 기다린다.",
  Listening: "네 명이 보드 앞에 선다. 화면 팔이 사람들 쪽으로 화면을 돌려 보여 주고, 오늘 이야기할 주제(서울 2030, 쉼)를 함께 정한다.",
  Refine: "주제를 좁히는 대화. 사람들이 떠오르는 장면을 말하고, 그중 '식물과 자연'을 붙잡는다. 화면 팔은 사람들 쪽을 향해 고개를 끄덕이듯 움직인다.",
  Reading: "위·아래 보드 팔이 각자의 카메라로 보드 왼쪽 메모를 나눠 읽는다. 위 팔은 위쪽, 아래 팔은 아래쪽 메모.",
  Notes: "사람들이 메모를 써서 붙인다. 붙는 메모 쪽 보드 팔이 레일 가까이에서 멀리 보며 한 장씩 읽어 6장까지 센다. 화면 팔은 그쪽으로 살짝 고개만 돌린다.",
  Pushed: "위 팔 바로 아래에 사람이 들어온 것을 위 팔의 카메라가 본다. 팔을 위로 접고 멈춰서, 자리가 빌 때까지 기다린다.",
  Follow: "사람들이 보는 오른쪽 보드의 메모 3장을 그쪽 보드 팔이 다가가 더 읽는다 (6 → 9).",
  Missed: "위·아래 팔이 왼쪽, 오른쪽 보드를 자기 쪽 절반씩 나눠 훑은 뒤, 묶음에서 빠진 메모 3장을 짚어 다시 보여 준다.",
  Offer: "놓친 메모를 사람들에게 내민다.",
  Group: "아래 팔이 사람들이 지나친 메모 한 장을 출력해 사람들 쪽으로 내민다. 한 사람이 '받을게요' 하고 가져간다.",
  Ask: "메모가 어느 묶음에 더 가까운지 사람들에게 묻는다.",
  Answered: "답을 듣고, 메모를 말한 묶음으로 옮긴다.",
  Heard: "사람들이 준 방향(일상적인 것부터)을 듣는다.",
  Direction: "위·아래 팔이 메모를 한 장씩 집어 묶음 자리로 옮겨 붙인다: 기다림도 쉼(3) · 길 잃는 시간(1, 보류) · 이동 중의 쉼(4).",
  "On hold": "아래 팔이 보류함의 '길 잃는 시간' 메모를 확인하고 떼어 들어 사람들 쪽으로 내민다. 화면에는 어느 묶음에 둘지 묻는 질문이 뜬다.",
  Place: "아래 팔이 메모를 든 채 사람들의 결정을 기다리는 동안, 위 팔이 영향이 큰 위쪽 묶음부터 다시 훑어본다.",
  Placed: "정해진 대로 아래 팔이 '이동 중의 쉼' 옆에 메모를 붙이고 물러난다.",
  Done: "오늘 정리한 묶음을 화면에 보여 주고 세 팔이 쉬는 자세로 돌아간다. 그룹이 떠나고, 다음 그룹을 기다린다.",
};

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
