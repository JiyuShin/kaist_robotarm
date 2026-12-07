// 08b · Group · 건네기 — 진행 바 자리에 밝은 캡슐, 화면 아래 가운데에 고르는 캡슐 둘
// 숫자는 1194×834 캔버스의 px (Figma와 같은 값). x, y = 왼쪽 위 / 떠 있는 캡슐·메모는 가운데.
// 글자·캡슐 크기는 guide/sizes.js. 이 화면만 다르게 하려면 여기서 style을 넘긴다.
import { Row } from "../components/Layout";
import { Headline, Line } from "../components/Text";
import { Pill } from "../components/Pill";

export const meta = { step: "Group", status: "Bring back", voice: "voicing" };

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
      <Row x={0} y={560}>
        <Pill kind="light">Holding it out</Pill>
      </Row>
      <Row y={665}>
        <Pill kind="light">I&apos;ll take it</Pill>
        <Pill>Not now</Pill>
      </Row>
    </>
  );
}
