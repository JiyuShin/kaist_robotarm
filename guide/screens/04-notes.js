// 04 · Notes — 큰 제목 + 읽은 메모 수, 오른쪽에 방금 읽은 메모
// 숫자는 1194×834 캔버스의 px (Figma와 같은 값). x, y = 왼쪽 위 / 떠 있는 캡슐·메모는 가운데.
// 글자·캡슐 크기는 guide/sizes.js. 이 화면만 다르게 하려면 여기서 style을 넘긴다.
import { Headline, Counter } from "../components/Text";
import { NoteCard } from "../components/Pill";

export const meta = { step: "Notes", status: "Write & stick" };

export default function Screen() {
  return (
    <>
      <Headline title="Rest in Seoul, 2030">
        <Counter n={6} label="notes read" />
      </Headline>
      <NoteCard x={836} y={500} label="Bottom right">The ride home is long, and isn&apos;t rest</NoteCard>
    </>
  );
}
