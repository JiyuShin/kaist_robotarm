# kaist_robotarm — Robot Arm Display

Next.js(Pages Router, JavaScript) 웹사이트로 옮긴 Claude 아티팩트
[Robot Arm Display](https://claude.ai/artifact/21ddVMNkuNmnUj9CqB2Rwx).

포스트잇 보드 앞에서 사람들과 아이디어를 나누는 로봇 팔의 "얼굴" 화면입니다.
WebGL로 그린 빛의 구(지평선)가 숨 쉬고, 상황(Waiting → Listening → … → Done)마다
문장과 캡슐 버튼이 이어지는 애니메이션으로 바뀝니다.

## 페이지

| 경로 | 내용 |
| --- | --- |
| `/` | Robot Arm Display — 18개 상황 슬라이드. 위쪽 게이지 클릭, 캡슐 버튼, ←/→ 키로 이동. `/#insight`는 마지막 장면부터 시작 |
| `/postit` | Post-it with a Robot — 시나리오 기반 앱. 가짜 로봇(MockRobot)·가짜 AI(MockAI)로 동작하며 오른쪽 아래 Simulate 버튼으로 진행. `?scenario=rest-in-seoul`, `?auto=1`, `?t=120`, `?gl=0` 지원 |

외부 API나 키는 필요 없습니다. 로봇·AI는 원본 아티팩트에 들어 있던 목업 모듈이 그대로 대신합니다.

## 실행

```bash
yarn install
yarn dev        # http://localhost:3000
yarn build && yarn start
```

## 구조

- `pages/index.js`, `pages/postit.js` — 원본 HTML 마크업을 JSX로 옮기고, 마운트 후 원본 스크립트를 실행
- `lib/display/app.js` — Robot Arm Display 스크립트(슬라이드, 전환 애니메이션, WebGL 셰이더)
- `lib/postit/` — Post-it 앱 모듈(시계·버스·두뇌·장면 넘기기·목업 로봇/AI·UI)
- `public/styles/` — 각 페이지 전용 CSS(서로 선택자가 겹쳐서 페이지별로 불러옴)
- `public/postit/scenarios/` — 시나리오 JSON
- `public/fonts/` — 아티팩트에 내장돼 있던 Wanted Sans 서브셋

원본 아티팩트에 파일이 없던 `?panel=1`(보드 뷰 패널), `?director=1`(촬영용 패널), 서비스 워커는 빠져 있습니다.
