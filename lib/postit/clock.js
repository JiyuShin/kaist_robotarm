// 세션 시계
// 세션 시작부터 지난 '초'를 센다. 멈춤 / 속도 / 특정 시점으로 점프를 지원한다.
// 가짜 로봇과 가짜 AI의 '시간이 걸리는 일'은 전부 이 시계로 예약한다.
// (그래서 촬영 패널에서 속도를 4배로 올리면 세상 전체가 4배로 빨라진다)

export function createClock() {
  let t = 0;
  let speed = 1;
  let playing = false;
  let lastReal = performance.now();
  let timers = []; // { at, fn, id } — at 순서로 정렬해 둔다
  let seq = 0;

  function insert(timer) {
    let i = timers.length;
    while (i > 0 && timers[i - 1].at > timer.at) i--;
    timers.splice(i, 0, timer);
  }

  return {
    now: () => t,
    get speed() { return speed; },
    get playing() { return playing; },

    play() { playing = true; lastReal = performance.now(); },
    pause() { playing = false; },
    setSpeed(s) { speed = s; },

    // 화면 프레임마다 불린다. 실제로 흐른 시간 × 속도만큼 세션 시간을 앞으로 민다.
    advance(realNow) {
      const dt = Math.min((realNow - lastReal) / 1000, 0.25); // 탭이 잠깐 숨겨졌다 돌아와도 크게 튀지 않게
      lastReal = realNow;
      if (!playing) return 0;
      t += dt * speed;
      while (timers.length && timers[0].at <= t) {
        const timer = timers.shift();
        timer.fn();
      }
      return dt * speed;
    },

    // 세션 시각 at에 fn 실행
    at(at, fn) {
      const timer = { at, fn, id: ++seq };
      insert(timer);
      return timer.id;
    },
    // 지금부터 sec초 뒤에 fn 실행
    after(sec, fn) { return this.at(t + sec, fn); },
    // await clock.wait(2) — 세션 시간으로 2초 기다리기
    wait(sec) { return new Promise((resolve) => this.after(sec, resolve)); },
    cancel(id) { timers = timers.filter((x) => x.id !== id); },

    // 처음부터 다시 / 점프할 때: 예약을 모두 지우고 시각을 바꾼다
    reset(toT = 0) { timers = []; t = toT; lastReal = performance.now(); },
  };
}
