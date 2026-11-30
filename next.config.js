/** @type {import('next').NextConfig} */
module.exports = {
  // 같은 네트워크의 다른 기기(iPad 등)나 이 Mac의 네트워크 주소로 dev 서버를 열 때,
  // HMR 연결이 막히면 Next가 재연결을 12번 시도한 뒤 페이지를 강제로 새로고침한다(→ Waiting으로 돌아감).
  // 사설망 주소와 .local 이름을 허용해 둔다. (next start로 띄운 전시용 빌드에는 해당 없음)
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*", "*.local"],
};
