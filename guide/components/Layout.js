// ───────── 자리 잡기 ─────────
// 숫자는 모두 1194×834 캔버스의 px (Figma와 같은 값). x, y = 왼쪽 위 모서리.
import { S } from "../sizes";
import { mark } from "./wire";

// 왼쪽 위(x, y)에 놓는 상자. 오른쪽 끝을 맞추려면 x 대신 right
export function Box({ x, right, y, width, align, style, children }) {
  return (
    <div {...mark("Box", "Layout")} style={{ position: "absolute", left: x, right, top: y, width, textAlign: align, ...style }}>
      {children}
    </div>
  );
}

// 가로 가운데에 놓는 글 상자 (y = 위 끝). 화면 폭 전체를 쓰고 글자만 가운데 정렬한다
// 줄이 바뀌는 폭을 좁히고 싶으면 maxWidth를 준다 (실제 화면은 820)
export function Center({ y, maxWidth, style, children }) {
  return (
    <div {...mark("Center", "Layout")} style={{ position: "absolute", left: 0, right: 0, top: y, marginInline: "auto", maxWidth, textAlign: "center", ...style }}>
      {children}
    </div>
  );
}

// 가로 한 줄 (캡슐 줄). x를 주면 왼쪽부터, right를 주면 오른쪽 끝 맞춤, 둘 다 없으면 가로 가운데
// flow: 위치 없이 앞 요소 바로 아래에 이어 붙인다 (Headline 안에서)
export function Row({ x, right, y, gap = S.pillGap, flow, style, children }) {
  const place = flow
    ? null
    : x != null ? { position: "absolute", left: x, top: y }
    : right != null ? { position: "absolute", right, top: y }
    : { position: "absolute", left: 0, right: 0, top: y, justifyContent: "center" };
  return (
    <div {...mark("Row", "Layout")} style={{ display: "flex", alignItems: "center", flexWrap: "nowrap", gap, ...place, ...style }}>
      {children}
    </div>
  );
}
