// 11a · Place · 둘 곳 묻기 — 작은 줄 + 큰 제목 세 줄, 그 바로 아래 테두리 캡슐 셋
// 숫자는 1194×834 캔버스의 px (Figma와 같은 값). x, y = 왼쪽 위 / 떠 있는 캡슐·메모는 가운데.
// 글자·캡슐 크기는 guide/sizes.js. 이 화면만 다르게 하려면 여기서 style을 넘긴다.
import { Row } from "../components/Layout";
import { Headline } from "../components/Text";
import { Pill } from "../components/Pill";

export const meta = { step: "Place", status: "Group" };

export default function Screen() {
  return (
    <Headline
      sub="No rush, I'll wait"
      title="Where does ‘Time spent getting lost’ go now?"
    >
      {/* 제목 바로 아래 44 띄워서 (제목 크기가 바뀌어도 간격 유지) */}
      <Row flow style={{ marginTop: 60 }}>
        <Pill kind="ghost">Waiting can be rest</Pill>
        <Pill kind="ghost">Rest on the move</Pill>
        <Pill kind="ghost">Keep it on hold</Pill>
      </Row>
    </Headline>
  );
}
