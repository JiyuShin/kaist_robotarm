import Head from "next/head";
import RobotDisplay from "@/components/RobotDisplay";

export default function Home() {
  return (
    <>
      <Head>
        <title>Robot Arm Display</title>
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
        {/* 웹앱: iPad '홈 화면에 추가'로 열면 Safari 주소창 없이 전체 화면으로 */}
        <link rel="manifest" href="/manifest.webmanifest" />
        <meta name="theme-color" content="#191c22" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black" />
        <meta name="apple-mobile-web-app-title" content="Robot Arm" />
        <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
        <link rel="icon" type="image/png" sizes="32x32" href="/icons/favicon-32.png" />
        {[300, 400, 500].map((w) => (
          <link key={w} rel="preload" href={`/fonts/WantedSans-${w}.woff2`} as="font" type="font/woff2" crossOrigin="anonymous" />
        ))}
      </Head>
      <RobotDisplay />
    </>
  );
}
