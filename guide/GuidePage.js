// ───────── UI 크기 가이드 (/guide) ─────────
// 실제 화면을 회색 와이어프레임으로 그대로 그린다 (그래픽 없음). 1194×834 캔버스를 화면에 맞춰 늘리고 줄인다.
// 아래 패널: 화면 바꾸기 / 이 화면의 파일 / 이 화면에 쓰인 컴포넌트(이름에 올리면 화면에서 표시). 숨길 수 있다.
// 이 가이드는 guide/ 폴더 안에서만 돌아간다. 실제 화면 코드(data/slides.js, styles/globals.css)는 읽지도 고치지도 않는다.
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";
import { GUIDE_PARTS, GUIDE_SCREENS } from "./screens";
import { Status, StepBar, VoiceBar } from "./components/Chrome";
import { W } from "./components/wire";
import { S } from "./sizes";

// 기준 캔버스 = iPad 11″ = Figma 프레임
const CANVAS = { w: 1194, h: 834 };

const P = {
  ink: "#f2f2f2", mute: "rgba(242,242,242,.5)", line: "rgba(255,255,255,.1)",
  btn: { font: "inherit", fontSize: "12px", border: 0, borderRadius: "6px", cursor: "pointer", padding: "5px 9px", background: "rgba(255,255,255,.07)", color: "rgba(242,242,242,.8)", whiteSpace: "nowrap" },
  mono: { fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: "11px" },
};

function Panel({ screen, onPick, open, setOpen, stageRef, boxes, setBoxes }) {
  const [comps, setComps] = useState([]);
  const i = GUIDE_SCREENS.indexOf(screen);

  // 이 화면에 쓰인 컴포넌트를 화면에서 찾아 모은다
  useEffect(() => {
    const read = () => {
      const seen = new Map();
      stageRef.current?.querySelectorAll("[data-c]").forEach((el) => {
        const k = el.dataset.c;
        if (!seen.has(k)) seen.set(k, { name: k, file: el.dataset.f, n: 0 });
        seen.get(k).n++;
      });
      setComps([...seen.values()]);
    };
    read();
    const t = setInterval(read, 800);   // 파일을 고쳐도 따라간다
    return () => clearInterval(t);
  }, [screen, stageRef]);

  const show = (name) => {
    stageRef.current?.querySelectorAll("[data-c]").forEach((el) => {
      el.style.outline = name && el.dataset.c === name ? "1.5px dashed #ffb070" : "";
      el.style.outlineOffset = name && el.dataset.c === name ? "3px" : "";
    });
  };

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} style={{ ...P.btn, position: "fixed", right: "14px", bottom: "14px", zIndex: 20, background: "rgba(20,20,22,.9)", boxShadow: `0 0 0 1px ${P.line}` }}>
        {screen.id} · 화면 목록 ▴
      </button>
    );
  }
  return (
    <div style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 20, background: "rgba(16,16,18,.94)", borderTop: `1px solid ${P.line}`, color: P.ink, fontSize: "12px", padding: "10px 14px 12px 60px", display: "grid", gap: "8px" }}>
      {/* 지금 화면과 파일 */}
      <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
        <button type="button" style={P.btn} onClick={() => onPick(GUIDE_SCREENS[Math.max(i - 1, 0)].id)} aria-label="이전 화면">◀</button>
        <button type="button" style={P.btn} onClick={() => onPick(GUIDE_SCREENS[Math.min(i + 1, GUIDE_SCREENS.length - 1)].id)} aria-label="다음 화면">▶</button>
        <strong style={{ fontSize: "13px", fontWeight: 500 }}>{screen.id} · {screen.title}</strong>
        <code style={{ ...P.mono, color: "#ffc9a8" }}>{screen.file}</code>
        <span style={{ flex: 1 }} />
        {/* 글자 상자 스위치: 켜면 모든 글자 상자에 점선 테두리 */}
        <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", userSelect: "none" }}>
          <span style={{ color: boxes ? P.ink : P.mute }}>글자 상자</span>
          <button type="button" role="switch" aria-checked={boxes} onClick={() => setBoxes(!boxes)}
            style={{ width: 34, height: 20, borderRadius: 99, border: 0, padding: 2, cursor: "pointer", background: boxes ? "#ffb070" : "rgba(255,255,255,.18)", display: "flex", justifyContent: boxes ? "flex-end" : "flex-start" }}>
            <i style={{ width: 16, height: 16, borderRadius: "50%", background: "#fff" }} />
          </button>
        </label>
        <button type="button" style={P.btn} onClick={() => setOpen(false)}>숨기기 ▾</button>
      </div>
      {/* 화면 바꾸기 */}
      <div style={{ display: "flex", gap: "14px", flexWrap: "wrap" }}>
        {GUIDE_PARTS.map((p) => (
          <div key={p.part} style={{ display: "flex", alignItems: "center", gap: "4px", flexWrap: "wrap" }}>
            <span style={{ color: P.mute, marginRight: "2px" }}>PART {p.part}</span>
            {GUIDE_SCREENS.filter((g) => g.part === p.part).map((g) => (
              <button key={g.id} type="button" title={g.title} onClick={() => onPick(g.id)}
                style={{ ...P.btn, ...(g.id === screen.id ? { background: "#f2f2f2", color: "#111" } : null) }}>
                {g.id}
              </button>
            ))}
          </div>
        ))}
      </div>
      {/* 이 화면에 쓰인 컴포넌트 */}
      <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
        <span style={{ color: P.mute }}>컴포넌트</span>
        {comps.map((c) => (
          <span key={c.name} onMouseEnter={() => show(c.name)} onMouseLeave={() => show(null)} onClick={() => show(c.name)}
            style={{ ...P.btn, cursor: "default", display: "inline-flex", gap: "6px", alignItems: "baseline" }}>
            {c.name}{c.n > 1 ? <span style={{ color: P.mute }}>×{c.n}</span> : null}
            <code style={{ ...P.mono, fontSize: "10px", color: P.mute }}>{c.file.replace("guide/components/", "")}</code>
          </span>
        ))}
      </div>
    </div>
  );
}

export default function GuidePage() {
  const router = useRouter();
  const id = String(router.query.s || GUIDE_SCREENS[0].id);
  const screen = GUIDE_SCREENS.find((g) => g.id === id) || GUIDE_SCREENS[0];
  const [open, setOpen] = useState(true);
  const [fit, setFit] = useState({ k: 1, w: CANVAS.w, h: CANVAS.h });
  const [boxes, setBoxesState] = useState(false);
  useEffect(() => { if (localStorage.getItem("guide-boxes") === "1") setBoxesState(true); }, []);
  const setBoxes = (v) => { setBoxesState(v); localStorage.setItem("guide-boxes", v ? "1" : "0"); };

  useEffect(() => {
    // 배율은 1194×834가 창에 다 들어가는 크기. 창 비율이 달라 남는 쪽은 캔버스를 그만큼 늘려 창을 꽉 채운다 (빈 여백 없음)
    const onResize = () => {
      const k = Math.min(innerWidth / CANVAS.w, innerHeight / CANVAS.h);
      setFit({ k, w: innerWidth / k, h: innerHeight / k });
    };
    onResize();
    addEventListener("resize", onResize);
    return () => removeEventListener("resize", onResize);
  }, []);
  const stageRef = useRef(null);

  useEffect(() => { if (localStorage.getItem("guide-panel") === "0") setOpen(false); }, []);
  const setPanel = (v) => { setOpen(v); localStorage.setItem("guide-panel", v ? "1" : "0"); };
  const pick = (sid) => router.replace({ pathname: "/guide", query: { s: sid } }, undefined, { shallow: true });

  // ← → 로 앞뒤 화면
  useEffect(() => {
    const onKey = (e) => {
      const i = GUIDE_SCREENS.indexOf(screen);
      if (e.key === "ArrowRight") pick(GUIDE_SCREENS[Math.min(i + 1, GUIDE_SCREENS.length - 1)].id);
      if (e.key === "ArrowLeft") pick(GUIDE_SCREENS[Math.max(i - 1, 0)].id);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  });

  const { Screen, meta } = screen;
  return (
    <>
      {/* 1194×834 캔버스를 화면 크기에 맞춰 통째로 늘리고 줄인다 (가로·세로 중 작은 쪽에 맞춤, 스크롤 없음). 남는 쪽은 캔버스를 넓혀 창을 채운다 */}
      <div style={{ position: "fixed", inset: 0, overflow: "hidden", background: W.bg }}>
        <div
          ref={stageRef}
          style={{
            position: "absolute", left: "50%", top: "50%", width: fit.w, height: fit.h, overflow: "hidden",
            transform: `translate(-50%,-50%) scale(${fit.k})`,
            color: W.ink, font: '16px/1.5 "Wanted Sans", system-ui, sans-serif', wordBreak: "keep-all",
          }}
        >
          <Status text={meta.status} />
          <StepBar current={meta.step} />
          {/* 페이지 여백 안쪽 영역 (여백 값: guide/sizes.js의 pageX, pageY) */}
          <div data-page="" style={{ position: "absolute", left: S.pageX, right: S.pageX, top: S.pageY, bottom: S.pageY }}>
            {router.isReady ? <Screen /> : null}
          </div>
          <VoiceBar state={meta.voice} hint={meta.hint} />
        </div>
      </div>
      {/* 글자 상자 점선: outline이라 크기·위치는 바뀌지 않는다 */}
      {boxes ? <style>{"[data-text]{outline:1px dashed rgba(255,176,112,.85);outline-offset:0}[data-page]{outline:1px dashed rgba(120,180,255,.7);outline-offset:-1px}"}</style> : null}
      <Panel screen={screen} onPick={pick} open={open} setOpen={setPanel} stageRef={stageRef} boxes={boxes} setBoxes={setBoxes} />
    </>
  );
}
