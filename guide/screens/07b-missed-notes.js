// 07b · Missed · 놓친 메모 — 큰 제목 + 아래 문장, 오른쪽에 떠 있는 놓친 메모 셋(테두리 캡슐)
// 숫자는 1194×834 캔버스의 px (Figma와 같은 값). x, y = 왼쪽 위 / 떠 있는 캡슐·메모는 가운데.
// 글자·캡슐 크기는 guide/sizes.js. 이 화면만 다르게 하려면 여기서 style을 넘긴다.
import { Headline, Line } from "../components/Text";
import { FloatPill } from "../components/Pill";

export const meta = { step: "Missed", status: "Bring back" };

export default function Screen() {
  return (
    <>
      <Headline
        width={800}
        title={
          <>
            <Line>‘Reading reviews’ hasn’t</Line>
            <br />
            been seen in a while.
          </>
        }
        foot="Brought out 3 notes that were missed in grouping."
      />
      {/* 제목 둘째 줄 끝과 닿지 않게 931 → 975 */}
      <FloatPill kind="ghost" x={975} y={300}>
        Reading reviews
      </FloatPill>
      <FloatPill kind="ghost" x={884} y={450}>
        Checking the weather app
      </FloatPill>
      <FloatPill kind="ghost" x={955} y={600}>
        Time spent getting lost
      </FloatPill>
    </>
  );
}
