import { useEffect, useState } from "react";
import { voiceEdits, loadVoiceEdits, onVoiceEdits } from "@/lib/robotVoice";
import { exportEdits } from "@/lib/voiceStore";
import { lineInfo, generateLine, setLineAt, resetLine, previewLine, stopPreview } from "@/lib/voiceEdit";
import LineCard from "@/components/LineCard";

// ?panel의 '대사' 탭: 지금 장면의 대사를 고치고 → 만들기(ElevenLabs, 크레딧 사용) → 듣기
// 고친 대사는 이 기기 브라우저에 저장되어 화면 재생에 바로 쓰인다. 프로젝트에 반영하려면 '내보내기' → scripts/voice-import.mjs
export default function VoiceLines({ label, volume = 1 }) {
  const [, setTick] = useState(0);
  const [extra, setExtra] = useState([]);   // 이 장면에 새로 추가했지만 아직 만들지 않은 줄
  const [msgs, setMsgs] = useState({});
  const [busy, setBusy] = useState(null);
  useEffect(() => {
    loadVoiceEdits();
    const off = onVoiceEdits(() => setTick((n) => n + 1));
    return () => { off(); stopPreview(); };
  }, []);
  useEffect(() => { setExtra([]); setMsgs({}); }, [label]);

  const lines = lineInfo(label);
  const all = [...lines, ...extra.filter((k) => !lines.some((l) => l.key === k)).map((k) => ({ key: k, text: "", def: "", at: 300, ms: 0, edited: false, audio: false }))];
  const say = (key, msg) => setMsgs((m) => ({ ...m, [key]: msg }));
  const run = async (key, fn) => { setBusy(key); const r = await fn(); setBusy(null); say(key, r.msg); return r; };

  return (
    <div className="vl">
      {all.length ? all.map((l) => (
        <LineCard
          key={l.key}
          line={l}
          busy={busy === l.key}
          msg={msgs[l.key]}
          onMake={(text, at) => run(l.key, async () => { say(l.key, "만드는 중…"); const r = await generateLine(l.key, text, at); if (r.ok) previewLine(l.key, volume); return r; })}
          onAt={(at) => run(l.key, () => setLineAt(l.key, at))}
          onReset={() => run(l.key, async () => { const r = await resetLine(l.key); if (!l.def) setExtra((x) => x.filter((e) => e !== l.key)); return r; })}
          onListen={() => run(l.key, () => previewLine(l.key, volume))}
        />
      )) : <p className="vl-empty">이 장면에는 대사가 없습니다.</p>}
      <button type="button" className="vl-add" onClick={() => setExtra((x) => [...x, nextKey(label, all.map((l) => l.key))])}>+ 대사 추가</button>
      <div className="vl-foot">
        <span>이 기기에 고친 대사 {voiceEdits().length}개</span>
        <button type="button" disabled={!voiceEdits().length} onClick={() => exportEdits(voiceEdits())}>내보내기</button>
      </div>
    </div>
  );
}

function nextKey(label, keys) {
  if (!keys.includes(label)) return label;
  let n = 2;
  while (keys.includes(`${label} ${n}`)) n++;
  return `${label} ${n}`;
}
