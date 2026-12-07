// 03b · Refine · 하나로 좁히기 — 나머지 캡슐이 사라지고 하나만 남은 상태
// 숫자는 1194×834 캔버스의 px (Figma와 같은 값). x, y = 왼쪽 위 / 떠 있는 캡슐·메모는 가운데.
// 글자·캡슐 크기는 guide/sizes.js. 이 화면만 다르게 하려면 여기서 style을 넘긴다.
import { Center } from "../components/Layout";
import { Title, Body } from "../components/Text";
import { FloatPill } from "../components/Pill";

export const meta = { step: "Refine", status: "Listening" };

export default function Screen() {
  return (
    <>
      <Center y={100}>
        <Title>What would you like to talk about on this topic?</Title>
      </Center>
      <Center y={320}>
        <Body mute>
          Whose rest is it? What scene comes to mind? Just say it freely
        </Body>
      </Center>
      <FloatPill x={788} y={655}>
        Plants &amp; nature
      </FloatPill>
    </>
  );
}
