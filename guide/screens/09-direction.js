// 09 · Direction — 큰 제목 두 줄 + 아래 문장, 떠 있는 캡슐 셋(숫자 배지)
// 숫자는 1194×834 캔버스의 px (Figma와 같은 값). x, y = 왼쪽 위 / 떠 있는 캡슐·메모는 가운데.
// 글자·캡슐 크기는 guide/sizes.js. 이 화면만 다르게 하려면 여기서 style을 넘긴다.
import { Headline, Line } from "../components/Text";
import { FloatPill, Badge } from "../components/Pill";

export const meta = { step: "Direction", status: "Group" };

export default function Screen() {
  return (
    <>
      <Headline
        width={850}
        title={
          <>
            <Line>Which note goes</Line>
            <br />
            <Line>in which spot?</Line>
          </>
        }
        foot="Tell me, and I'll pick it up and move it."
      />
      <FloatPill x={239} y={500}>
        Waiting can be rest<Badge>3</Badge>
      </FloatPill>
      <FloatPill x={681} y={676}>
        Time spent getting lost<Badge>1</Badge>
      </FloatPill>
      <FloatPill x={955} y={534}>
        Rest on the move<Badge>4</Badge>
      </FloatPill>
    </>
  );
}
