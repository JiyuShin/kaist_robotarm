// 01 · Waiting — 사람이 다가오기 전: 가운데 문장 두 줄, 하단 안내 문구
// 숫자는 1194×834 캔버스의 px (Figma와 같은 값). x, y = 왼쪽 위 / 떠 있는 캡슐·메모는 가운데.
// 글자·캡슐 크기는 guide/sizes.js. 이 화면만 다르게 하려면 여기서 style을 넘긴다.
import { Center } from "../components/Layout";
import { Title, Body } from "../components/Text";

export const meta = {
  step: "Waiting",
  status: "",
  hint: "The robot will say hello when you come closer",
};

export default function Screen() {
  return (
    <Center y={300}>
      <Title>Step up to the board</Title>
      <Body mute style={{ marginTop: 12 }}>
        Share ideas with the robot on post-its
      </Body>
    </Center>
  );
}
