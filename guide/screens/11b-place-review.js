// 11b · Place · 다시 보기 — 큰 제목 두 줄 + 순위 배지가 붙은 캡슐 셋
// 숫자는 1194×834 캔버스의 px (Figma와 같은 값). x, y = 왼쪽 위 / 떠 있는 캡슐·메모는 가운데.
// 글자·캡슐 크기는 guide/sizes.js. 이 화면만 다르게 하려면 여기서 style을 넘긴다.
import { Row } from "../components/Layout";
import { Headline } from "../components/Text";
import { Pill, Badge } from "../components/Pill";

export const meta = { step: "Place", status: "Group" };

export default function Screen() {
  return (
    <>
      <Headline
        title={
          <>
            Looking again,
            <br />
            biggest impact first.
          </>
        }
      />
      <Row x={0} y={400}>
        <Pill>
          Waiting can be rest<Badge>1</Badge>
        </Pill>
        <Pill>
          Rest on the move<Badge>2</Badge>
        </Pill>
        <Pill>
          Time spent getting lost<Badge>3</Badge>
        </Pill>
      </Row>
    </>
  );
}
