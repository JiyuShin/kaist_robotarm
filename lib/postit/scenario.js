// 시나리오 불러오기
// 주소창 ?scenario=rest-in-seoul 처럼 고를 수 있고, 없으면 multicultural을 쓴다.
// 앱 안의 모든 '내용 문장'(주제, 메모, 로봇의 말)은 여기서 읽은 JSON에서 온다.

export const DEFAULT_SCENARIO = "multicultural";

export function scenarioIdFromUrl() {
  const q = new URLSearchParams(location.search);
  // 파일 이름에 쓸 수 있는 글자만 허용 (경로 장난 방지)
  const id = (q.get("scenario") || DEFAULT_SCENARIO).replace(/[^a-z0-9-_]/gi, "");
  return id || DEFAULT_SCENARIO;
}

export async function loadScenario(id) {
  const res = await fetch(`/postit/scenarios/${id}.json`, { cache: "no-cache" });
  if (!res.ok) throw new Error(`Scenario not found: ${id}`);
  return res.json();
}

// 문장 틀 채우기: "... '{note}' ..." + { note: "메모 글" }
export function fill(tpl, vars = {}) {
  if (!tpl) return "";
  return tpl.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? `{${k}}`));
}

// 배열에서 하나 무작위로
export function pick(arr) {
  return arr && arr.length ? arr[Math.floor(Math.random() * arr.length)] : undefined;
}
