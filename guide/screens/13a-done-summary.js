// 13a · Done · 오늘 정리 — 가운데 정렬: 작은 줄 + 큰 제목, 개수가 붙은 캡슐 둘, 넘기기 캡슐
// 숫자는 1194×834 캔버스의 px (Figma와 같은 값). x, y = 왼쪽 위 / 떠 있는 캡슐·메모는 가운데.
// 글자·캡슐 크기는 guide/sizes.js. 이 화면만 다르게 하려면 여기서 style을 넘긴다.
import { Row } from "../components/Layout";
import { Headline } from "../components/Text";
import { Pill, Count } from "../components/Pill";

export const meta = { step: "Done", status: "" };

export default function Screen() {
  return (
    <>
      <Headline
        center
        y={240}
        width={1150}
        sub="‘Reading reviews’ got a second look today."
        title="Done for now."
      />
      <Row y={450}>
        <Pill>
          Waiting can be rest<Count>3</Count>
        </Pill>
        <Pill>
          Rest on the move<Count>5</Count>
        </Pill>
      </Row>
      <Row y={540}>
        <Pill kind="ghost">Pass it to the next group →</Pill>
      </Row>
    </>
  );
}
