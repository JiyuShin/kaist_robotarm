// 10c · On hold · 기다리기 — 10b에 화면 아래 가운데 밝은 캡슐(No rush, I'll wait)이 더해진 상태
// 숫자는 1194×834 캔버스의 px (Figma와 같은 값). x, y = 왼쪽 위 / 떠 있는 캡슐·메모는 가운데.
// 글자·캡슐 크기는 guide/sizes.js. 이 화면만 다르게 하려면 여기서 style을 넘긴다.
import { Row } from "../components/Layout";
import { Headline } from "../components/Text";
import { Pill } from "../components/Pill";

export const meta = { step: "On hold", status: "Group", voice: "voicing" };

export default function Screen() {
  return (
    <>
      <Headline
        title={
          <>
            Is ‘Time spent getting lost’
            <br />
            closer to Waiting can be rest
            <br />
            or Rest on the move?
          </>
        }
      />
      <Row x={0} y={460}>
        <Pill>Waiting can be rest</Pill>
        <Pill>Rest on the move</Pill>
        <Pill kind="ghost">Move it on the board</Pill>
      </Row>
      <Row y={665}>
        <Pill kind="light">No rush, I&apos;ll wait</Pill>
      </Row>
    </>
  );
}
