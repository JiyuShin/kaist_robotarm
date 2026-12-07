// 06 · Follow — 제목 + 읽은 수(제목과 같은 크기), 오른쪽 아래 방금 읽은 메모
// 숫자는 1194×834 캔버스의 px (Figma와 같은 값). x, y = 왼쪽 위 / 떠 있는 캡슐·메모는 가운데.
// 글자·캡슐 크기는 guide/sizes.js. 이 화면만 다르게 하려면 여기서 style을 넘긴다.
import { Headline, Counter } from "../components/Text";
import { NoteCard } from "../components/Pill";

export const meta = { step: "Follow", status: "Look around" };

export default function Screen() {
  return (
    <>
      <Headline title="Looking at the right">
        <Counter n={9} label="notes read" />
      </Headline>
      <NoteCard x={836} y={600} label="Bottom right">
        No trees, so they waited by the tower
      </NoteCard>
    </>
  );
}
