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
  row: (n = 1) => { const f = 523 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21][Math.min(9, n - 1)] / 12); tone(f, 0, 0.16, 'triangle', 0.17); tone(f * 1.5, 0, 0.24, 'triangle', 0.12, 0.06); noise(0.05, 0.05, 5000); },
  unlock: () => { tone(900, 1300, 0.05, 'square', 0.05); tone(600, 0, 0.07, 'triangle', 0.2, 0.06); tone(1200, 1600, 0.2, 'triangle', 0.14, 0.12); },
  pal: () => { tone(784, 0, 0.14, 'triangle', 0.13); tone(988, 0, 0.2, 'triangle', 0.13, 0.08); },
  truck: () => { noise(0.2, 0.07, 500); tone(110, 170, 0.22, 'triangle', 0.12); },
  bump: () => { tone(90, 45, 0.2, 'sine', 0.5); noise(0.09, 0.12, 300); tone(140, 60, 0.13, 'square', 0.05, 0.1); },
  tick: () => tone(1050, 0, 0.05, 'square', 0.05),
  boss: () => [392, 392, 523, 659, 784].forEach((f, i) => tone(f, 0, i < 2 ? 0.12 : 0.3, 'triangle', 0.17, [0, 0.13, 0.27, 0.36, 0.45][i])),
  fuse: () => { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, f * 1.02, 0.26, 'triangle', 0.15, i * 0.055)); noise(0.5, 0.05, 6000, 0.3); },
  power: () => [440, 587, 740].forEach((f, i) => tone(f, f * 1.05, 0.12, 'triangle', 0.13, i * 0.05)),
  over: () => [523, 440, 349, 262].forEach((f, i) => tone(f, 0, 0.3, 'triangle', 0.14, i * 0.14)),
  buy: () => [659, 880, 1175].forEach((f, i) => tone(f, 0, 0.22, 'triangle', 0.15, i * 0.07)),
};

// ---------- 배경음악: 통통 튀는 이사 노래 (8마디 두 묶음을 번갈아) ----------
const hz = m => 440 * 2 ** ((m - 69) / 12);
const CH = { C: [48, 64, 67, 72], Am: [45, 64, 69, 72], F: [41, 65, 69, 72], G: [43, 62, 67, 71], Em: [40, 64, 67, 71], Dm: [38, 65, 69, 74], Bb: [46, 65, 70, 74], D: [38, 66, 69, 74], E: [40, 64, 68, 71], Gm: [43, 62, 67, 70] };
// 노래: main 이사 노래 · run 끝없는 이사(빠르게) · home 우리 집(느린 자장가풍) · night 달밤(조용히)
const SONGS = {
  main: { bpm: 100, sec: [
  { ch: ['C', 'Am', 'F', 'G', 'C', 'Em', 'F', 'G'],
    mel: ['76 . 79 . 76 74 72 .', '69 . 72 . 76 . . .', '77 . 76 74 72 . 69 .', '71 . 74 . 67 . . .', '76 . 79 . 84 . 79 .', '76 74 71 . 67 . . .', '69 . 72 . 77 76 74 72', '74 . 71 . 72 . . .'] },
  { ch: ['F', 'C', 'Dm', 'Am', 'F', 'C', 'Dm', 'G'],
    mel: ['81 . 77 . 72 . 77 .', '79 . 76 . 72 . . .', '74 . 77 . 81 79 77 .', '76 . . 72 69 . . .', '72 . 69 72 77 . 81 .', '79 . 76 . 79 . . .', '77 76 74 . 69 . 74 .', '71 . 74 . 79 . . .'] },
] },
  xmas: { bpm: 104, sec: [ // 징글벨 후렴 (1857년, 저작권 없음)
    { ch: ['C', 'C', 'C', 'C', 'F', 'C', 'D', 'G'],
      mel: ['76 . 76 . 76 . . .', '76 . 76 . 76 . . .', '76 . 79 . 72 . . 74', '76 . . . . . . .', '77 . 77 . 77 . . 77', '77 . 76 . 76 . 76 76', '76 . 74 . 74 . 76 .', '74 . . . 79 . . .'] },
    { ch: ['C', 'C', 'C', 'C', 'F', 'C', 'G', 'C'],
      mel: ['76 . 76 . 76 . . .', '76 . 76 . 76 . . .', '76 . 79 . 72 . . 74', '76 . . . . . . .', '77 . 77 . 77 . . 77', '77 . 76 . 76 . 76 76', '79 . 79 . 77 . 74 .', '72 . . . . . . .'] }] },
  run: { bpm: 126, kick: 1, sec: [
    { ch: ['Am', 'F', 'C', 'G', 'Am', 'F', 'G', 'G'],
      mel: ['69 . 72 76 . 76 74 72', '77 . 76 72 . . 69 .', '72 . 76 79 . 79 77 76', '74 . 71 67 . . . .', '69 . 72 76 . 76 77 79', '81 . 79 77 76 . 72 .', '74 74 . 76 77 . 74 .', '71 . 74 . 79 . . .'] },
    { ch: ['F', 'G', 'Em', 'Am', 'F', 'G', 'C', 'E'],
      mel: ['81 81 . 79 77 . 76 .', '79 79 . 77 76 . 74 .', '76 . 71 . 76 77 79 .', '76 . 72 . 69 . . .', '72 . 77 . 81 . 84 .', '83 . 79 . 74 . 79 .', '84 . 79 76 . 79 84 .', '83 . 80 . 76 . . .'] }] },
  flash: { bpm: 150, kick: 1, sec: [ // 60초 포장: 쫓기듯 통통
    { ch: ['C', 'C', 'F', 'G', 'Am', 'F', 'Dm', 'G'],
      mel: ['72 76 79 76 72 76 79 .', '84 . 79 . 76 . 72 .', '77 81 84 81 77 . 72 .', '79 77 74 71 67 . . .', '69 72 76 72 69 72 76 .', '81 . 77 . 72 . 69 .', '74 77 81 77 74 . 77 .', '79 . 79 . 83 . . .'] },
    { ch: ['F', 'G', 'C', 'Am', 'F', 'G', 'C', 'G'],
      mel: ['81 . 81 79 77 . 81 .', '83 . 83 81 79 . 83 .', '84 . 79 . 76 79 84 .', '81 . 76 . 72 . . .', '77 79 81 . 84 . 81 .', '79 81 83 . 86 . 83 .', '84 . 79 76 72 76 79 .', '83 . 79 . 74 . . .'] }] },
  home: { bpm: 76, soft: 1, sec: [
    { ch: ['F', 'Bb', 'F', 'C', 'Dm', 'Bb', 'C', 'F'],
      mel: ['77 . . 72 . . 69 .', '74 . . 70 . . . .', '72 . . 69 . . 77 .', '76 . . . 72 . . .', '77 . . 81 . . 79 .', '77 . . 74 . . . .', '72 . . 74 . . 76 .', '77 . . . . . . .'] },
    { ch: ['Bb', 'F', 'Gm', 'Dm', 'Bb', 'F', 'C', 'F'],
      mel: ['82 . . 81 . . 77 .', '81 . . 77 . . . .', '79 . . 74 . . 70 .', '69 . . 74 . . . .', '74 . . 77 . . 82 .', '81 . . 77 . . 72 .', '76 . . 79 . . 76 .', '77 . . . . . . .'] }] },
  night: { bpm: 84, soft: 1, sec: [
    { ch: ['Am', 'Em', 'F', 'C', 'Dm', 'Am', 'E', 'Am'],
      mel: ['76 . . . 72 . 69 .', '71 . . . 67 . . .', '69 . 72 . 77 . . .', '76 . . . . . . .', '74 . 77 . 81 . 77 .', '76 . . . 72 . . .', '71 . 74 . 80 . 76 .', '69 . . . . . . .'] },
    { ch: ['F', 'G', 'Em', 'Am', 'F', 'Dm', 'E', 'E'],
      mel: ['81 . . . 77 . 72 .', '79 . . . 74 . . .', '79 . 76 . 71 . . .', '72 . . . 76 . . .', '77 . 81 . 84 . . .', '81 . 77 . 74 . . .', '76 . . . 80 . . .', '83 . . . . . . .'] }] },
};
let song = SONGS.main;
let timer = 0, nextT = 0, pos = 0;
function schedule() {
  if (!ac || ac.state !== 'running' || !musicOn) return;
  if (nextT < ac.currentTime) nextT = ac.currentTime + 0.08;
  while (nextT < ac.currentTime + 0.5) {
    const STEP = 60 / song.bpm / 2, total = 128, p = pos % total, sec = song.sec[p < 64 ? 0 : 1], bar = Math.floor((p % 64) / 8), s = p % 8;
    const c = CH[sec.ch[bar]], t = nextT + (s % 2 && !song.soft ? STEP * 0.12 : 0); // 살짝 스윙
    if (s === 0 || s === 4) voice(musicBus, t, hz(c[0] + (s === 4 && c[0] < 44 ? 7 : 0)), 0, 0.42, 'triangle', 0.32);
    if (song.kick && s % 2 === 0) voice(musicBus, t, s % 4 ? 180 : 120, 45, 0.11, 'sine', s % 4 ? 0.12 : 0.34, 0.004);
    if (song.soft) { if (s < 6) voice(musicBus, t, hz(c[1 + [0, 1, 2, 1, 2, 1][s]]), 0, 0.5, 'sine', 0.075, 0.02); }
    else if (s % 2 === 1 || s === 6) [c[1], c[2], c[3]].forEach((n, i) => voice(musicBus, t + i * 0.012, hz(n), 0, 0.2, 'triangle', 0.055, 0.005));
    if (s % 2 === 1 && !song.soft) hiss(musicBus, t, 0.04, 0.03, 6000);
    const m = sec.mel[bar].split(' ')[s];
    if (m !== '.') { voice(musicBus, t, hz(+m), 0, song.soft ? 0.9 : 0.42, 'sine', 0.17, 0.008); voice(musicBus, t, hz(+m + 12), 0, 0.14, 'sine', 0.05, 0.004); }
    nextT += STEP; pos++;
  }
}

export const Sound = {
  get on() { return on; },
  set(sfx, music) {
    on = !!sfx; musicOn = !!music;
    if (musicBus) musicBus.gain.setTargetAtTime(musicOn ? 0.42 : 0, ac.currentTime, 0.08);
  },
  song(n) { // 장면이 바뀌면 음악도 (같은 노래면 그대로 이어진다)
    const s = SONGS[n] || SONGS.main; if (s === song) return;
    song = s; pos = 0; if (ac) { nextT = ac.currentTime + 0.35; }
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
  play(name, v) { try { SFX[name]?.(v); } catch (e) { /* 소리는 실패해도 게임은 계속 */ } },
  state: () => ({ ctx: ac?.state, pos, timer }),
};

// 진동
let vib = true;
export const Buzz = { set(v) { vib = !!v; }, go(p) { if (vib && !MUTE) try { navigator.vibrate?.(p); } catch (e) { /* 지원 안 함 */ } } };
