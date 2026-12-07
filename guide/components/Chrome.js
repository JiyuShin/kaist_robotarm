// ───────── 모든 화면에 붙는 상단·하단 ─────────
// 크기 숫자는 guide/sizes.js에 있다. 숫자는 1194×834 캔버스의 px
import { S } from "../sizes";
import { W, mark, TEXT } from "./wire";

// 상단 단계 바에 보이는 단계 (실제 data/slides.js에서 전시에 나오는 것만)
const STEPS = [
  ["Waiting", "Listening", "Refine"],
  [
    "Notes",
    "Pushed",
    "Follow",
    "Missed",
    "Group",
    "Direction",
    "On hold",
    "Place",
    "Placed",
    "Done",
  ],
];

// 상단 오른쪽 상태 표시 (.top .status)
export function Status({ text }) {
  return (
    <div
      {...mark("Status", "Chrome")}
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        padding: "16px 28px",
        fontSize: S.status,
        color: W.mute,
      }}
    >
      <span {...TEXT} style={{ whiteSpace: "nowrap", marginLeft: "auto" }}>
        {text}
      </span>
    </div>
  );
}

// 상단 단계 바 (.steps): 재생 버튼 + 단계 버튼(위에 2px 막대)
export function StepBar({ current }) {
  const all = STEPS.flat();
  const now = all.indexOf(current);
  const step = (label) => {
    const i = all.indexOf(label);
    return (
      <button
        key={label}
        type="button"
        {...TEXT}
        style={{
          width: S.stepWidth,
          minHeight: 30,
          font: "inherit",
          fontSize: S.stepFont,
          color: i === now ? W.ink : W.mute,
          background: "none",
          border: 0,
          padding: 0,
          textAlign: "center",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}
      >
        <span
          style={{
            display: "block",
            width: "100%",
            height: "2px",
            borderRadius: "2px",
            margin: "4px 0 7px",
            background: i === now ? W.ink : i < now ? W.lineDone : W.line,
          }}
        />
        {label}
      </button>
    );
  };
  return (
    <nav
      {...mark("StepBar", "Chrome")}
      style={{
        position: "absolute",
        top: "30px",
        left: "50%",
        transform: "translateX(calc(-50% + 18px))",
        display: "flex",
        alignItems: "flex-start",
        gap: "4px",
      }}
    >
      <button
        type="button"
        aria-label="Play"
        style={{
          width: "22px",
          minWidth: "22px",
          minHeight: "30px",
          marginRight: "8px",
          padding: 0,
          border: 0,
          background: "none",
          display: "flex",
          justifyContent: "center",
          alignItems: "flex-start",
        }}
      >
        <i
          style={{
            width: 0,
            height: 0,
            borderStyle: "solid",
            borderWidth: "5px 0 5px 8px",
            borderColor: `transparent transparent transparent ${W.ink}`,
          }}
        />
      </button>
      {STEPS.map((part, k) => (
        <div key={k} style={{ display: "flex", gap: "4px" }}>
          {part.map(step)}
        </div>
      ))}
    </nav>
  );
}

// 하단 음성 안내 (.bottom .listen): state "idle" = Speak to enter / "voicing" = Listening… (막대가 커진다)
// hint를 주면 음성 안내 대신 안내 문구 (.hint, Waiting 화면)
export function VoiceBar({ state = "idle", hint }) {
  const voicing = state === "voicing";
  const bars = voicing ? [0.55, 0.7, 1, 0.75, 0.55] : [0.34, 0.56, 0.34];
  return (
    <div
      {...mark("VoiceBar", "Chrome")}
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: "30px",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        gap: 12,
        fontSize: S.voice,
        color: W.ink,
      }}
    >
      {hint ? (
        <span
          {...TEXT}
          style={{ fontSize: S.hint, color: W.mute, whiteSpace: "nowrap" }}
        >
          {hint}
        </span>
      ) : (
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <span
            style={{
              height: "40px",
              display: "flex",
              alignItems: "center",
              gap: voicing ? "6px" : "4px",
            }}
          >
            {bars.map((s, i) => (
              <i
                key={i}
                style={{
                  width: voicing ? "4px" : "2px",
                  height: "36px",
                  borderRadius: "3px",
                  background: W.ink,
                  transform: `scaleY(${s})`,
                }}
              />
            ))}
          </span>
          <span {...TEXT} style={voicing ? { fontWeight: 500 } : null}>
            {voicing ? "Listening…" : "Speak to enter"}
          </span>
        </div>
      )}
    </div>
  );
}
