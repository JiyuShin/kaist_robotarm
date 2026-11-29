// 화면 라벨 (버튼, 단위 같은 '틀' 글자)
// 주제·메모·로봇의 말 같은 '내용'은 여기 넣지 않는다 → 시나리오 JSON에서 온다.
// 시나리오에 copy.ui 칸이 있으면 그 값이 이 기본값을 덮어쓴다.

export const UI_DEFAULTS = {
  appName: "Post-it with a Robot",
  notesRead: "notes read",
  readOf: "{read} of {total} read",
  justRead: "Just read",
  peopleTitle: "Where you're looking",
  peopleHere: "{n} people here",
  holdToTalk: "Hold to talk",
  listening: "Listening…",
  thinking: "Thinking…",
  heard: "Heard",
  take: "I'll take it",
  later: "Not now",
  askHint: "Or just move it on the board.",
  moveOnBoard: "Move it on the board",
  askWait: "No rush, I'll wait",
  keepOnHold: "Keep it on hold",
  placeMyself: "I'll place it",
  onHold: "On hold",
  movingTo: "Moving to",
  simulate: "Simulate",
  pauseHint: "I'll move again when the space is clear.",
  notes: "{n} notes",
  upper: "Upper arm",
  lower: "Lower arm",
  printing: "Printing…",
  holding: "Holding it out",
  lit: "Lighting up",
  reprinted: "Bringing back",
  armStates: {
    idle: "idle", moving: "moving", reading: "reading", printing: "printing",
    placing: "placing", holding: "holding", waiting: "waiting", retreating: "backing off",
  },
  sides: { left: "left", middle: "middle", right: "right" },
  // 보드를 3×3 칸으로 나눈 이름 (메모가 읽힌 대략적인 방향)
  cells: [
    ["Top left", "Top center", "Top right"],
    ["Middle left", "Center", "Middle right"],
    ["Bottom left", "Bottom center", "Bottom right"],
  ],
};

export function uiText(scenario) {
  const o = scenario.copy?.ui ?? {};
  return { ...UI_DEFAULTS, ...o, armStates: { ...UI_DEFAULTS.armStates, ...(o.armStates ?? {}) }, sides: { ...UI_DEFAULTS.sides, ...(o.sides ?? {}) }, cells: o.cells ?? UI_DEFAULTS.cells };
}
