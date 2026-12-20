// 작은 합성 효과음. 주소에 ?mute 를 붙이면 출력만 0 (저장된 소리 설정은 그대로).
const MUTE = new URLSearchParams(location.search).has('mute');
let ac = null, master = null, on = true;

function tone(f0, f1, dur, type = 'sine', vol = 0.3, delay = 0) {
  if (!ac || !on) return;
  const t = ac.currentTime + delay;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master);
  o.start(t); o.stop(t + dur + 0.03);
}

function noise(dur, vol = 0.2, hp = 1500, delay = 0) {
  if (!ac || !on) return;
  const t = ac.currentTime + delay;
  const n = Math.floor(ac.sampleRate * dur), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = buf; f.type = 'highpass'; f.frequency.value = hp; g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(master); src.start(t);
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
};

export const Sound = {
  get on() { return on; },
  set(v) { on = !!v; },
  unlock() {
    if (!ac) {
      try {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        master = ac.createGain();
        master.gain.value = MUTE ? 0 : 0.6;
        master.connect(ac.destination);
      } catch (e) { ac = null; }
    }
    if (ac && ac.state === 'suspended') ac.resume();
  },
  play(name) { try { SFX[name]?.(); } catch (e) { /* 소리는 실패해도 게임은 계속 */ } },
};
