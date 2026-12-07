// 05 · Pushed — 큰 제목 두 줄 + 아래 문장
// 숫자는 1194×834 캔버스의 px (Figma와 같은 값). x, y = 왼쪽 위 / 떠 있는 캡슐·메모는 가운데.
// 글자·캡슐 크기는 guide/sizes.js. 이 화면만 다르게 하려면 여기서 style을 넘긴다.
import { Headline } from "../components/Text";

export const meta = { step: "Pushed", status: "" };

export default function Screen() {
  return <Headline width={1075} title={<>Someone is below.<br />Waiting.</>} foot="I'll move again when the space is clear." />;
}
