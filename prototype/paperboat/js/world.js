'use strict';
// 강(장) 정의 · 강줄기 · 배치 생성

const MOODS = {
  title:  { scale: [60, 62, 64, 67, 69, 72, 74, 76], pads: [[48, 55, 64], [45, 52, 60], [41, 48, 57], [43, 50, 59]], gap: [1.6, 3.2], padVol: 0.016 },
  han:    { scale: [62, 64, 66, 69, 71, 74, 76, 78], pads: [[50, 57, 66], [47, 54, 62], [43, 50, 59], [45, 52, 61]], gap: [1.3, 2.8], padVol: 0.016 },
  kyoto:  { scale: [64, 65, 69, 71, 72, 76, 77, 81], pads: [[45, 52, 60], [41, 48, 57], [40, 47, 55], [45, 52, 59]], gap: [1.6, 3.4], padVol: 0.015 },
  ganges: { scale: [62, 63, 66, 67, 69, 70, 73, 74], pads: [[38, 45, 50]], gap: [1.4, 3.0], padVol: 0.02, padLen: 14 }
};

const CHAPTERS = [
  {
    id: 'han', seed: 1103, len: 5200, speed: 38, hw: [90, 110], mA: [44, 0.0019, 18, 0.0047],
    name: { ko: '한강의 밤', en: 'Han River at Night' }, place: { ko: '서울 · 대한민국', en: 'Seoul · Korea' },
    poem: { ko: '다리 위 불빛이 하나씩\n물속으로 내려와 앉았다', en: 'One by one, the lights on the bridge\ncame down to sit in the water' },
    light: 'lotus', edge: ['concrete', 'concrete'], dark: 1,
    pal: {
      bank: '#1d3a3c', bank2: '#2a5150', bank3: '#15282e', water: '#1e2d5e', water2: '#141d44', wlite: '#3a4f8a', shallow: '#4a5f96',
      edge: '#56657f', edgeLite: '#8796b0', edgeDark: '#0a1028', path: '#33495a',
      shimmer: '#ffe0a0', shimmer2: '#a8c8ff', haze: '#3a3f78', glow: 'lighter', ui: '#f6eedd', uiShadow: 'rgba(0,0,20,0.6)', lightCol: '#ffd27a'
    }
  },
  {
    id: 'kyoto', seed: 2207, len: 4800, speed: 34, hw: [66, 80], mA: [30, 0.0016, 12, 0.0052],
    name: { ko: '벚꽃 수로', en: 'Cherry Blossom Canal' }, place: { ko: '교토 · 일본', en: 'Kyoto · Japan' },
    poem: { ko: '꽃잎이 먼저\n길을 알고 있었다', en: 'The petals\nknew the way first' },
    light: 'box', edge: ['stone', 'stone'], dark: 0,
    pal: {
      bank: '#85818c', bank2: '#96919e', bank3: '#727280', water: '#7584b5', water2: '#5d6a9c', wlite: '#c7b5d6', shallow: '#a7a9cf',
      edge: '#b6aca6', edgeLite: '#d8cfc8', edgeDark: '#3e3a50', path: '#a39ca5',
      shimmer: '#ffe0cf', shimmer2: '#fff4f7', haze: '#f6c9c4', glow: 'screen', ui: '#3e3553', uiShadow: 'rgba(255,240,240,0.7)', lightCol: '#ffcf9a'
    }
  },
  {
    id: 'ganges', seed: 3301, len: 5000, speed: 36, hw: [96, 114], mA: [34, 0.0014, 14, 0.0043],
    name: { ko: '갠지스의 새벽', en: 'Dawn on the Ganges' }, place: { ko: '바라나시 · 인도', en: 'Varanasi · India' },
    poem: { ko: '누군가의 소원이\n내 곁에서 나란히 흘러간다', en: 'Someone’s wish\nis drifting right beside me' },
    light: 'diya', edge: ['ghat', 'sand'], dark: 0,
    pal: {
      bank: '#cfae80', bank2: '#dcc193', bank3: '#bb9568', water: '#aaa6c2', water2: '#8e8bb0', wlite: '#f6cfb0', shallow: '#cdbcc6',
      edge: '#c39566', edgeLite: '#e3c08f', edgeDark: '#7d5236', path: null, sand: '#e8d2a4',
      shimmer: '#fff4d2', shimmer2: '#ffe2b0', haze: '#fff0d6', glow: 'screen', ui: '#5a3a28', uiShadow: 'rgba(255,245,225,0.75)', lightCol: '#ffb35c'
    }
  }
];

// 강줄기: 화면 가운데에서 얼마나 비켜 있는지(cx)와 강 폭의 절반(hw)
class River {
  constructor(ch) {
    this.ch = ch;
    const r = rng(ch.seed);
    this.p0 = r() * 6.283; this.p1 = r() * 6.283; this.p2 = r() * 6.283;
  }
  ease(y) { // 시작과 끝에서는 굽이를 줄인다
    const L = this.ch.len;
    return smooth(clamp(y / 500, 0, 1)) * smooth(clamp((L + 250 - y) / 700, 0, 1));
  }
  cx(y) {
    const m = this.ch.mA;
    return (m[0] * Math.sin(y * m[1] + this.p0) + m[2] * Math.sin(y * m[3] + this.p1)) * this.ease(y);
  }
  hw(y) {
    const h = this.ch.hw, L = this.ch.len;
    let w = h[0] + (h[1] - h[0]) * (0.5 + 0.5 * Math.sin(y * 0.0011 + this.p2));
    return w + smooth(clamp((y - (L - 520)) / 440, 0, 1)) * 70; // 끝에서 넓은 못으로
  }
}

function buildChapter(ch) {
  const rv = new River(ch), R = rng(ch.seed * 7 + 3);
  const W = { ch, rv, lights: [], obst: [], lamps: [], props: [], bridges: [], shimmer: [], floats: [], flies: [] };
  const P0 = -700, P1 = ch.len + 1100;
  let sid = 1;
  const prop = o => { o.seed = (ch.seed * 1000 + sid++) >>> 0; if (o.z === undefined) o.z = 0; W.props.push(o); return o; };

  // 다리
  if (ch.id === 'han') {
    for (let y = 1000; y < ch.len - 800; y += 1250) {
      const b = { y, t: 'han', h: 46, piers: [] };
      for (const s of [-1, 1]) {
        const py = y - b.h / 2 - 12;
        const o = { y: py, s, d: -rv.hw(py) * 0.55, r: 10, t: 'pier' };
        W.obst.push(o); b.piers.push(o);
      }
      W.bridges.push(b);
    }
  }
  if (ch.id === 'kyoto') for (let y = 700; y < ch.len - 700; y += 650) W.bridges.push({ y, t: 'arch', h: 20, piers: [] });
  const nearBridge = y => W.bridges.some(b => y > b.y - 90 && y < b.y + 50);

  // 등불: 2~4개씩 완만한 줄로
  let y = 380;
  while (y < ch.len - 650) {
    const n = 2 + ((R() * 3) | 0), u0 = (R() * 2 - 1) * 0.6, du = (R() * 2 - 1) * 0.28;
    for (let i = 0; i < n; i++) {
      const yy = y + i * 46;
      if (nearBridge(yy)) continue;
      W.lights.push({ y: yy, u: clamp(u0 + du * i, -0.78, 0.78), got: 0, ph: R() * 6.28 });
    }
    y += n * 46 + 140 + R() * 170;
  }

  if (ch.id === 'han') {
    for (const s of [-1, 1]) {
      for (let y = P0; y < P1; y += 95) { const yy = y + R() * 10; W.lamps.push({ y: yy, s, d: 24, t: 'street' }); prop({ t: 'lamp', y: yy, s, d: 24 }); }
      for (let y = P0; y < P1; y += 26 + R() * 22) if (R() < 0.75) prop({ t: 'tree', y, s, d: 54 + R() * 40, sz: 10 + R() * 8, cols: ['#1d4842', '#2c6156', '#4d8670'] });
      for (let y = P0; y < P1; y += 58 + R() * 30) prop({ t: 'bldg', y, s, d: 128 + R() * 70, w: 36 + R() * 34, h: 24 + R() * 22 });
    }
    for (let i = 0; i < 70; i++) W.flies.push({ y: P0 + R() * (P1 - P0), s: R() < 0.5 ? -1 : 1, d: 36 + R() * 70, ph: R() * 6.28 });
  }

  if (ch.id === 'kyoto') {
    for (const s of [-1, 1]) {
      for (let y = P0; y < P1;) {
        const w = 36 + R() * 14;
        prop({ t: 'house', y, s, d: w / 2 + 20 + R() * 6, w });
        if (R() < 0.6) W.lamps.push({ y: y + (R() - 0.5) * 10, s, d: 13, t: 'chochin', red: R() < 0.55, ph: R() * 6.28 });
        y += 36 + R() * 10;
      }
      for (let y = P0 + R() * 40; y < P1; y += 50 + R() * 30) prop({ t: 'cherry', y, s, d: 4 + R() * 6, sz: 15 + R() * 6, z: 1 });
    }
    for (let y = P0; y < P1; y += 12 + R() * 14) W.floats.push({ y, u: R() * 2 - 1, rot: R() * 6.28, ph: R() * 6.28, sz: 0.8 + R() * 0.7 });
  }

  if (ch.id === 'ganges') {
    for (let y = P0; y < P1; y += 34 + R() * 26) prop({ t: 'parasol', y, s: -1, d: 16 + R() * 46 });
    for (let y = P0; y < P1; y += 100 + R() * 50) prop({ t: 'temple', y, s: -1, d: 104 + R() * 30, sz: 0.9 + R() * 0.5 });
    for (let y = P0; y < P1; y += 18 + R() * 20) if (R() < 0.7) W.lamps.push({ y, s: -1, d: 6 + R() * 58, t: 'diya', ph: R() * 6.28 });
    for (let y = P0; y < P1; y += 60 + R() * 70) prop({ t: 'tree', y, s: 1, d: 46 + R() * 90, sz: 11 + R() * 8, cols: ['#6c7a3a', '#8a9748', '#b7b56c'] });
    for (let y = 520; y < ch.len - 300; y += 320 + R() * 260) {
      const s = R() < 0.7 ? 1 : -1;
      prop({ t: 'rowboat', y, s, d: -17 });
      W.obst.push({ y, s, d: -17, r: 13, t: 'boat' });
    }
    for (let y = P0; y < P1; y += 12 + R() * 16) W.floats.push({ y, u: R() * 2 - 1, ph: R() * 6.28, sz: 0.8 + R() * 0.6 });
  }

  // 넓은 화면(가로)에서 비지 않도록 강에서 먼 곳도 채운다 (화면 폭만큼만)
  const dMax = Math.max(200, V.W / 2 + 40), F = rng(ch.seed * 13 + 5);
  const pick = a => a[(F() * a.length) | 0];
  if (ch.id === 'han') {
    for (const s of [-1, 1]) for (let d = 235; d < dMax; d += 70 + F() * 30) for (let y = P0; y < P1; y += 56 + F() * 30) {
      if (F() < 0.25) prop({ t: 'tree', y, s, d: d + F() * 20, sz: 10 + F() * 8, cols: ['#1d4842', '#2c6156', '#4d8670'] });
      else prop({ t: 'bldg', y, s, d: d + F() * 10, w: 36 + F() * 30, h: 22 + F() * 24 });
    }
  }
  if (ch.id === 'kyoto') {
    for (const s of [-1, 1]) for (let d = 94; d < dMax; d += 54 + F() * 8) for (let y = P0; y < P1; y += 38 + F() * 8) {
      const r = F();
      if (r < 0.1) prop({ t: 'cherry', y, s, d, sz: 14 + F() * 6, z: 1 });
      else if (r < 0.18) prop({ t: 'tree', y, s, d, sz: 11 + F() * 5, cols: ['#56705a', '#6f8a6a', '#9ab08a'] });
      else prop({ t: 'house', y, s, d: d + (F() - 0.5) * 8, w: 36 + F() * 12 });
    }
  }
  if (ch.id === 'ganges') {
    for (let d = 160; d < dMax; d += 46 + F() * 10) for (let y = P0; y < P1; y += 34 + F() * 12) {
      if (F() < 0.08) prop({ t: 'temple', y, s: -1, d, sz: 0.8 + F() * 0.4 });
      else prop({ t: 'chouse', y, s: -1, d: d + (F() - 0.5) * 10, w: 30 + F() * 14, col: pick(['#e6b98a', '#e8c9a0', '#d9a07a', '#c9b49a', '#e3a98f', '#b9c4b0']) });
    }
    for (let d = 150; d < dMax; d += 70 + F() * 30) for (let y = P0; y < P1; y += 60 + F() * 40) {
      if (F() < 0.3) prop({ t: 'tree', y, s: 1, d, sz: 11 + F() * 8, cols: ['#6c7a3a', '#8a9748', '#b7b56c'] });
      else prop({ t: 'field', y, s: 1, d, w: 50 + F() * 30, h: 40 + F() * 30, col: pick(['#c9c07a', '#b5b96a', '#d8c48a', '#a9b47a']), z: -1 });
    }
  }

  for (let y = P0; y < P1; y += 6 + R() * 4) W.shimmer.push({ y, u: R() * 2 - 1, l: 4 + R() * 12, ph: R() * 6.28, w: R() < 0.5 ? 0 : 1 });

  const byY = (a, b) => a.y - b.y;
  W.lights.sort(byY); W.lamps.sort(byY); W.props.sort(byY); W.floats.sort(byY); W.flies.sort(byY); W.obst.sort(byY);
  return W;
}
