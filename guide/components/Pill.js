// ───────── 캡슐과 그 주변 ─────────
// 크기 숫자는 guide/sizes.js에 있다. 실제 캡슐 몸통은 셰이더 그림이라 여기서는 회색으로만 구분한다:
// kind "fill" = 회색 면 / "ghost" = 회색 테두리 / "light" = 밝은 회색
import { S } from "../sizes";
import { W, mark, TEXT } from "./wire";

const LOOK = {
  fill: { background: W.pill, color: "#fff" },
  ghost: {
    background: "transparent",
    color: "#fff",
    boxShadow: `inset 0 0 0 1.5px ${W.ghost}`,
  },
  light: { background: W.light, color: W.lightInk },
};

// 캡슐
export function Pill({ kind = "fill", style, children, name = "Pill" }) {
  return (
    <button
      type="button"
      {...mark(name, "Pill")}
      style={{
        font: "inherit",
        fontSize: S.pillFont,
        height: S.pillHeight,
        padding: `0 ${S.pillPad}px`,
        border: 0,
        borderRadius: 99,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        whiteSpace: "nowrap",
        flex: "none",
        ...LOOK[kind],
        ...style,
      }}
    >
      {children}
    </button>
  );
}

// 화면 위에 떠 있는 캡슐: x, y = 캡슐의 가운데
export function FloatPill({ x, y, kind = "fill", style, children }) {
  return (
    <Pill
      name="FloatPill"
      kind={kind}
      style={{
        position: "absolute",
        left: x - S.pageX, // 화면 기준 좌표 (페이지 여백 영역 안에 그려지므로 여백만큼 빼 준다)
        top: y - S.pageY,
        transform: "translate(-50%,-50%)",
        ...(kind === "ghost" ? { padding: `0 ${S.floatGhostPad}px` } : null),
        ...style,
      }}
    >
      {children}
    </Pill>
  );
}

// 캡슐 안 숫자 배지
export function Badge({ style, children }) {
  return (
    <em
      {...mark("Badge", "Pill")}
      style={{
        marginLeft: 18,
        minWidth: S.badge,
        height: S.badge,
        padding: "0 6px",
        borderRadius: 99,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        fontStyle: "normal",
        fontSize: S.badgeFont,
        lineHeight: 1,
        background: W.badge,
        ...style,
      }}
    >
      {children}
    </em>
  );
}

// 캡슐 안 개수 (배지 없이 흐린 숫자)
export function Count({ style, children }) {
  return (
    <em
      {...mark("Count", "Pill")}
      style={{ marginLeft: 10, fontStyle: "normal", opacity: 0.6, ...style }}
    >
      {children}
    </em>
  );
}

// 방금 읽은 메모: 위치 라벨 + 캡슐. x, y = 묶음의 가운데
export function NoteCard({ x, y, label, style, children }) {
  return (
    <div
      {...mark("NoteCard", "Pill")}
      style={{
        position: "absolute",
        left: x - S.pageX, // 화면 기준 좌표
        top: y - S.pageY,
        transform: "translate(-50%,-50%)",
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        gap: 8,
        ...style,
      }}
    >
      <em
        {...TEXT}
        style={{
          fontStyle: "normal",
          fontSize: S.noteLabel,
          color: W.mute,
          letterSpacing: ".04em",
          whiteSpace: "nowrap",
        }}
      >
        {label}
      </em>
      <Pill>{children}</Pill>
    </div>
  );
}

// 출력 진행 바: x, y = 왼쪽 위 / fill = 채워진 비율(0–1)
export function PrintBar({ x, y, fill = 0.7, style, children }) {
  return (
    <div
      {...mark("PrintBar", "Pill")}
      style={{
        position: "absolute",
        left: x,
        top: y,
        height: S.pillHeight,
        width: S.printWidth,
        borderRadius: 99,
        overflow: "hidden",
        display: "flex",
        alignItems: "center",
        padding: "0 20px",
        background: W.track,
        boxShadow: "inset 0 0 0 1px rgba(255,255,255,.14)",
        ...style,
      }}
    >
      <i
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: `${fill * 100}%`,
          borderRadius: "inherit",
          background: W.fill,
        }}
      />
      <span
        {...TEXT}
        style={{ position: "relative", fontSize: S.pillFont, color: "#fff" }}
      >
        {children}
      </span>
    </div>
  );
}
