import Head from "next/head";
import { useEffect } from "react";

export default function PostitWithARobot() {
  useEffect(() => {
    document.body.dataset.tone = "idle";
    import("../lib/postit/main").then(({ startPostit }) => startPostit());
  }, []);

  return (
    <>
      <Head>
        <title>Post-it with a Robot</title>
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no"
        />
        <meta name="theme-color" content="#1C182D" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <link rel="stylesheet" href="/styles/postit.css" />
      </Head>
      {/* 빛 (로봇의 얼굴) */}
      <canvas id="light" aria-hidden="true" />
      <div className="grain" aria-hidden="true" />

      <header className="top">
        <div className="orb mark" aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <g stroke="#fff" strokeWidth="1.9" strokeLinecap="round">
              <path d="M12 4v3.5" />
              <path d="M12 16.5V20" />
              <path d="M4 12h3.5" />
              <path d="M16.5 12H20" />
              <path d="M6.6 6.6l2.3 2.3" />
              <path d="M15.1 15.1l2.3 2.3" />
              <path d="M17.4 6.6l-2.3 2.3" opacity=".55" />
              <path d="M8.9 15.1l-2.3 2.3" opacity=".55" />
            </g>
          </svg>
        </div>
        <div className="title" data-title />
        <div />
      </header>

      <main id="face">
        <section className="main" data-main data-layout="center" />
        <div className="float" data-float />
        <div className="pillar-row" data-row />
      </main>

      <footer className="bottom">
        <div className="heard" data-heard />
        <button className="talk" data-talk aria-label="Hold to talk">
          <span className="orb voice-orb">
            <span className="bars">
              <i />
              <i />
              <i />
            </span>
          </span>
          <span data-talk-label />
        </button>
      </footer>

      {/* 모의 진행 버튼 (메인 링크에서만 보임) */}
      <div className="sim" data-sim hidden />
    </>
  );
}
