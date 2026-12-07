// ───────── UI 크기 가이드(/guide)에서 보여 줄 화면 목록 ─────────
// 화면 구성은 Figma 보드(배포 기준)와 같은 21장. 한 단계 안에서 화면이 바뀌는 경우 a·b·c로 나눈다.
// 화면마다 파일이 따로 있고(guide/screens/…), 공통 부품은 guide/components/에 있다.
import * as s01 from "./screens/01-waiting";
import * as s02 from "./screens/02-listening";
import * as s03a from "./screens/03a-refine";
import * as s03b from "./screens/03b-refine-keeper";
import * as s04 from "./screens/04-notes";
import * as s05 from "./screens/05-pushed";
import * as s06 from "./screens/06-follow";
import * as s07a from "./screens/07a-missed-scan";
import * as s07b from "./screens/07b-missed-notes";
import * as s08a from "./screens/08a-group-print";
import * as s08b from "./screens/08b-group-offer";
import * as s08c from "./screens/08c-group-take";
import * as s09 from "./screens/09-direction";
import * as s10a from "./screens/10a-hold-pick";
import * as s10b from "./screens/10b-hold-ask";
import * as s10c from "./screens/10c-hold-wait";
import * as s11a from "./screens/11a-place-ask";
import * as s11b from "./screens/11b-place-review";
import * as s12 from "./screens/12-placed";
import * as s13a from "./screens/13a-done-summary";
import * as s13b from "./screens/13b-done-handoff";

export const GUIDE_PARTS = [
  { part: 1, name: "만나서 주제 정하기" },
  { part: 2, name: "메모를 읽고, 놓친 것 챙기기" },
  { part: 3, name: "묶고, 정리하고, 넘기기" },
];

const S = (id, part, _step, title, file, mod) => ({ id, part, title, file: `guide/screens/${file}.js`, Screen: mod.default, meta: mod.meta || {} });

export const GUIDE_SCREENS = [
  S("01", 1, "Waiting", "Waiting", "01-waiting", s01),
  S("02", 1, "Listening", "Listening", "02-listening", s02),
  S("03a", 1, "Refine", "Refine · 장면 듣기", "03a-refine", s03a),
  S("03b", 1, "Refine", "Refine · 하나로 좁히기", "03b-refine-keeper", s03b),

  S("04", 2, "Notes", "Notes", "04-notes", s04),
  S("05", 2, "Pushed", "Pushed", "05-pushed", s05),
  S("06", 2, "Follow", "Follow", "06-follow", s06),
  S("07a", 2, "Missed", "Missed · 보드 훑기", "07a-missed-scan", s07a),
  S("07b", 2, "Missed", "Missed · 놓친 메모", "07b-missed-notes", s07b),
  S("08a", 2, "Group", "Group · 출력", "08a-group-print", s08a),
  S("08b", 2, "Group", "Group · 건네기", "08b-group-offer", s08b),
  S("08c", 2, "Group", "Group · 받아 가기", "08c-group-take", s08c),

  S("09", 3, "Direction", "Direction", "09-direction", s09),
  S("10a", 3, "On hold", "On hold · 집어 들기", "10a-hold-pick", s10a),
  S("10b", 3, "On hold", "On hold · 묻기", "10b-hold-ask", s10b),
  S("10c", 3, "On hold", "On hold · 기다리기", "10c-hold-wait", s10c),
  S("11a", 3, "Place", "Place · 둘 곳 묻기", "11a-place-ask", s11a),
  S("11b", 3, "Place", "Place · 다시 보기", "11b-place-review", s11b),
  S("12", 3, "Placed", "Placed", "12-placed", s12),
  S("13a", 3, "Done", "Done · 오늘 정리", "13a-done-summary", s13a),
  S("13b", 3, "Done", "Done · 다음 그룹 대기", "13b-done-handoff", s13b),
];
