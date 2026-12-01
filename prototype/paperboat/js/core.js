'use strict';
// 종이배 여행 — 문구 · 저장 · 난수 · 소리 · 화면 크기

const LANG = /^ko/i.test(navigator.language || '') ? 'ko' : 'en';
const TXT = {
  ko: {
    title: '종이배 여행', sub: 'A PAPER BOAT JOURNEY',
    start: '떠나기', album: '엽서첩', home: '처음으로', next: '다음 강으로', again: '다시 띄우기', back: '엽서첩으로',
    soundOn: '소리 켜짐', soundOff: '소리 꺼짐', lights: '등불',
    hint: '손끝 쪽으로 배가 천천히 흘러가요', hint2: '아무것도 하지 않아도 괜찮아요',
    paused: '잠시 쉬어 가는 중', resume: '다시 흘러가기',
    more: '더 많은 강이 흘러오는 중…', locked: '아직 닿지 않은 강',
    proto: '프로토타입 0.1', ord: ['첫 번째 강', '두 번째 강', '세 번째 강', '네 번째 강', '다섯 번째 강']
  },
  en: {
    title: 'Paper Boat', sub: 'A QUIET RIVER JOURNEY',
    start: 'Set sail', album: 'Postcards', home: 'Title', next: 'Next river', again: 'Sail again', back: 'Postcards',
    soundOn: 'Sound on', soundOff: 'Sound off', lights: 'Lights',
    hint: 'The boat drifts toward your finger', hint2: 'It’s okay to do nothing at all',
    paused: 'Resting a while', resume: 'Drift on',
    more: 'More rivers are on their way…', locked: 'A river not yet reached',
    proto: 'Prototype 0.1', ord: ['The first river', 'The second river', 'The third river', 'The fourth river', 'The fifth river']
  }
};
function t(k) { const v = TXT[LANG][k]; return v !== undefined ? v : TXT.en[k]; }
function tl(o) { return o[LANG] || o.en; }

// 등불을 여섯 개 모을 때마다 물 위에 떠오르는 말
const WORDS = {
  ko: ['천천히 가도 괜찮아', '숨 한 번, 길게', '오늘도 수고했어', '물은 서두르지 않아', '지금 여기, 이 불빛', '다 잘 될 거야', '잠깐 쉬어 가자', '너는 충분해'],
  en: ['It’s okay to go slowly', 'One long breath', 'You did well today', 'Water never hurries', 'Here, now, this light', 'It will be alright', 'Let’s rest a while', 'You are enough']
};

const SERIF = '"Gowun Batang","Nanum Myeongjo","AppleMyungjo","Batang",serif';

const Q = new URLSearchParams(location.search);
// 개발용: 주소에 ?mute 를 붙이면 저장값은 그대로 두고 소리만 끈다 (테스트할 때 PC에서 소리가 나지 않게)
const MUTE = Q.has('mute');

const Save = {
  key: 'paperboat.v1',
  data: { unlocked: 1, cards: {}, sound: 1, plays: 0, hint: 0 },
  load() { try { const s = JSON.parse(localStorage.getItem(this.key) || 'null'); if (s) Object.assign(this.data, s); } catch (e) {} },
  save() { try { localStorage.setItem(this.key, JSON.stringify(this.data)); } catch (e) {} }
};
Save.load();

// 화면: 논리 좌표 (세로 화면은 폭 420 기준, 가로 화면은 높이 820 기준)
const V = { W: 420, H: 820, S: 1, dpr: 1 };

function rng(seed) {
  let a = (seed >>> 0) || 1;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let q = Math.imul(a ^ (a >>> 15), 1 | a);
    q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q;
    return ((q ^ (q >>> 14)) >>> 0) / 4294967296;
  };
}
function hash3(a, b, c) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = k => k * k * (3 - 2 * k);
const midi = n => 440 * Math.pow(2, (n - 69) / 12);
function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
}
// y 순서로 정렬된 배열에서 y 이상인 첫 칸
function fromY(arr, y) {
  let lo = 0, hi = arr.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m].y < y) lo = m + 1; else hi = m; }
  return lo;
}

// ───────── 소리: 모두 합성음 (물소리 + 느린 건반 + 잔잔한 화음) ─────────
const Sound = {
  ctx: null, master: null, bus: null, sfx: null, padBus: null, water: null,
  mood: null, next: 0, padT: 0, padIdx: 0, pads: [], timer: null, combo: 0, comboT: 0,
  init() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try { this.ctx = new AC(); } catch (e) { this.ctx = null; return; }
      const c = this.ctx;
      this.master = c.createGain(); this.master.gain.value = 0; this.master.connect(c.destination);
      // 메아리
      const d = c.createDelay(2); d.delayTime.value = 0.47;
      const fb = c.createGain(); fb.gain.value = 0.4;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1700;
      const wet = c.createGain(); wet.gain.value = 0.42;
      d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(wet); wet.connect(this.master);
      this.bus = c.createGain(); this.bus.connect(this.master); this.bus.connect(d);
      this.sfx = c.createGain(); this.sfx.connect(this.master); this.sfx.connect(d);
      const plp = c.createBiquadFilter(); plp.type = 'lowpass'; plp.frequency.value = 900;
      this.padBus = c.createGain(); this.padBus.connect(plp); plp.connect(this.master);
      this.startWater();
      this.apply();
      this.timer = setInterval(() => this.tick(), 120);
      if (this.mood) { this.next = c.currentTime + 0.6; this.changePad(); }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  },
  apply() {
    if (!this.master) return;
    const v = (MUTE || !Save.data.sound) ? 0 : 0.8;
    this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.4);
  },
  startWater() {
    const c = this.ctx, n = c.sampleRate * 4, buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
    // 고리 이음매가 튀지 않게 양 끝을 살짝 겹쳐 줄인다
    for (let i = 0; i < 2000; i++) { const k = i / 2000; d[i] *= k; d[n - 1 - i] *= k; }
    const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 620; f.Q.value = 0.4;
    const lfo = c.createOscillator(); lfo.frequency.value = 0.07;
    const lg = c.createGain(); lg.gain.value = 200; lfo.connect(lg); lg.connect(f.frequency);
    const mod = c.createGain(); mod.gain.value = 1;
    const lfo2 = c.createOscillator(); lfo2.frequency.value = 0.11;
    const lg2 = c.createGain(); lg2.gain.value = 0.3; lfo2.connect(lg2); lg2.connect(mod.gain);
    const lvl = c.createGain(); lvl.gain.value = 0.035;
    src.connect(f); f.connect(mod); mod.connect(lvl); lvl.connect(this.master);
    src.start(); lfo.start(); lfo2.start();
    this.water = lvl;
  },
  setWater(v) { if (this.water) this.water.gain.setTargetAtTime(v, this.ctx.currentTime, 1.5); this.waterV = v; },
  setMood(m) {
    if (this.mood === m) return;
    this.mood = m; this.padIdx = 0;
    if (this.ctx) { this.next = this.ctx.currentTime + 0.8; this.changePad(); }
  },
  tick() {
    const c = this.ctx, m = this.mood;
    if (!c || !m) return;
    while (this.next < c.currentTime + 0.4) {
      const sc = m.scale;
      this.key(sc[(Math.random() * sc.length) | 0], this.next, 0.55 + Math.random() * 0.45);
      if (Math.random() < 0.22) this.key(sc[(Math.random() * 4) | 0] - 12, this.next + 0.03, 0.45);
      this.next += m.gap[0] + Math.random() * (m.gap[1] - m.gap[0]);
    }
    if (c.currentTime > this.padT) this.changePad();
  },
  changePad() {
    const c = this.ctx, m = this.mood, now = c.currentTime;
    for (const p of this.pads) {
      p.g.gain.cancelScheduledValues(now); p.g.gain.setValueAtTime(p.g.gain.value, now);
      p.g.gain.linearRampToValueAtTime(0, now + 3.5); p.o.stop(now + 3.7);
    }
    this.pads = [];
    const chord = m.pads[this.padIdx++ % m.pads.length];
    for (const n of chord) for (const det of [-5, 5]) {
      const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = midi(n); o.detune.value = det;
      const g = c.createGain(); g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(m.padVol || 0.016, now + 3.5);
      o.connect(g); g.connect(this.padBus); o.start(now);
      this.pads.push({ o, g });
    }
    this.padT = now + (m.padLen || 9);
  },
  key(n, at, v) {
    const c = this.ctx, f = midi(n);
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f;
    const o2 = c.createOscillator(); o2.type = 'triangle'; o2.frequency.value = f * 2;
    const g2 = c.createGain(); g2.gain.value = 0.12;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.085 * v, at + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 2.8);
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(this.bus);
    o.start(at); o2.start(at); o.stop(at + 2.9); o2.stop(at + 2.9);
  },
  // 등불을 모을 때: 유리 종소리, 연달아 모으면 음계를 따라 올라간다
  bell(v) {
    const c = this.ctx; if (!c) return;
    const now = c.currentTime;
    if (now - this.comboT > 3) this.combo = 0;
    this.comboT = now;
    const sc = (this.mood || MOODS.title).scale;
    const n = sc[this.combo % sc.length] + 12 + 12 * Math.floor(this.combo / sc.length) % 24;
    this.combo++;
    this.chime(n, v || 1);
  },
  chime(n, v) {
    const c = this.ctx; if (!c) return;
    const at = c.currentTime, f = midi(n);
    for (const [m, a, d] of [[1, 1, 2.2], [2.76, 0.32, 1.1], [5.4, 0.1, 0.5]]) {
      const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f * m;
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.1 * a * v, at + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, at + d);
      o.connect(g); g.connect(this.sfx); o.start(at); o.stop(at + d + 0.05);
    }
  },
  bump() {
    const c = this.ctx; if (!c) return;
    const at = c.currentTime;
    const o = c.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(190, at); o.frequency.exponentialRampToValueAtTime(95, at + 0.16);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.07, at + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.25);
    o.connect(g); g.connect(this.sfx); o.start(at); o.stop(at + 0.3);
    this.plip(0.6);
  },
  // 물방울: 위로 올라가는 짧은 사인
  plip(v) {
    const c = this.ctx; if (!c) return;
    const at = c.currentTime, f = 650 + Math.random() * 700;
    const o = c.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(f * 2.3, at + 0.07);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.03 * (v || 1), at + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.1);
    o.connect(g); g.connect(this.sfx); o.start(at); o.stop(at + 0.12);
  },
  arrive() {
    if (!this.ctx) return;
    const sc = (this.mood || MOODS.title).scale;
    sc.slice(0, 6).forEach((n, i) => setTimeout(() => this.chime(n + 12, 0.75), i * 200));
  }
};

const Input = { down: false, x: 0, y: 0, key: 0 };
