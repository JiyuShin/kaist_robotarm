// 02 · Listening — 질문 + 키워드 한 줄(앞 단어 + 캡슐 셋)
// 숫자는 1194×834 캔버스의 px (Figma와 같은 값). x, y = 왼쪽 위 / 떠 있는 캡슐·메모는 가운데.
// 글자·캡슐 크기는 guide/sizes.js. 이 화면만 다르게 하려면 여기서 style을 넘긴다.
import { Center, Row } from "../components/Layout";
import { Title, Lead } from "../components/Text";
import { Pill } from "../components/Pill";

export const meta = { step: "Listening", status: "Listening" };

export default function Screen() {
  return (
    <>
      <Center y={200}>
        <Title>What shall we talk about today?</Title>
      </Center>
      <Row y={454}>
        <Lead>Seoul, 2030</Lead>
        <Pill>Purpose: ideas about rest</Pill>
        <Pill>4 people, 30 min</Pill>
        <Pill kind="ghost">+ Add context</Pill>
      </Row>
    </>
  );
}
