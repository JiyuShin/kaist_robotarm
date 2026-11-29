import Head from "next/head";
import { useEffect } from "react";

export default function RobotArmDisplay() {
  useEffect(() => {
    import("../lib/display/app").then(({ startDisplay }) => startDisplay());
  }, []);

  return (
    <>
      <Head>
        <title>Robot Arm Display</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="stylesheet" href="/styles/display.css" />
      </Head>
      <canvas id="gl" />
      <div className="screen">
        <div className="top">
          <span className="logo" aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/logo.png" alt="" />
          </span>
          <span className="status" id="status" />
        </div>
        <nav className="steps" id="steps" aria-label="Situations" />
        <div id="layer" />
        <div className="bottom">
          <span className="hint" id="hint" />
          <div className="listen" id="listen">
            <span className="mic" aria-hidden="true">
              <i className="x" />
              <i />
              <i />
              <i />
              <i className="x" />
            </span>
            <span className="mic-label" id="mic-label">
              <span className="ma">Speak to enter</span>
              <span className="mb">Listening…</span>
            </span>
          </div>
        </div>
      </div>
    </>
  );
}
