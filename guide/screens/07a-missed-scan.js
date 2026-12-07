// 07a · Missed · 보드 훑기 — 왼쪽 보드(제목·줄·작은 줄)와 오른쪽 보드(제목·줄·작은 줄)
// 숫자는 1194×834 캔버스의 px (Figma와 같은 값). x, y = 왼쪽 위 / 떠 있는 캡슐·메모는 가운데.
// 글자·캡슐 크기는 guide/sizes.js. 이 화면만 다르게 하려면 여기서 style을 넘긴다.
import { Box, Row } from "../components/Layout";
import { Title, Caption, Lead } from "../components/Text";
import { Pill } from "../components/Pill";

export const meta = { step: "Missed", status: "Bring back" };

export default function Screen() {
  return (
    <>
      {/* 왼쪽 보드 */}
      <Box x={0} y={100}>
        <Title>Checking the left board</Title>
      </Box>
      <Row x={0} y={220}>
        {/* 이 화면의 앞 단어만 더 크게 */}
        <Lead style={{ fontSize: 29, marginRight: 16 }}>Seoul is</Lead>
        <Pill>Too few places to rest</Pill>
        <Pill>What gets in the way of rest</Pill>
      </Row>
      <Box x={0} y={300}>
        <Caption>9 of 12 read</Caption>
      </Box>

      {/* 오른쪽 보드 (오른쪽 끝에서 120) */}
      <Box right={0} y={480} align="right">
        <Title>Where you&apos;re looking</Title>
      </Box>
      <Row right={0} y={600}>
        <Pill>Urban plants and daylight</Pill>
        <Pill kind="ghost">+ Still adding</Pill>
      </Row>
      <Box right={0} y={680} align="right">
        <Caption>Leaving this spot in 3:12</Caption>
      </Box>
    </>
  );
}
