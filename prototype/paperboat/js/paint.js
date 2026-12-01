'use strict';
// 수채화 붓질 도우미 · 강 타일 · 소품 · 엽서 그림 · 종이배

// ───────── 붓질 도우미 ─────────
function smoothPath(g, pts) {
  const n = pts.length;
  g.moveTo((pts[0][0] + pts[n - 1][0]) / 2, (pts[0][1] + pts[n - 1][1]) / 2);
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n];
    g.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
  }
  g.closePath();
}
// 물감 얼룩: 모양이 조금씩 다른 반투명 덩어리를 겹쳐 칠해 가장자리가 진해지게
function blob(g, x, y, rx, ry, col, a, R, layers) {
  g.fillStyle = col;
  const L = layers || 3;
  for (let l = 0; l < L; l++) {
    const sc = 1 - l * 0.16, ph = R() * 6.283, pts = [];
    for (let i = 0; i < 9; i++) {
      const an = ph + i / 9 * 6.283, k = sc * (0.82 + R() * 0.3);
      pts.push([x + Math.cos(an) * rx * k, y + Math.sin(an) * ry * k]);
    }
    g.globalAlpha = a; g.beginPath(); smoothPath(g, pts); g.fill();
  }
  g.globalAlpha = 1;
}
function rectPts(x, y, w, h) { return [[x, y], [x + w / 2, y], [x + w, y], [x + w, y + h / 2], [x + w, y + h], [x + w / 2, y + h], [x, y + h], [x, y + h / 2]]; }
function wash(g, pts, col, a, R, j, layers) {
  j = j === undefined ? 1.2 : j;
  g.fillStyle = col; g.strokeStyle = col; g.lineWidth = 0.8;
  for (let l = 0; l < (layers || 2); l++) {
    g.beginPath();
    pts.forEach((p, i) => { const x = p[0] + (R() - 0.5) * j * 2, y = p[1] + (R() - 0.5) * j * 2; i ? g.lineTo(x, y) : g.moveTo(x, y); });
    g.closePath(); g.globalAlpha = a; g.fill(); g.globalAlpha = a * 0.5; g.stroke();
  }
  g.globalAlpha = 1;
}
function ell(g, x, y, rx, ry, rot) { g.beginPath(); g.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot || 0, 0, 6.2832); }
function line(g, x1, y1, x2, y2) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }

function makeCanvas(w, h) {
  const k = V.S * V.dpr, cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.ceil(w * k)); cv.height = Math.max(1, Math.ceil(h * k));
  const g = cv.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0);
  return { cv, g, k };
}

// 종이 결 (화면 전체에 곱하기로 얹는다)
const Paper = {
  cv: null, pats: new WeakMap(),
  init() {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'), im = g.createImageData(256, 256), R = rng(77);
    for (let i = 0; i < im.data.length; i += 4) { const v = 238 + R() * 17; im.data[i] = v; im.data[i + 1] = v - 1; im.data[i + 2] = v - 5; im.data[i + 3] = 255; }
    g.putImageData(im, 0, 0);
    g.strokeStyle = '#8a7a60'; g.lineWidth = 0.5;
    for (let i = 0; i < 160; i++) {
      const x = R() * 256, y = R() * 256, a = R() * 6.28, l = 4 + R() * 14;
      g.globalAlpha = 0.05 + R() * 0.05; line(g, x, y, x + Math.cos(a) * l, y + Math.sin(a) * l);
    }
    g.fillStyle = '#7a6a50';
    for (let i = 0; i < 26; i++) {
      const x = R() * 256, y = R() * 256, r = 8 + R() * 26;
      g.globalAlpha = 0.025;
      for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) { g.beginPath(); g.arc(x + dx, y + dy, r, 0, 7); g.fill(); }
    }
    this.cv = c;
  },
  over(g, w, h, a) {
    let p = this.pats.get(g);
    if (!p) { p = g.createPattern(this.cv, 'repeat'); this.pats.set(g, p); }
    g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = a === undefined ? 1 : a;
    g.fillStyle = p; g.fillRect(0, 0, w, h); g.restore();
  }
};

// 빛 번짐: 색마다 한 번 그려 두고 늘려 쓴다
const Glow = {
  cache: {},
  get(col) {
    if (!this.cache[col]) {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, hexA(col, 1)); gr.addColorStop(0.18, hexA(col, 0.6)); gr.addColorStop(0.45, hexA(col, 0.2)); gr.addColorStop(1, hexA(col, 0));
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      this.cache[col] = c;
    }
    return this.cache[col];
  },
  draw(g, x, y, r, col, a) { g.globalAlpha = clamp(a, 0, 1); g.drawImage(this.get(col), x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; }
};
// 빛은 모아 두었다가 맨 위에 한꺼번에 더한다
const Glows = {
  list: [],
  add(x, y, r, col, a) { this.list.push(x, y, r, col, a); },
  flush(g, mode) {
    g.save(); g.globalCompositeOperation = mode || 'lighter';
    const L = this.list;
    for (let i = 0; i < L.length; i += 5) Glow.draw(g, L[i], L[i + 1], L[i + 2], L[i + 3], L[i + 4]);
    g.restore(); L.length = 0;
  }
};

// ───────── 강 타일 (위에서 내려다본 그림, 한 번 그려 두고 스크롤) ─────────
const TILE = 360;

function edgeLine(g, ys, Y, bx, s, d, w, col, a) {
  if (!col) return;
  g.beginPath();
  ys.forEach((y, i) => { const x = bx(y, s, d); i ? g.lineTo(x, Y(y)) : g.moveTo(x, Y(y)); });
  g.globalAlpha = a; g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); g.globalAlpha = 1;
}
function edgeStyle(g, world, s, ys, Y, bx, style) {
  const P = world.ch.pal;
  edgeLine(g, ys, Y, bx, s, -6, 10, P.shallow, 0.3);
  if (style === 'concrete') {
    edgeLine(g, ys, Y, bx, s, 5, 10, P.edge, 0.85);
    edgeLine(g, ys, Y, bx, s, 10.5, 1.6, P.edgeLite, 0.45);
    edgeLine(g, ys, Y, bx, s, 40, 12, P.path, 0.75);
    edgeLine(g, ys, Y, bx, s, 40, 0.8, P.edgeLite, 0.2);
  } else if (style === 'stone') {
    edgeLine(g, ys, Y, bx, s, 4, 9, P.edge, 0.9);
    edgeLine(g, ys, Y, bx, s, 17, 9, P.path, 0.55);
    g.strokeStyle = P.edgeDark; g.lineWidth = 0.7; g.globalAlpha = 0.3;
    for (let y = Math.ceil(ys[0] / 13) * 13; y <= ys[ys.length - 1]; y += 13) line(g, bx(y, s, 0), Y(y), bx(y, s, 8.5), Y(y));
    g.globalAlpha = 1;
  } else if (style === 'ghat') {
    for (let d = 4; d < 78; d += 7) {
      edgeLine(g, ys, Y, bx, s, d, 6.5, P.edge, 0.5);
      edgeLine(g, ys, Y, bx, s, d + 3.2, 1.1, P.edgeDark, 0.22);
    }
    // 가트 사이 경계
    g.strokeStyle = P.edgeDark; g.lineWidth = 2; g.globalAlpha = 0.18;
    for (let y = Math.ceil(ys[0] / 170) * 170; y <= ys[ys.length - 1]; y += 170) line(g, bx(y, s, 0), Y(y), bx(y, s, 80), Y(y));
    g.globalAlpha = 1;
  } else if (style === 'sand') {
    edgeLine(g, ys, Y, bx, s, 7, 16, P.sand, 0.7);
    edgeLine(g, ys, Y, bx, s, 20, 14, P.sand, 0.3);
  }
  edgeLine(g, ys, Y, bx, s, 0, 2.2, P.edgeDark, 0.45);
}

function paintTile(world, ti) {
  const { ch, rv } = world, P = ch.pal, W = V.W;
  const { cv, g } = makeCanvas(W, TILE);
  const y0 = ti * TILE, y1 = y0 + TILE;
  const Y = y => y1 - y;
  const bx = (y, s, d) => W / 2 + rv.cx(y) + s * (rv.hw(y) + d);

  // 1. 땅
  g.fillStyle = P.bank; g.fillRect(0, 0, W, TILE);
  const C = 40;
  for (let j = Math.floor((y0 - 50) / C); j <= Math.ceil((y1 + 50) / C); j++) {
    for (let i = Math.floor((-W / 2 - 50) / C); i <= Math.ceil((W / 2 + 50) / C); i++) {
      const R = rng(hash3(i, j, ch.seed));
      blob(g, W / 2 + i * C + R() * C, Y(j * C + R() * C), 18 + R() * 22, 12 + R() * 14, R() < 0.5 ? P.bank2 : P.bank3, 0.16, R, 2);
    }
  }
  // 2. 강물
  const ys = [];
  for (let y = y0 - 12; y <= y1 + 12; y += 6) ys.push(y);
  const riverPath = sc => {
    g.beginPath();
    ys.forEach((y, i) => { const x = W / 2 + rv.cx(y) - rv.hw(y) * sc; i ? g.lineTo(x, Y(y)) : g.moveTo(x, Y(y)); });
    for (let i = ys.length - 1; i >= 0; i--) { const y = ys[i]; g.lineTo(W / 2 + rv.cx(y) + rv.hw(y) * sc, Y(y)); }
    g.closePath();
  };
  riverPath(1); g.fillStyle = P.water; g.fill();
  g.fillStyle = P.water2;
  for (const sc of [0.8, 0.62, 0.42]) { riverPath(sc); g.globalAlpha = 0.2; g.fill(); }
  g.globalAlpha = 1;
  g.save(); riverPath(1); g.clip();
  for (let j = Math.floor((y0 - 60) / 26); j <= Math.ceil((y1 + 60) / 26); j++) {
    const R = rng(hash3(j, 99, ch.seed)), y = j * 26 + R() * 26;
    blob(g, W / 2 + rv.cx(y) + (R() * 2 - 1) * rv.hw(y), Y(y), 26 + R() * 40, 4 + R() * 6, R() < 0.5 ? P.water2 : P.wlite, 0.13, R, 2);
  }
  g.restore();
  // 3. 물가
  edgeStyle(g, world, -1, ys, Y, bx, ch.edge[0]);
  edgeStyle(g, world, 1, ys, Y, bx, ch.edge[1]);
  // 4. 소품 (먼 것부터)
  const list = world.props.slice(fromY(world.props, y0 - 140), fromY(world.props, y1 + 140)).sort((a, b) => a.z - b.z || b.y - a.y);
  for (const p of list) drawProp(g, p, bx(p.y, p.s, p.d), Y(p.y));
  return cv;
}

function drawProp(g, p, x, y) {
  const R = rng(p.seed);
  switch (p.t) {
    case 'tree': tree(g, x, y, p.sz, R, p.cols); break;
    case 'cherry': cherry(g, x, y, p.sz, R); break;
    case 'lamp': lampPost(g, x, y); break;
    case 'bldg': bldg(g, x, y, R, p); break;
    case 'house': house(g, x, y, R, p); break;
    case 'temple': temple(g, x, y, R, p.sz); break;
    case 'parasol': parasol(g, x, y, R); break;
    case 'rowboat': rowboat(g, x, y, R); break;
    case 'chouse': cityHouse(g, x, y, R, p); break;
    case 'field': field(g, x, y, R, p); break;
  }
}
function cityHouse(g, x, y, R, p) {
  const w = p.w, h = 18 + R() * 10, f = 9, left = x - w / 2, top = y - h - f;
  wash(g, rectPts(left + 4, top + 4, w, h + f), '#5a3418', 0.18, R, 1, 1);
  wash(g, rectPts(left, top, w, h), p.col, 0.95, R, 1, 2);
  wash(g, rectPts(left, y - f, w, f), p.col, 0.95, R, 1, 2);
  g.fillStyle = 'rgba(70,40,20,0.22)'; g.fillRect(left, y - f, w, f);
  g.fillStyle = 'rgba(60,35,20,0.55)';
  for (let xx = left + 3; xx < left + w - 4; xx += 7) if (R() < 0.7) g.fillRect(xx, y - f + 2.5, 2.6, 4);
  if (R() < 0.4) { g.fillStyle = 'rgba(90,60,40,0.4)'; g.beginPath(); g.arc(left + w * (0.2 + R() * 0.6), top + h * (0.3 + R() * 0.4), 2.5, 0, 7); g.fill(); }
  if (R() < 0.3) { g.strokeStyle = 'rgba(120,80,60,0.5)'; g.lineWidth = 0.6; line(g, left + 3, top + 4, left + w - 3, top + 6); }
}
function field(g, x, y, R, p) {
  const pts = rectPts(x - p.w / 2, y - p.h / 2, p.w, p.h);
  wash(g, pts, p.col, 0.45, R, 3, 2);
  g.strokeStyle = 'rgba(90,80,40,0.18)'; g.lineWidth = 0.8;
  for (let yy = y - p.h / 2 + 4; yy < y + p.h / 2 - 2; yy += 5) line(g, x - p.w / 2 + 2, yy, x + p.w / 2 - 2, yy);
}
function tree(g, x, y, s, R, c) {
  blob(g, x + s * 0.4, y + s * 0.45, s * 0.95, s * 0.6, '#000000', 0.13, R, 2);
  blob(g, x, y, s, s * 0.92, c[0], 0.6, R, 3);
  blob(g, x - s * 0.25, y - s * 0.3, s * 0.62, s * 0.55, c[1], 0.5, R, 2);
  blob(g, x - s * 0.42, y - s * 0.45, s * 0.28, s * 0.25, c[2], 0.45, R, 2);
}
function cherry(g, x, y, s, R) {
  blob(g, x + s * 0.4, y + s * 0.4, s, s * 0.6, '#3a2030', 0.12, R, 2);
  blob(g, x, y, s, s * 0.9, '#e7a3b6', 0.55, R, 3);
  for (let i = 0; i < 4; i++) blob(g, x + (R() - 0.5) * s, y + (R() - 0.5) * s * 0.8, s * 0.45, s * 0.4, '#f2bccb', 0.45, R, 2);
  blob(g, x - s * 0.35, y - s * 0.4, s * 0.3, s * 0.26, '#fcdfe6', 0.6, R, 2);
  g.fillStyle = '#fff3f6';
  for (let i = 0; i < 14; i++) { g.globalAlpha = 0.5 + R() * 0.5; g.beginPath(); g.arc(x + (R() - 0.5) * s * 2.2, y + (R() - 0.5) * s * 1.8, 0.9 + R() * 0.8, 0, 7); g.fill(); }
  g.globalAlpha = 1;
}
function lampPost(g, x, y) {
  g.fillStyle = 'rgba(0,0,0,0.25)'; ell(g, x + 2, y + 1, 3, 1.5); g.fill();
  g.strokeStyle = '#121828'; g.lineWidth = 1.4; line(g, x, y, x, y - 13);
  g.fillStyle = '#fff0c8'; g.beginPath(); g.arc(x, y - 13.5, 2.3, 0, 7); g.fill();
}
function bldg(g, x, y, R, p) {
  const w = p.w, h = p.h, f = 14, left = x - w / 2, top = y - h - f;
  wash(g, rectPts(left + 6, top + 6, w, h + f), '#05081a', 0.25, R, 1, 1);
  wash(g, rectPts(left, top, w, h), '#2c3858', 0.95, R, 1, 2);
  wash(g, rectPts(left, y - f, w, f), '#1a2140', 0.95, R, 1, 2);
  g.fillStyle = '#3a4870'; g.globalAlpha = 0.7; g.fillRect(left + w * 0.2, top + h * 0.25, w * 0.25, h * 0.3);
  for (let cx = left + 4; cx < left + w - 5; cx += 6) for (let cy = y - f + 3; cy < y - 3; cy += 5) {
    if (R() < 0.55) { g.fillStyle = R() < 0.85 ? '#ffd98a' : '#bfe0ff'; g.globalAlpha = 0.55 + R() * 0.45; g.fillRect(cx, cy, 3, 2.4); }
  }
  g.globalAlpha = 1;
}
function house(g, x, y, R, p) {
  const w = p.w, h = 24, f = 12, left = x - w / 2, top = y - h - f;
  wash(g, rectPts(left + 5, top + 5, w, h + f), '#2a2030', 0.22, R, 1, 1);
  wash(g, rectPts(left, top, w, h), '#45434f', 0.95, R, 1, 2);
  g.strokeStyle = '#5f5d6c'; g.lineWidth = 1; g.globalAlpha = 0.6;
  for (let yy = top + 4; yy < top + h; yy += 4) line(g, left + 1, yy, left + w - 1, yy);
  g.globalAlpha = 1;
  wash(g, rectPts(left, y - f, w, f), '#6e4a38', 0.95, R, 1, 2);
  g.strokeStyle = '#4a3026'; g.globalAlpha = 0.7; g.lineWidth = 0.8;
  for (let xx = left + 2; xx < left + w; xx += 2.5) line(g, xx, y - f + 1, xx, y - 1);
  const ww = w * 0.32;
  g.fillStyle = '#ffd9a3'; g.globalAlpha = 0.85; g.fillRect(x - ww / 2 + (R() - 0.5) * w * 0.3, y - f + 2.5, ww, f - 5);
  g.globalAlpha = 1;
}
function temple(g, x, y, R, sz) {
  const w = 26 * sz, f = 10 * sz, h = 20 * sz, left = x - w / 2;
  wash(g, rectPts(left + 5, y - h - f + 5, w, h + f), '#5a3418', 0.2, R, 1, 1);
  wash(g, rectPts(left, y - h - f, w, h), '#d9a56e', 0.95, R, 1, 2);
  wash(g, rectPts(left, y - f, w, f), '#b97e4c', 0.95, R, 1, 2);
  g.fillStyle = '#6a3b22'; g.globalAlpha = 0.8; g.beginPath(); g.ellipse(x, y - 1, w * 0.12, f * 0.55, 0, Math.PI, 0); g.fill(); g.globalAlpha = 1;
  const base = y - f - h * 0.5, step = h * 0.28;
  for (let i = 0; i < 5; i++) { const r = w * 0.36 * (1 - i * 0.16); blob(g, x, base - i * step, r, r * 0.75, i % 2 ? '#c9653f' : '#d87a4c', 0.92, R, 2); }
  const tip = base - 5 * step;
  g.fillStyle = '#ffd35a'; g.beginPath(); g.arc(x, tip, 1.8, 0, 7); g.fill();
  g.strokeStyle = '#5a3a20'; g.lineWidth = 0.8; line(g, x, tip, x, tip - 10);
  g.fillStyle = '#ff9a2e'; g.beginPath(); g.moveTo(x, tip - 10); g.lineTo(x + 8, tip - 7.5); g.lineTo(x, tip - 5); g.fill();
}
function parasol(g, x, y, R) {
  const r = 8 + R() * 3;
  blob(g, x + 3, y + 3, r, r * 0.7, '#5a3418', 0.18, R, 1);
  blob(g, x, y, r, r * 0.92, '#d8b062', 0.95, R, 2);
  g.strokeStyle = '#a07a3a'; g.lineWidth = 0.7; g.globalAlpha = 0.7;
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; line(g, x, y, x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.85); }
  g.globalAlpha = 1; g.fillStyle = '#7a5a2a'; g.beginPath(); g.arc(x, y, 1.3, 0, 7); g.fill();
}
function rowboat(g, x, y, R) {
  g.save(); g.translate(x, y); g.rotate((R() - 0.5) * 0.3);
  g.fillStyle = 'rgba(60,30,10,0.2)'; ell(g, 3, 3, 8, 21); g.fill();
  g.fillStyle = '#7b4b2e'; ell(g, 0, 0, 7.5, 20); g.fill();
  g.fillStyle = '#a8714a'; ell(g, 0, 0, 5.5, 17); g.fill();
  g.strokeStyle = '#6a3e24'; g.lineWidth = 1.4;
  for (const yy of [-7, 0, 7]) line(g, -5, yy, 5, yy);
  g.restore();
}

// ───────── 물 위에서 움직이는 것들 ─────────
// 연꽃 등 (한강)
function lotusLamp(g, x, y, sc) {
  g.save(); g.translate(x, y); g.scale(sc, sc);
  g.fillStyle = 'rgba(5,10,30,0.25)'; ell(g, 1.5, 3, 9, 4); g.fill();
  g.fillStyle = '#4f8a5a'; ell(g, 0, 1.5, 9, 4.2); g.fill();
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * 6.283 + 0.3;
    g.fillStyle = i % 2 ? '#f6c6d2' : '#fbe3ea'; ell(g, Math.cos(a) * 4.2, Math.sin(a) * 2 - 1.5, 3.2, 2, a); g.fill();
  }
  g.fillStyle = '#fff6d8'; ell(g, 0, -3, 1.4, 2.6); g.fill();
  g.restore();
}
// 종이 상자 등 (교토, 물에 띄우는 등롱)
function boxLamp(g, x, y, sc) {
  g.save(); g.translate(x, y); g.scale(sc, sc);
  g.fillStyle = 'rgba(40,30,60,0.22)'; ell(g, 2, 4, 9, 3.5); g.fill();
  g.fillStyle = '#6b4a3a'; g.fillRect(-7, 0, 14, 4);
  g.fillStyle = '#fff3dc'; g.fillRect(-5.5, -10, 11, 10.5);
  g.fillStyle = '#fffaf0'; g.fillRect(-5.5, -12.5, 11, 2.8);
  g.fillStyle = 'rgba(255,170,90,0.35)'; g.fillRect(-4, -8, 8, 7);
  g.strokeStyle = 'rgba(110,80,60,0.6)'; g.lineWidth = 0.6; line(g, 0, -10, 0, 0);
  g.restore();
}
// 디야 (갠지스, 잎 접시에 꽃과 불)
function diyaLamp(g, x, y, sc) {
  g.save(); g.translate(x, y); g.scale(sc, sc);
  g.fillStyle = 'rgba(90,50,20,0.22)'; ell(g, 1.5, 3, 10, 4); g.fill();
  g.fillStyle = '#557f3c'; ell(g, 0, 1, 10, 4.5); g.fill();
  g.fillStyle = '#6f9a4a'; ell(g, 0, 0.3, 8, 3.3); g.fill();
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; g.fillStyle = i % 2 ? '#ff9f1c' : '#ffc53d'; g.beginPath(); g.arc(Math.cos(a) * 5.5, Math.sin(a) * 2.2, 1.8, 0, 7); g.fill(); }
  g.fillStyle = '#fff2b8'; ell(g, 0, -3, 1.3, 2.8); g.fill();
  g.restore();
}
function lightItem(g, type, x, y, sc) {
  if (type === 'lotus') lotusLamp(g, x, y, sc);
  else if (type === 'box') boxLamp(g, x, y, sc);
  else diyaLamp(g, x, y, sc);
}

// 종이배: 뒤에서 본 모양 = 옆에서 본 종이배 실루엣(사다리꼴 배 + 가운데 세모 돛)
function drawBoat(g, x, y, a, sc, shadow) {
  g.save(); g.translate(x, y); g.rotate(a); g.scale(sc, sc);
  if (shadow !== false) {
    g.fillStyle = 'rgba(10,20,50,0.2)'; ell(g, 2, 8, 19, 5.5); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.12)'; ell(g, 0, 10.5, 12, 2.5); g.fill();
  }
  g.lineJoin = 'round';
  g.beginPath(); g.moveTo(-19, -1); g.lineTo(19, -1); g.lineTo(11, 8); g.lineTo(-11, 8); g.closePath();
  g.fillStyle = '#f5f0e4'; g.fill(); g.strokeStyle = '#a99f8c'; g.lineWidth = 0.8; g.stroke();
  g.beginPath(); g.moveTo(0, -1); g.lineTo(19, -1); g.lineTo(11, 8); g.lineTo(0, 8); g.closePath();
  g.fillStyle = 'rgba(120,105,80,0.14)'; g.fill();
  g.beginPath(); g.moveTo(-9.5, -1); g.lineTo(0, -21); g.lineTo(9.5, -1); g.closePath();
  g.fillStyle = '#fcf9f2'; g.fill(); g.stroke();
  g.beginPath(); g.moveTo(0, -21); g.lineTo(9.5, -1); g.lineTo(0, -1); g.closePath();
  g.fillStyle = 'rgba(120,105,80,0.17)'; g.fill();
  g.strokeStyle = 'rgba(150,135,110,0.5)'; g.lineWidth = 0.6;
  g.beginPath(); g.moveTo(-11, 8); g.lineTo(-14.5, 3.5); g.moveTo(11, 8); g.lineTo(14.5, 3.5); g.moveTo(0, -1); g.lineTo(0, 8); g.stroke();
  g.restore();
}

// 다리: 배 밑에 깔리는 부분(그림자·교각)과 배 위를 덮는 부분(상판)
function bridgeUnder(g, b, Y, X, W, T) {
  const top = Y(b.y + b.h / 2), bot = Y(b.y - b.h / 2);
  if (b.t === 'han') {
    g.fillStyle = 'rgba(5,8,25,0.28)'; g.fillRect(0, bot + 8, W, 16);
    for (const o of b.piers) {
      const x = X(o.y, o.s, o.d), py = Y(o.y);
      g.fillStyle = '#3c4664'; g.fillRect(x - 7, bot + 6, 14, py - bot - 6);
      g.fillStyle = '#2a3350'; ell(g, x, py, 10, 4.5); g.fill();
      const r = 12 + (T * 6) % 10;
      g.strokeStyle = 'rgba(200,220,255,' + (0.25 * (1 - ((T * 6) % 10) / 10)) + ')'; g.lineWidth = 1;
      ell(g, x, py + 1, r, r * 0.45); g.stroke();
    }
  } else {
    const l = X(b.y, -1, 22), r = X(b.y, 1, 22);
    g.fillStyle = 'rgba(40,30,60,0.2)'; ell(g, (l + r) / 2, bot + 6, (r - l) / 2, 7); g.fill();
  }
  return top;
}
function bridgeOver(g, b, Y, X, W) {
  const top = Y(b.y + b.h / 2), bot = Y(b.y - b.h / 2);
  if (b.t === 'han') {
    g.fillStyle = '#3a4560'; g.fillRect(0, top, W, bot - top);
    g.fillStyle = '#2b3350'; g.fillRect(0, top + 6, W, bot - top - 12);
    g.strokeStyle = 'rgba(220,200,120,0.45)'; g.lineWidth = 1; g.setLineDash([8, 9]);
    line(g, 0, (top + bot) / 2, W, (top + bot) / 2); g.setLineDash([]);
    g.strokeStyle = '#93a3c4'; g.lineWidth = 1.5; line(g, 0, top + 2, W, top + 2); line(g, 0, bot - 2, W, bot - 2);
    g.fillStyle = '#1e2540'; g.fillRect(0, bot, W, 8);
    for (let x = 8, i = 0; x < W; x += 24, i++) {
      const col = i % 3 === 2 ? '#9fd3ff' : '#ffd27a';
      g.fillStyle = col; g.fillRect(x - 1, top + 1, 2, 2); g.fillRect(x - 1, bot - 3, 2, 2);
      Glows.add(x, top + 2, 10, col, 0.5); Glows.add(x, bot - 2, 10, col, 0.5);
    }
  } else {
    const l = X(b.y, -1, 22), r = X(b.y, 1, 22);
    g.fillStyle = '#8b5e46'; g.fillRect(l, top, r - l, bot - top);
    g.strokeStyle = 'rgba(70,40,30,0.35)'; g.lineWidth = 0.7;
    for (let x = l + 3; x < r; x += 4) line(g, x, top + 2, x, bot - 2);
    g.fillStyle = '#6b4434'; g.fillRect(l, bot, r - l, 3);
    g.strokeStyle = '#b4473c'; g.lineWidth = 2; line(g, l, top + 1.5, r, top + 1.5); line(g, l, bot - 1.5, r, bot - 1.5);
    g.fillStyle = '#8e3029';
    for (let x = l; x <= r; x += 9) { g.fillRect(x - 1.5, top - 0.5, 3, 4); g.fillRect(x - 1.5, bot - 3.5, 3, 4); }
  }
}

// ───────── 엽서 그림 (옆에서 본 풍경) ─────────
function skyWash(g, w, hy, stops, R) {
  const gr = g.createLinearGradient(0, 0, 0, hy);
  stops.forEach(([o, c]) => gr.addColorStop(o, c));
  g.fillStyle = gr; g.fillRect(0, 0, w, hy + 2);
  for (let i = 0; i < 14; i++) blob(g, R() * w, R() * hy * 0.9, w * (0.12 + R() * 0.2), hy * (0.03 + R() * 0.05), stops[(R() * stops.length) | 0][1], 0.18, R, 2);
}
function ridge(g, w, hy, amp, col, a, R, freq) {
  const p1 = R() * 6, p2 = R() * 6;
  g.fillStyle = col;
  for (let l = 0; l < 2; l++) {
    g.globalAlpha = a * (l ? 0.45 : 1);
    g.beginPath(); g.moveTo(0, hy + 2);
    for (let x = 0; x <= w + 1; x += w / 48) {
      const y = hy - amp * (0.55 + 0.3 * Math.sin(x / w * 6.28 * freq + p1) + 0.15 * Math.sin(x / w * 6.28 * freq * 3.1 + p2)) + (R() - 0.5) * 2 + l * 2;
      g.lineTo(x, y);
    }
    g.lineTo(w, hy + 2); g.closePath(); g.fill();
  }
  g.globalAlpha = 1;
}
// 수평선 위 그림을 물에 비친다
function reflectAndWater(g, cv, k, w, h, hy, cols, R) {
  const snap = document.createElement('canvas'); snap.width = cv.width; snap.height = cv.height;
  snap.getContext('2d').drawImage(cv, 0, 0);
  const gr = g.createLinearGradient(0, hy, 0, h); gr.addColorStop(0, cols[0]); gr.addColorStop(1, cols[1]);
  g.fillStyle = gr; g.fillRect(0, hy, w, h - hy);
  const D = h - hy;
  for (let dy = 0; dy < D; dy += 1.5) {
    const sy = hy - dy - 1.5;
    if (sy < 0) break;
    const wob = Math.sin(dy * 0.35) * (0.6 + dy * 0.03);
    g.globalAlpha = 0.38 * (1 - dy / D);
    g.drawImage(snap, 0, sy * k, snap.width, 1.5 * k, wob, hy + dy, w, 1.6);
  }
  g.globalAlpha = 1;
  for (let i = 0; i < 70; i++) {
    const q = Math.pow(R(), 1.3), y = hy + 2 + q * (D - 2), l = w * (0.03 + R() * 0.2) * (0.3 + q);
    g.globalAlpha = 0.22 + R() * 0.15; g.fillStyle = R() < 0.6 ? cols[2] : cols[3];
    g.fillRect(R() * w - l / 2, y, l, 0.8 + q * 1.8);
  }
  g.globalAlpha = 1;
}
function finishCard(g, w, h) {
  const gr = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
  gr.addColorStop(0, 'rgba(80,50,30,0)'); gr.addColorStop(1, 'rgba(80,50,30,0.25)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  Paper.over(g, w, h, 1);
}

function paintScene(id, w, h) {
  const { cv, g, k } = makeCanvas(w, h);
  const R = rng(id === 'han' ? 11 : id === 'kyoto' ? 22 : 33);
  const hy = h * 0.6;
  const glows = [];
  if (id === 'han') {
    skyWash(g, w, hy, [[0, '#0d1435'], [0.65, '#29306a'], [1, '#5a4a80']], R);
    g.fillStyle = '#ffffff';
    for (let i = 0; i < 60; i++) { g.globalAlpha = 0.2 + R() * 0.6; g.beginPath(); g.arc(R() * w, R() * hy * 0.7, 0.4 + R() * 0.6, 0, 7); g.fill(); }
    g.globalAlpha = 1;
    Glow.draw(g, w * 0.8, h * 0.15, h * 0.22, '#fff1c8', 0.3);
    g.fillStyle = '#fbf1d8'; g.beginPath(); g.arc(w * 0.8, h * 0.15, h * 0.045, 0, 7); g.fill();
    blob(g, w * 0.79, h * 0.14, h * 0.012, h * 0.01, '#e2d4b4', 0.5, R, 1);
    // 언덕 위 탑
    blob(g, w * 0.22, hy, w * 0.2, h * 0.13, '#1c2350', 0.97, R, 3);
    const tx = w * 0.22, tt = hy - h * 0.12;
    g.strokeStyle = '#1a1f45'; g.lineWidth = 2; line(g, tx, tt, tx, tt - h * 0.17);
    g.fillStyle = '#232a5a'; ell(g, tx, tt - h * 0.12, 5, 3); g.fill();
    g.fillStyle = '#ffe2a0'; for (let i = -3; i <= 3; i += 2) g.fillRect(tx + i - 0.5, tt - h * 0.12 - 0.5, 1, 1);
    glows.push([tx, tt - h * 0.17, 6, '#ff6a5a', 0.8], [tx, tt - h * 0.12, 14, '#ffd27a', 0.35]);
    // 도시
    for (const [c1, lo, hi, al] of [['#232b5c', 0.03, 0.12, 0.95], ['#181d46', 0.02, 0.06, 1]]) {
      for (let x = 0; x < w;) {
        const bw = 6 + R() * 16, bh = h * (lo + R() * (hi - lo));
        g.globalAlpha = al; g.fillStyle = c1; g.fillRect(x, hy - bh, bw, bh + 1);
        g.fillStyle = '#ffd98a';
        for (let yy = hy - bh + 2; yy < hy - 2; yy += 3) for (let xx = x + 1.5; xx < x + bw - 1.5; xx += 3) if (R() < 0.28) { g.globalAlpha = 0.4 + R() * 0.5; g.fillRect(xx, yy, 1.2, 1.2); }
        g.globalAlpha = 1;
        x += bw + R() * 2;
      }
    }
    // 다리
    const dy = hy - h * 0.035;
    g.fillStyle = '#12163a'; g.fillRect(0, dy, w, h * 0.012);
    g.strokeStyle = '#12163a'; g.lineWidth = 2.2;
    for (let x = 0; x < w; x += w / 7) { g.beginPath(); g.arc(x + w / 14, hy + 2, w / 14 * 0.92, Math.PI, 0); g.stroke(); }
    const bl = [];
    for (let x = 4, i = 0; x < w; x += w / 26, i++) { const c = i % 3 === 2 ? '#9fd3ff' : '#ffd27a'; g.fillStyle = c; g.fillRect(x - 0.7, dy - 1.2, 1.4, 1.4); glows.push([x, dy - 0.5, 7, c, 0.6]); bl.push([x, c]); }
    reflectAndWater(g, cv, k, w, h, hy, ['#1a2050', '#0e1330', '#3a3f7a', '#ffd27a'], R);
    for (const [x, c] of bl) { g.fillStyle = c; for (let i = 0; i < 9; i++) { g.globalAlpha = 0.3 * (1 - i / 9); g.fillRect(x - 1.5 + Math.sin(i * 1.7) * 1.5, hy + 3 + i * 5, 3, 1.4); } }
    g.globalAlpha = 1;
    lotusLamp(g, w * 0.52, h * 0.86, 1.6); glows.push([w * 0.52, h * 0.86 - 5, 30, '#ffd27a', 0.6]);
    lotusLamp(g, w * 0.3, h * 0.76, 1.1); glows.push([w * 0.3, h * 0.76 - 3, 20, '#ffd27a', 0.5]);
    drawBoat(g, w * 0.68, h * 0.84, -0.03, 1.7);
    Glows.list.length = 0; glows.forEach(q => Glows.add(...q)); Glows.flush(g, 'lighter');
  } else if (id === 'kyoto') {
    skyWash(g, w, hy, [[0, '#7c7fb9'], [0.5, '#d9a9bf'], [1, '#ffd6b2']], R);
    Glow.draw(g, w * 0.7, hy - h * 0.06, h * 0.3, '#ffd9b0', 0.6);
    ridge(g, w, hy, h * 0.16, '#a99cc4', 0.9, R, 0.8);
    ridge(g, w, hy, h * 0.09, '#8f84b0', 0.95, R, 1.3);
    // 탑
    const px = w * 0.24, pb = hy - h * 0.04, th = h * 0.045;
    g.fillStyle = '#3b3348';
    for (let i = 0; i < 5; i++) {
      const yb = pb - i * th, rw = w * 0.075 * (1 - i * 0.12);
      g.fillStyle = '#4a4058'; g.fillRect(px - rw * 0.3, yb - th, rw * 0.6, th);
      g.fillStyle = '#3b3348'; g.beginPath();
      g.moveTo(px - rw, yb - th * 0.15); g.quadraticCurveTo(px - rw * 0.5, yb - th * 0.35, px - rw * 0.35, yb - th * 0.55);
      g.lineTo(px + rw * 0.35, yb - th * 0.55); g.quadraticCurveTo(px + rw * 0.5, yb - th * 0.35, px + rw, yb - th * 0.15); g.closePath(); g.fill();
    }
    g.strokeStyle = '#3b3348'; g.lineWidth = 1.5; line(g, px, pb - 5 * th + th * 0.4, px, pb - 5 * th - h * 0.06);
    // 집과 벚나무
    for (let x = -10; x < w; x += 18 + R() * 14) {
      const hw2 = 10 + R() * 10;
      g.fillStyle = '#4a4256'; g.fillRect(x, hy - h * 0.035, hw2 * 2, h * 0.035 + 1);
      g.fillStyle = '#5a5066'; g.fillRect(x - 2, hy - h * 0.04, hw2 * 2 + 4, h * 0.01);
      if (R() < 0.6) { g.fillStyle = '#ffd7a0'; g.globalAlpha = 0.8; g.fillRect(x + hw2 * 0.6, hy - h * 0.022, hw2 * 0.7, h * 0.012); g.globalAlpha = 1; glows.push([x + hw2, hy - h * 0.016, 10, '#ffcf9a', 0.4]); }
    }
    for (let x = -20; x < w + 20; x += 22 + R() * 20) {
      const r = h * (0.05 + R() * 0.05), yy = hy - h * 0.05 - R() * h * 0.03;
      blob(g, x, yy, r * 1.2, r, '#e7a3b6', 0.7, R, 3);
      blob(g, x - r * 0.3, yy - r * 0.3, r * 0.6, r * 0.5, '#fbd7e0', 0.6, R, 2);
    }
    reflectAndWater(g, cv, k, w, h, hy, ['#c3a9cc', '#7b81b4', '#f6cad2', '#fff2ea'], R);
    g.fillStyle = '#f7c9d4';
    for (let i = 0; i < 70; i++) { const q = R(); g.globalAlpha = 0.7; ell(g, R() * w, hy + 3 + q * (h - hy - 3), 1 + q * 1.6, 0.6 + q, R() * 3); g.fill(); }
    for (let i = 0; i < 30; i++) { g.globalAlpha = 0.6; ell(g, R() * w, R() * hy, 1.4, 0.8, R() * 3); g.fill(); }
    g.globalAlpha = 1;
    boxLamp(g, w * 0.38, h * 0.88, 1.5); glows.push([w * 0.38, h * 0.88 - 9, 30, '#ffcf9a', 0.55]);
    boxLamp(g, w * 0.86, h * 0.74, 0.9); glows.push([w * 0.86, h * 0.74 - 5, 18, '#ffcf9a', 0.45]);
    drawBoat(g, w * 0.64, h * 0.85, 0.02, 1.7);
    Glows.list.length = 0; glows.forEach(q => Glows.add(...q)); Glows.flush(g, 'screen');
  } else {
    skyWash(g, w, hy, [[0, '#f2b896'], [0.5, '#ffd2a2'], [1, '#fff0c6']], R);
    Glow.draw(g, w * 0.64, hy - h * 0.07, h * 0.4, '#ffd890', 0.75);
    g.fillStyle = '#fff6dc'; g.beginPath(); g.arc(w * 0.64, hy - h * 0.07, h * 0.06, 0, 7); g.fill();
    g.fillStyle = '#c79f80'; g.globalAlpha = 0.7; g.fillRect(w * 0.42, hy - 2, w * 0.6, 3); g.globalAlpha = 1;
    // 가트 계단과 사원
    const gw = w * 0.48, st = h * 0.018;
    for (let i = 0; i < 7; i++) { g.fillStyle = i % 2 ? '#b5845a' : '#c99a6c'; g.fillRect(0, hy - (i + 1) * st, gw - i * w * 0.012, st + 0.5); }
    const tb = hy - 7 * st;
    for (const fx of [0.05, 0.17, 0.3, 0.4]) {
      const x = w * fx, bw = w * (0.06 + R() * 0.03), bh = h * (0.06 + R() * 0.04);
      g.fillStyle = '#b07650'; g.fillRect(x - bw / 2, tb - bh, bw, bh);
      g.fillStyle = '#8a5638';
      for (let j = 0; j < 3; j++) { g.beginPath(); g.ellipse(x - bw / 3 + j * bw / 3, tb - bh * 0.25, bw * 0.08, bh * 0.18, 0, Math.PI, 0); g.fill(); }
      for (let j = 0; j < 5; j++) { const r = bw * 0.42 * (1 - j * 0.16); blob(g, x, tb - bh - j * r * 0.8, r, r * 0.9, j % 2 ? '#b85c3a' : '#c4683f', 0.95, R, 2); }
      const tip = tb - bh - 5 * bw * 0.42 * 0.55;
      g.strokeStyle = '#5a3a20'; g.lineWidth = 0.9; line(g, x, tip, x, tip - 12);
      g.fillStyle = '#ff9a2e'; g.beginPath(); g.moveTo(x, tip - 12); g.lineTo(x + 9, tip - 9); g.lineTo(x, tip - 6); g.fill();
    }
    for (let i = 0; i < 6; i++) {
      const x = w * (0.04 + R() * 0.38), y = hy - st * (1 + (R() * 5 | 0));
      g.strokeStyle = '#7a5a2a'; g.lineWidth = 0.8; line(g, x, y, x, y - 8);
      g.fillStyle = '#d6ad60'; g.beginPath(); g.ellipse(x, y - 8, 7, 3, 0, Math.PI, 0); g.fill();
    }
    blob(g, w * 0.6, hy - 4, w * 0.5, 5, '#ffffff', 0.25, R, 3);
    g.strokeStyle = '#6a4a3a'; g.lineWidth = 1;
    for (let i = 0; i < 9; i++) {
      const x = w * (0.5 + R() * 0.4), y = h * (0.12 + R() * 0.25), s = 3 + R() * 3;
      g.beginPath(); g.moveTo(x - s, y - s * 0.4); g.quadraticCurveTo(x - s * 0.4, y - s * 0.6, x, y); g.quadraticCurveTo(x + s * 0.4, y - s * 0.6, x + s, y - s * 0.4); g.stroke();
    }
    reflectAndWater(g, cv, k, w, h, hy, ['#f2c399', '#d48e6c', '#ffe6b6', '#fff8de'], R);
    for (let i = 0; i < 9; i++) {
      const q = R(), x = R() * w, y = hy + 6 + q * (h - hy - 10), sc = 0.5 + q * 0.9;
      diyaLamp(g, x, y, sc); glows.push([x, y - 3 * sc, 14 * sc + 6, '#ffb35c', 0.55]);
    }
    drawBoat(g, w * 0.66, h * 0.85, 0.02, 1.7);
    Glows.list.length = 0; glows.forEach(q => Glows.add(...q)); Glows.flush(g, 'screen');
  }
  finishCard(g, w, h);
  return cv;
}

// ───────── 첫 화면 그림 (노을 진 강, 멀리 사라지는 물길) ─────────
const TRiver = {
  t(y) { return clamp((y - V.H * 0.56) / (V.H * 0.44), 0, 1); },
  c(y) { const q = this.t(y); return V.W * 0.5 + Math.sin(q * 3.2 + 0.6) * V.W * 0.13 * q; },
  hw(y) { const q = this.t(y); return V.W * (0.006 + 0.44 * Math.pow(q, 1.35)); }
};
function paintTitle() {
  const w = V.W, h = V.H, { cv, g } = makeCanvas(w, h), R = rng(9), hy = h * 0.56;
  skyWash(g, w, hy, [[0, '#6c74b2'], [0.55, '#e3a7a8'], [1, '#ffd6a4']], R);
  Glow.draw(g, w * 0.5, hy - h * 0.07, h * 0.28, '#ffd9a0', 0.75);
  g.fillStyle = '#fff1d6'; g.beginPath(); g.arc(w * 0.5, hy - h * 0.07, h * 0.03, 0, 7); g.fill();
  ridge(g, w, hy, h * 0.085, '#a596bf', 0.9, R, 0.9);
  ridge(g, w, hy, h * 0.05, '#8682ad', 0.95, R, 1.4);
  const gr = g.createLinearGradient(0, hy, 0, h); gr.addColorStop(0, '#76808f'); gr.addColorStop(1, '#2f4b48');
  g.fillStyle = gr; g.fillRect(0, hy, w, h - hy);
  for (let i = 0; i < 90; i++) { const q = Math.pow(R(), 0.8), y = hy + q * (h - hy); blob(g, R() * w, y, 20 + q * 50, 3 + q * 10, R() < 0.5 ? '#5f7a6a' : '#3f5a54', 0.2, R, 2); }
  // 물길
  const ys = []; for (let y = hy; y <= h + 6; y += 4) ys.push(y);
  g.beginPath();
  ys.forEach((y, i) => { const x = TRiver.c(y) - TRiver.hw(y); i ? g.lineTo(x, y) : g.moveTo(x, y); });
  for (let i = ys.length - 1; i >= 0; i--) g.lineTo(TRiver.c(ys[i]) + TRiver.hw(ys[i]), ys[i]);
  g.closePath();
  const wg = g.createLinearGradient(0, hy, 0, h); wg.addColorStop(0, '#ffe3c2'); wg.addColorStop(0.35, '#e9b0b2'); wg.addColorStop(1, '#6f78ae');
  g.fillStyle = wg; g.fill();
  g.save(); g.clip();
  for (let i = 0; i < 60; i++) { const q = Math.pow(R(), 1.2), y = hy + q * (h - hy); blob(g, TRiver.c(y) + (R() - 0.5) * TRiver.hw(y) * 1.8, y, 10 + q * 60, 1.5 + q * 5, R() < 0.5 ? '#fff0dc' : '#8a8fc0', 0.18, R, 2); }
  g.restore();
  for (const s of [-1, 1]) {
    g.beginPath(); ys.forEach((y, i) => { const x = TRiver.c(y) + s * TRiver.hw(y); i ? g.lineTo(x, y) : g.moveTo(x, y); });
    g.strokeStyle = '#2b3b45'; g.globalAlpha = 0.35; g.lineWidth = 1.5; g.stroke(); g.globalAlpha = 1;
  }
  // 물가 나무
  const trees = [];
  for (let i = 0; i < 46; i++) {
    const q = Math.pow(R(), 1.6), y = hy + 2 + q * (h - hy) * 0.95, s = R() < 0.5 ? -1 : 1;
    trees.push({ y, x: TRiver.c(y) + s * (TRiver.hw(y) + (6 + R() * 60) * (0.2 + q)), r: 3 + q * 26 });
  }
  trees.sort((a, b) => a.y - b.y);
  for (const tr of trees) {
    blob(g, tr.x, tr.y - tr.r * 0.8, tr.r * 0.8, tr.r, '#2c4a46', 0.85, R, 3);
    blob(g, tr.x - tr.r * 0.25, tr.y - tr.r * 1.1, tr.r * 0.45, tr.r * 0.5, '#4f6f62', 0.5, R, 2);
  }
  const vg = g.createRadialGradient(w / 2, h * 0.5, Math.min(w, h) * 0.3, w / 2, h * 0.5, Math.max(w, h) * 0.75);
  vg.addColorStop(0, 'rgba(40,30,50,0)'); vg.addColorStop(1, 'rgba(40,30,50,0.35)');
  g.fillStyle = vg; g.fillRect(0, 0, w, h);
  return cv;
}
