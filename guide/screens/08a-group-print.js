// 08a · Group · 출력 — 작은 줄 + 큰 제목 두 줄, 아래 진행 바
// 숫자는 1194×834 캔버스의 px (Figma와 같은 값). x, y = 왼쪽 위 / 떠 있는 캡슐·메모는 가운데.
// 글자·캡슐 크기는 guide/sizes.js. 이 화면만 다르게 하려면 여기서 style을 넘긴다.
import { Headline, Line } from "../components/Text";
import { PrintBar } from "../components/Pill";

export const meta = { step: "Group", status: "Bring back" };

export default function Screen() {
  return (
    <>
      <Headline
        sub="Bring back"
        title={
          <>
            Here&apos;s one people walked past:
            <br />
            ‘The day someone said my name right’.
          </>
        }
      />
      {/* 제목이 네 줄(아래 끝 523)이라 그 아래로 520 → 560 */}
      <PrintBar x={0} y={560} fill={0.7}>
        Printing...
      </PrintBar>
    </>
  );
}
