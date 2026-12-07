// ───────── 글자 ─────────
// 크기 숫자는 guide/sizes.js에 있다. 여기는 모양(굵기·색·줄 간격)만.
import { S } from "../sizes";
import { W, mark, TEXT } from "./wire";

// 작은 줄: 큰 제목 위의 한 줄, 보드 아래 안내
export function Caption({ style, children }) {
  return (
    <p
      {...mark("Caption", "Text")}
      {...TEXT}
      style={{ margin: 0, fontSize: S.small, color: W.mute, ...style }}
    >
      {children}
    </p>
  );
}

// 본문 문장
export function Body({ mute, style, children }) {
  return (
    <p
      {...mark("Body", "Text")}
      {...TEXT}
      style={{
        margin: 0,
        fontSize: S.body,
        fontWeight: 300,
        color: mute ? W.mute : W.ink,
        ...style,
      }}
    >
      {children}
    </p>
  );
}

// 제목
export function Title({ style, children }) {
  return (
    <p
      {...mark("Title", "Text")}
      {...TEXT}
      style={{
        margin: 0,
        fontSize: S.title,
        fontWeight: 300,
        lineHeight: 1.2,
        textWrap: "balance",
        color: W.ink,
        ...style,
      }}
    >
      {children}
    </p>
  );
}

// 큰 제목
export function BigTitle({ style, children }) {
  return (
    <p
      {...mark("BigTitle", "Text")}
      {...TEXT}
      style={{
        margin: 0,
        fontSize: S.bigTitle,
        fontWeight: 300,
        lineHeight: S.bigTitleLine,
        letterSpacing: "-.01em",
        color: W.ink,
        ...style,
      }}
    >
      {children}
    </p>
  );
}

// 큰 제목 아래 문장
export function Foot({ style, children }) {
  return (
    <p
      {...mark("Foot", "Text")}
      {...TEXT}
      style={{
        margin: `${S.footGap}px 0 0`,
        fontSize: S.foot,
        color: W.mute,
        ...style,
      }}
    >
      {children}
    </p>
  );
}

// 줄바꿈하지 않는 한 줄
export const Line = ({ children }) => (
  <span style={{ whiteSpace: "nowrap" }}>{children}</span>
);

// 캡슐 줄 맨 앞 단어
export function Lead({ style, children }) {
  return (
    <span
      {...mark("Lead", "Text")}
      {...TEXT}
      style={{
        fontSize: S.lead,
        marginRight: 8,
        whiteSpace: "nowrap",
        color: W.ink,
        ...style,
      }}
    >
      {children}
    </span>
  );
}

// 화면 제목 묶음: 작은 줄(sub) + 큰 제목(title) + 아래 문장(foot). x, y = 왼쪽 위 (기본 121, 170)
// center를 주면 가로 가운데. children은 제목 묶음 바로 아래에 이어 붙는다 (숫자, 캡슐 줄 등)
export function Headline({
  x = 6,
  y = 100,
  width, // 안 주면 x부터 화면 오른쪽 끝까지 (center면 화면 폭 전체)
  center,
  sub,
  title,
  foot,
  subStyle,
  titleStyle,
  footStyle,
  children,
}) {
  const place = center
    ? { left: 0, right: 0, marginInline: "auto", width, maxWidth: "100%", textAlign: "center" } // 폭이 여백 안보다 넓어도 가운데에
    : width != null
      ? { left: x, width }
      : { left: x, right: 0 };
  return (
    <div
      {...mark("Headline", "Text")}
      style={{ position: "absolute", top: y, ...place }}
    >
      {sub ? (
        <Caption style={{ marginBottom: S.smallGap, ...subStyle }}>
          {sub}
        </Caption>
      ) : null}
      {title ? <BigTitle style={titleStyle}>{title}</BigTitle> : null}
      {foot ? <Foot style={footStyle}>{foot}</Foot> : null}
      {children}
    </div>
  );
}

// 읽은 메모 수: 큰 숫자 + 'notes read'. asTitle이면 둘 다 큰 제목과 같은 크기 (Follow)
export function Counter({ n, label, asTitle, style }) {
  return (
    <div
      {...mark("Counter", "Text")}
      style={{
        display: "flex",
        alignItems: "baseline",
        gap: 12,
        marginTop: asTitle ? 4 : 16,
        ...style,
      }}
    >
      <span
        {...TEXT}
        style={{
          fontSize: asTitle ? S.bigTitle : S.countNum,
          lineHeight: 1,
          color: W.num,
        }}
      >
        {n}
      </span>
      <span
        {...TEXT}
        style={{
          fontSize: asTitle ? S.bigTitle : S.countLabel,
          fontWeight: 300,
          color: W.mute,
        }}
      >
        {label}
      </span>
    </div>
  );
}
