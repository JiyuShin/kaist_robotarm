// ───────── UI 크기 (여기 숫자만 고치면 된다) ─────────
// 단위는 1194×834 화면(iPad 11″, Figma 프레임)에서 보이는 px.
// 화면이 더 크거나 작으면 화면 전체가 같은 비율로 커지고 작아진다 (스크롤 없음).
// 한 화면만 다르게 하고 싶을 때는 그 화면 파일(guide/screens/…)에서 style로 넘긴다.

export const S = {
  // 페이지 여백: 글자·캡슐 줄이 놓이는 영역의 바깥 여백. 화면 파일의 x={0}은 왼쪽 여백 선, right={0}은 오른쪽 여백 선, y={0}은 위 여백 선
  // (떠 있는 캡슐·메모는 화면 위 한 지점이라 여백과 상관없이 화면 기준 좌표 그대로)
  pageX: 70, // 왼쪽·오른쪽 여백
  pageY: 0, // 위·아래 여백

  // 글자
  bigTitle: 80, // 큰 제목 (화면마다 왼쪽 위의 큰 문장)
  bigTitleLine: 1.2, // 큰 제목 줄 간격 (글자 크기의 배수)
  foot: 36, // 큰 제목 아래 문장
  footGap: 22, // 큰 제목 ↔ 아래 문장 사이
  small: 20, // 작은 줄 (큰 제목 위의 한 줄, 보드 아래 안내)
  smallGap: 10, // 작은 줄 ↔ 큰 제목 사이
  title: 80, // 제목 (가운데 질문, 보드 제목)
  body: 32, // 본문 문장
  lead: 24, // 캡슐 줄 맨 앞 단어 (Seoul, 2030)
  countNum: 48, // Notes의 큰 숫자
  countLabel: 36, // 큰 숫자 옆 'notes read'

  // 캡슐
  pillHeight: 48, // 캡슐 높이
  pillFont: 24, // 캡슐 글자
  pillPad: 22, // 캡슐 좌우 여백
  pillGap: 14, // 캡슐 사이 간격
  floatGhostPad: 36, // 떠 있는 테두리 캡슐의 좌우 여백
  badge: 22, // 캡슐 안 숫자 배지 지름
  badgeFont: 16, // 배지 글자
  noteLabel: 16, // 메모 위의 위치 라벨 (Top left …)
  printWidth: 420, // 출력 진행 바 폭

  // 상단·하단
  stepFont: 12, // 상단 단계 이름
  stepWidth: 54, // 단계 하나의 폭
  status: 13, // 오른쪽 위 상태 글자
  voice: 24, // 하단 'Speak to enter' / 'Listening…'
  hint: 20, // 하단 안내 문구 (Waiting)
};
