import { useEffect, useState } from "react";

// PC 화면(/?room=… 또는 /?remote)을 처음 열면 뜨는 시작 창
// 폰으로 QR을 찍어 리모컨(/control?room=…)을 열고 → '시작하기'를 누르면 이 클릭으로 소리가 열리고 창이 사라진다
// (브라우저는 사용자가 한 번 눌러야 소리를 내 준다. 시작하기 버튼이 그 한 번)
export default function RemoteStart({ room, status, phones, configured, onStart }) {
  const [url, setUrl] = useState("");
  const [qr, setQr] = useState(null);
  useEffect(() => { setUrl(`${location.origin}/control?room=${room}`); }, [room]);
  useEffect(() => {
    if (!url) return;
    let alive = true;
    import("qrcode-generator").then(({ default: qrcode }) => {
      const q = qrcode(0, "M");
      q.addData(url);
      q.make();
      const n = q.getModuleCount(), cells = [];
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) cells.push([c, r]);
      if (alive) setQr({ n, cells });
    });
    return () => { alive = false; };
  }, [url]);

  const live = configured && status === "live";
  const state = !configured ? ["bad", "리모컨 연결 설정이 없습니다 (Supabase 환경변수)"]
    : status === "error" ? ["bad", "연결하지 못했습니다 · 새로고침해 주세요"]
    : !live ? ["", "연결 중…"]
    : phones ? ["on", phones > 1 ? `리모컨 ${phones}대 연결됨` : "리모컨 연결됨"]
    : ["wait", "폰으로 QR을 찍어 리모컨을 열어 주세요"];
  const canFull = typeof document !== "undefined" && !!document.documentElement.requestFullscreen;

  return (
    <div className="rs" role="dialog" aria-modal="true" aria-labelledby="rs-t">
      <div className="rs-card">
        <div className="rs-qr" aria-label="리모컨 QR 코드">
          {qr ? (
            <svg viewBox={`-2 -2 ${qr.n + 4} ${qr.n + 4}`} shapeRendering="geometricPrecision">
              <rect x="-2" y="-2" width={qr.n + 4} height={qr.n + 4} rx="2.4" fill="#fff" />
              {/* 칸은 정사각형으로 이어 붙인다 (둥근 점 QR은 폰 카메라가 잘 못 읽는 경우가 있다) */}
              <path d={qr.cells.map(([x, y]) => `M${x} ${y}h1v1h-1z`).join("")} fill="#141620" shapeRendering="crispEdges" />
            </svg>
          ) : <i className="rs-qr-wait" />}
        </div>
        <div className="rs-body">
          <p className="rs-k">Robot Arm Display</p>
          <h2 id="rs-t">리모컨과 함께 시작하기</h2>
          <ol className="rs-steps">
            <li><b>폰 카메라로 QR을 찍어</b> 리모컨을 엽니다.</li>
            <li>연결되면 아래 <b>시작하기</b>를 누릅니다. 이 클릭으로 소리가 켜집니다.</li>
            <li>그다음부터 재생·장면·속도·소리·대사는 폰에서 조종합니다.</li>
          </ol>
          <div className={`rs-state ${state[0]}`}><i />{state[1]}</div>
          <div className="rs-btns">
            {canFull ? <button type="button" className="pri" onClick={() => onStart(true)}>전체 화면으로 시작</button> : null}
            <button type="button" className={canFull ? "" : "pri"} onClick={() => onStart(false)}>{canFull ? "창 그대로 시작" : "시작하기"}</button>
          </div>
          <p className="rs-room">방 <code>{room}</code>{url ? <> · <span>{url.replace(/^https?:\/\//, "")}</span></> : null}</p>
        </div>
      </div>
    </div>
  );
}
