// 합성 효과음과 배경음악. 주소에 ?mute 를 붙이면 출력만 0 (저장된 소리 설정은 그대로).
const MUTE = new URLSearchParams(location.search).has('mute');
let ac = null, master = null, musicBus = null, on = true, musicOn = true;

function tone(f0, f1, dur, type = 'sine', vol = 0.3, delay = 0) {
  if (!ac || !on) return;
  voice(master, ac.currentTime + delay, f0, f1, dur, type, vol);
}
function voice(out, t, f0, f1, dur, type, vol, atk = 0.012) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + atk);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(out);
  o.start(t); o.stop(t + dur + 0.03);
}
function noise(dur, vol = 0.2, hp = 1500, delay = 0) {
  if (!ac || !on) return;
  hiss(master, ac.currentTime + delay, dur, vol, hp);
}
function hiss(out, t, dur, vol, hp) {
  const n = Math.floor(ac.sampleRate * dur), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = buf; f.type = 'highpass'; f.frequency.value = hp; g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(out); src.start(t);
}

const SFX = {
  rot: () => tone(950, 1200, 0.05, 'square', 0.04),
  drop: () => tone(520, 300, 0.09, 'triangle', 0.12),
  thud: () => { tone(160, 70, 0.14, 'sine', 0.4); noise(0.05, 0.05, 400); },
  tilt: () => { noise(0.22, 0.06, 900); tone(300, 220, 0.2, 'triangle', 0.05); },
  slide: () => noise(0.12, 0.05, 2500),
  glass: () => { noise(0.45, 0.35, 3000); [1800, 2600, 3400].forEach((f, i) => tone(f, f * 0.7, 0.18, 'triangle', 0.05, i * 0.04)); },
  bad: () => tone(190, 130, 0.18, 'sawtooth', 0.07),
  undo: () => tone(560, 400, 0.09, 'triangle', 0.12),
  click: () => tone(640, 0, 0.05, 'triangle', 0.1),
  lid: () => { tone(300, 180, 0.12, 'sine', 0.35); tone(240, 140, 0.12, 'sine', 0.3, 0.12); },
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0, 0.32, 'triangle', 0.16, 0.25 + i * 0.085)),
  buy: () => [659, 880, 1175].forEach((f, i) => tone(f, 0, 0.22, 'triangle', 0.15, i * 0.07)),
};

// ---------- 배경음악: 통통 튀는 이사 노래 (8마디 두 묶음을 번갈아) ----------
const BPM = 100, STEP = 60 / BPM / 2; // 8분음표
const hz = m => 440 * 2 ** ((m - 69) / 12);
const CH = { C: [48, 64, 67, 72], Am: [45, 64, 69, 72], F: [41, 65, 69, 72], G: [43, 62, 67, 71], Em: [40, 64, 67, 71], Dm: [38, 65, 69, 74] };
const SONG = [
  { ch: ['C', 'Am', 'F', 'G', 'C', 'Em', 'F', 'G'],
    mel: ['76 . 79 . 76 74 72 .', '69 . 72 . 76 . . .', '77 . 76 74 72 . 69 .', '71 . 74 . 67 . . .', '76 . 79 . 84 . 79 .', '76 74 71 . 67 . . .', '69 . 72 . 77 76 74 72', '74 . 71 . 72 . . .'] },
  { ch: ['F', 'C', 'Dm', 'Am', 'F', 'C', 'Dm', 'G'],
    mel: ['81 . 77 . 72 . 77 .', '79 . 76 . 72 . . .', '74 . 77 . 81 79 77 .', '76 . . 72 69 . . .', '72 . 69 72 77 . 81 .', '79 . 76 . 79 . . .', '77 76 74 . 69 . 74 .', '71 . 74 . 79 . . .'] },
];
let timer = 0, nextT = 0, pos = 0;
function schedule() {
  if (!ac || ac.state !== 'running' || !musicOn) return;
  if (nextT < ac.currentTime) nextT = ac.currentTime + 0.08;
  while (nextT < ac.currentTime + 0.5) {
    const total = 128, p = pos % total, sec = SONG[p < 64 ? 0 : 1], bar = Math.floor((p % 64) / 8), s = p % 8;
    const c = CH[sec.ch[bar]], t = nextT + (s % 2 ? STEP * 0.12 : 0); // 살짝 스윙
    if (s === 0 || s === 4) voice(musicBus, t, hz(c[0] + (s === 4 && c[0] < 44 ? 7 : 0)), 0, 0.42, 'triangle', 0.32);
    if (s % 2 === 1 || s === 6) [c[1], c[2], c[3]].forEach((n, i) => voice(musicBus, t + i * 0.012, hz(n), 0, 0.2, 'triangle', 0.055, 0.005));
    if (s % 2 === 1) hiss(musicBus, t, 0.04, 0.03, 6000);
    const m = sec.mel[bar].split(' ')[s];
    if (m !== '.') { voice(musicBus, t, hz(+m), 0, 0.42, 'sine', 0.17, 0.008); voice(musicBus, t, hz(+m + 12), 0, 0.14, 'sine', 0.05, 0.004); }
    nextT += STEP; pos++;
  }
}

export const Sound = {
  get on() { return on; },
  set(sfx, music) {
    on = !!sfx; musicOn = !!music;
    if (musicBus) musicBus.gain.setTargetAtTime(musicOn ? 0.42 : 0, ac.currentTime, 0.08);
  },
  unlock() {
    if (!ac) {
      try {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        master = ac.createGain(); master.gain.value = MUTE ? 0 : 0.6; master.connect(ac.destination);
        musicBus = ac.createGain(); musicBus.gain.value = musicOn ? 0.42 : 0; musicBus.connect(master);
        timer = setInterval(schedule, 120);
        // 화면을 떠나면 소리도 멈춘다
        document.addEventListener('visibilitychange', () => { if (document.hidden) ac.suspend(); else ac.resume(); });
      } catch (e) { ac = null; }
    }
    if (ac && ac.state !== 'running' && !document.hidden) ac.resume();
  },
  play(name) { try { SFX[name]?.(); } catch (e) { /* 소리는 실패해도 게임은 계속 */ } },
  state: () => ({ ctx: ac?.state, pos, timer }),
};

// 진동
let vib = true;
export const Buzz = { set(v) { vib = !!v; }, go(p) { if (vib && !MUTE) try { navigator.vibrate?.(p); } catch (e) { /* 지원 안 함 */ } } };
