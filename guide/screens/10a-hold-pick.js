// 10a · On hold · 집어 들기 — 작은 줄 + 큰 제목 두 줄, 오른쪽에 보류 메모(테두리 캡슐, 좌우 여백 40)
// 숫자는 1194×834 캔버스의 px (Figma와 같은 값). x, y = 왼쪽 위 / 떠 있는 캡슐·메모는 가운데.
// 글자·캡슐 크기는 guide/sizes.js. 이 화면만 다르게 하려면 여기서 style을 넘긴다.
import { Headline, Line } from "../components/Text";
import { FloatPill } from "../components/Pill";

export const meta = { step: "On hold", status: "Group" };

export default function Screen() {
  return (
    <>
      <Headline
        sub="Picking up ‘Time spent getting lost’ from the hold pile"
        title={
          <>
            <Line>‘Time spent getting lost’</Line>
            <br />
            <Line>has been waiting on hold.</Line>
          </>
        }
      />
      <FloatPill kind="ghost" x={919} y={484} style={{ padding: "0 40px" }}>
        Time spent getting lost
      </FloatPill>
    </>
  );
}
