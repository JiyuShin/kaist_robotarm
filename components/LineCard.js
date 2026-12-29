import { useEffect, useState } from "react";
import { MAX_CHARS, CREDIT_PER_CHAR } from "@/data/voiceLines";

// 대사 한 줄 카드: ?panel(VoiceLines)과 폰 리모컨(/control)이 같이 쓴다
// line = { key, text, def, at(ms), edited, audio } / 동작은 부모가 넘긴다 (패널: 이 기기에서, 리모컨: PC에 명령)
export default function LineCard({ line, busy, msg, onMake, onAt, onReset, onListen }) {
  const [draft, setDraft] = useState(line.text);
  const [at, setAt] = useState(String(line.at / 1000));
  // 다른 곳(원래대로·다른 기기)에서 바뀌면 입력칸도 따라간다
  useEffect(() => { setDraft(line.text); }, [line.text]);
  useEffect(() => { setAt(String(line.at / 1000)); }, [line.at]);

  const text = draft.replace(/\s+/g, " ").trim();
  const dirty = text !== line.text || !line.audio;
  const tooLong = text.length > MAX_CHARS;
  const credits = Math.max(1, Math.round(text.length * CREDIT_PER_CHAR));
  const atMs = () => Math.max(0, Math.round((Number(at) || 0) * 1000));

  return (
    <div className={line.edited ? "vl-line edited" : "vl-line"}>
      <div className="vl-top">
        <b>{line.key}</b>
        {line.edited ? <span className="vl-tag">고침</span> : null}
        <label className="vl-at">
          <input type="number" inputMode="decimal" min="0" step="0.1" value={at} onChange={(e) => setAt(e.target.value)} onBlur={() => { if (atMs() !== line.at && line.audio) onAt(atMs()); }} />초에
        </label>
      </div>
      <textarea rows={3} value={draft} onChange={(e) => setDraft(e.target.value)} spellCheck={false} />
      <div className="vl-row">
        <span className={tooLong ? "vl-meta bad" : "vl-meta"}>{text.length}자{dirty && text ? ` · 약 ${credits} 크레딧` : ""}{msg ? ` · ${msg}` : ""}</span>
        <div className="vl-btns">
          {line.edited || !line.def ? <button type="button" onClick={onReset} disabled={busy}>{line.def ? "원래대로" : "지우기"}</button> : null}
          <button type="button" onClick={onListen} disabled={busy || !line.audio}>듣기</button>
          <button type="button" className="vl-make" onClick={() => onMake(text, atMs())} disabled={busy || !dirty || !text || tooLong}>{busy ? "…" : "만들기"}</button>
        </div>
      </div>
    </div>
  );
}
