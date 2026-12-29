// ───────── 현장에서 고친 대사 보관 (이 기기의 브라우저 IndexedDB) ─────────
// 키 = 대사 키 (data/voiceLines.js의 LINES 키). 값 = { key, text, at, ms, audio(ArrayBuffer), cost, savedAt }
// 서버에는 아무것도 남지 않는다: 다른 기기로 옮기거나 프로젝트에 반영하려면 패널의 '내보내기'를 쓴다
const DB = "robot-voice", STORE = "lines";

function open() {
  return new Promise((res, rej) => {
    if (typeof indexedDB === "undefined") return rej(new Error("no indexedDB"));
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: "key" });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function run(mode, fn) {
  const db = await open();
  return new Promise((res, rej) => {
    const tx = db.transaction(STORE, mode);
    const out = fn(tx.objectStore(STORE));
    tx.oncomplete = () => { db.close(); res(out?.result); };
    tx.onerror = () => { db.close(); rej(tx.error); };
  });
}

export const loadEdits = () => run("readonly", (s) => s.getAll()).catch(() => []);
export const saveEdit = (entry) => run("readwrite", (s) => s.put(entry));
export const removeEdit = (key) => run("readwrite", (s) => s.delete(key));

// 내보내기 파일: 대사 문장·시점·음성(mp3, base64)을 담는다 → scripts/voice-import.mjs 로 프로젝트에 반영 (크레딧 0)
export function exportEdits(edits) {
  const b64 = (buf) => {
    const u = new Uint8Array(buf);
    let s = "";
    for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
    return btoa(s);
  };
  const data = {
    exportedAt: new Date().toISOString(),
    lines: edits.map((e) => ({ key: e.key, text: e.text, at: e.at, ms: e.ms, voiceId: e.voiceId, model: e.model, audio: e.audio ? b64(e.audio) : null })),
  };
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: `voice-edits-${data.exportedAt.slice(0, 16).replace(/[:T]/g, "-")}.json` });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
