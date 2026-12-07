// 13b · Done · 다음 그룹 대기 — 가운데 정렬: 대문자 작은 줄 + 큰 제목 두 줄, 배지가 붙은 캡슐 둘
// 숫자는 1194×834 캔버스의 px (Figma와 같은 값). x, y = 왼쪽 위 / 떠 있는 캡슐·메모는 가운데.
// 글자·캡슐 크기는 guide/sizes.js. 이 화면만 다르게 하려면 여기서 style을 넘긴다.
import { Row } from "../components/Layout";
import { Headline } from "../components/Text";
import { Pill, Badge } from "../components/Pill";

export const meta = { step: "Done", status: "" };

export default function Screen() {
  return (
    <>
      {/* 이 화면의 작은 줄만 대문자·11·넓은 자간 */}
      <Headline
        center
        y={200}
        width={1150}
        sub="Rest in Seoul, 2030"
        subStyle={{
          fontSize: 24,
        }}
        title={
          <>
            Waiting for the
            <br />
            next group.
          </>
        }
      />
      <Row y={520}>
        <Pill>
          Waiting can be rest<Badge>3</Badge>
        </Pill>
        <Pill>
          Rest on the move<Badge>5</Badge>
        </Pill>
      </Row>
    </>
  );
}
