'use strict';
// 화면 흐름 · 게임 루프 · 그리기 · 입력

const cvs = document.getElementById('c'), ctx = cvs.getContext('2d');
let state = 'title', T = 0;
let world = null, game = null, cardView = null, titleBits = null, titleCache = null;
const tiles = new Map(), sceneCache = new Map(), buttons = [];
const fade = { a: 1, dir: -1, cb: null };

function resize() {
  // 창이 숨겨져 크기가 0으로 잡힐 때도 깨지지 않게 기본 크기를 쓴다
  const cw = innerWidth || 375, chh = innerHeight || 812;
  V.dpr = Math.min(2, window.devicePixelRatio || 1);
  cvs.width = Math.round(cw * V.dpr); cvs.height = Math.round(chh * V.dpr);
  V.S = cw / chh < 0.75 ? cw / 370 : chh / 760;
  V.W = cw / V.S; V.H = chh / V.S;
  tiles.clear(); sceneCache.clear(); titleCache = null;
}
// 손그림 (GPT 그림, tools/build_art.py 가 assets/ 에 만든다). 못 읽으면 코드 그림을 쓴다
const ART = {};
function loadArt(key, done) {
  const im = new Image();
  im.onload = () => { ART[key] = im; if (done) done(); };
  im.src = 'assets/' + key + '.jpg';
}
loadArt('title_tall', () => { titleCache = null; });
loadArt('title_wide', () => { titleCache = null; });
for (const c of ['han', 'kyoto', 'ganges']) loadArt('card_' + c);

// 엽서: 손그림이 있으면 그것, 없으면 코드 그림 (한 가지 크기로 그려 두고 작은 칸에는 줄여서 쓴다)
function scene(id) {
  if (ART['card_' + id]) return ART['card_' + id];
  if (!sceneCache.has(id)) sceneCache.set(id, paintScene(id, 320, Math.round(320 * 0.66)));
  return sceneCache.get(id);
}
// 첫 화면 손그림을 화면에 꽉 차게 (넘치는 쪽은 가운데 기준으로 잘라 낸다)
let titleIsArt = false;
function titleArt() {
  const im = V.W / V.H < 1 ? (ART.title_tall || ART.title_wide) : (ART.title_wide || ART.title_tall);
  if (!im) return null;
  const { cv, g } = makeCanvas(V.W, V.H);
  const sc = Math.max(V.W / im.width, V.H / im.height), w = im.width * sc, h = im.height * sc;
  g.drawImage(im, (V.W - w) / 2, (V.H - h) * 0.6, w, h);
  return cv;
}
function go(fn) { if (fade.cb) return; fade.dir = 1; fade.cb = fn; }

// ───────── 화면 전환 ─────────
function enterTitle() {
  state = 'title'; game = null;
  Sound.setMood(MOODS.title); Sound.setWater(0.035);
}
function startFromTitle() {
  const i = CHAPTERS.findIndex((c, k) => !Save.data.cards[k]);
  go(() => startChapter(i < 0 ? 0 : i));
}
function newPetal(anywhere) {
  return { x: Math.random() * V.W, y: anywhere ? Math.random() * V.H : -10, vx: 5 + Math.random() * 10, vy: 12 + Math.random() * 12, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 2, ph: Math.random() * 6.28, sz: 0.8 + Math.random() * 0.6 };
}
function startChapter(i, at) {
  const ch = CHAPTERS[i];
  world = buildChapter(ch); world.idx = i; tiles.clear();
  const y = at ? ch.len * at : 0;
  game = {
    y, x: world.rv.cx(y), vx: 0, t: at ? 7 : 0, got: 0, total: world.lights.length,
    crumbs: [], ripples: [], sparks: [], rippleT: 0, bumpT: -9, words: null, wordIdx: (Math.random() * 8) | 0,
    arrived: false, arriveT: 0, paused: false, spd: 0, plipT: 3, air: [], birds: [], birdT: 5, mist: []
  };
  if (ch.id === 'kyoto') for (let k = 0; k < 26; k++) game.air.push(newPetal(true));
  if (ch.id === 'ganges') for (let k = 0; k < 4; k++) game.mist.push({ x: Math.random() * V.W, y: Math.random() * V.H, w: 150 + Math.random() * 200, sp: 4 + Math.random() * 6 });
  state = 'play';
  Sound.setMood(MOODS[ch.id]); Sound.setWater(0.07);
  Save.data.plays++; Save.save();
}
function onArrive() {
  Sound.arrive();
  const i = world.idx, prev = Save.data.cards[i];
  Save.data.cards[i] = { got: Math.max(prev ? prev.got : 0, game.got), total: game.total };
  Save.data.unlocked = Math.max(Save.data.unlocked, i + 2);
  Save.save();
}
function showCard(i, fresh) {
  state = 'card'; cardView = { i, fresh };
  Sound.setWater(0.03);
  if (!fresh) Sound.setMood(MOODS[CHAPTERS[i].id]);
}

// ───────── 갱신 ─────────
function update(dt) {
  T += dt;
  if (fade.dir > 0) {
    fade.a += dt * 1.8;
    if (fade.a >= 1) { fade.a = 1; const cb = fade.cb; fade.cb = null; fade.dir = -1; if (cb) cb(); }
  } else if (fade.dir < 0) {
    fade.a -= dt * 1.1;
    if (fade.a <= 0) { fade.a = 0; fade.dir = 0; }
  }
  if (state === 'play' && game) updatePlay(dt);
}

function bump() {
  const g = game;
  if (T - g.bumpT < 0.6) return;
  g.bumpT = T; Sound.bump();
  g.ripples.push({ x: g.x, y: g.y, r: 6, a: 0.8 });
}
function collect(L, lx) {
  const g = game;
  L.got = 1; g.got++;
  Sound.bell();
  for (let k = 0; k < 10; k++) { const a = Math.random() * 6.28, s = 15 + Math.random() * 30; g.sparks.push({ x: lx, y: L.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1 }); }
  if (g.got % 6 === 0) g.words = { text: WORDS[LANG][g.wordIdx++ % WORDS[LANG].length], t: 0 };
}

function updatePlay(dt) {
  const g = game, ch = world.ch, rv = world.rv;
  if (g.paused) return;
  g.t += dt;
  // 속도: 천천히 출발하고, 끝의 넓은 못에서는 미끄러지듯 멈춘다
  let f = smooth(clamp(g.t / 2.5, 0, 1));
  const remain = ch.len - g.y;
  if (remain < 260) f *= clamp(remain / 260, 0.45, 1);
  if (g.arrived) f = 0;
  g.spd = ch.speed * f;
  g.y += g.spd * dt;
  if (!g.arrived && g.y >= ch.len - 60) { g.arrived = true; g.arriveT = 0; onArrive(); }
  if (g.arrived) { g.arriveT += dt; if (g.arriveT > 3.4 && !fade.cb) go(() => showCard(world.idx, true)); }

  // 조종: 손끝 쪽으로 / 손을 떼면 물길 가운데를 따라 느긋하게
  const c0 = rv.cx(g.y);
  let ax;
  if (g.arrived) ax = (c0 - g.x) * 0.3 - g.vx * 1.5;
  else if (Input.down) ax = ((Input.x - V.W / 2) - g.x) * 3.0 - g.vx * 2.4;
  else if (Input.key) ax = Input.key * 170 - g.vx * 1.2;
  else ax = (rv.cx(g.y + 70) - g.x) * 0.45 - g.vx * 1.1;
  g.vx = clamp(g.vx + ax * dt, -120, 120);
  g.x += g.vx * dt;

  // 교각·나룻배: 부딪히면 옆으로 살며시 비켜 간다 (멈추거나 지는 일은 없음)
  const ob = world.obst;
  for (let i = fromY(ob, g.y - 30); i < ob.length && ob[i].y < g.y + 30; i++) {
    const o = ob[i], ox = rv.cx(o.y) + o.s * (rv.hw(o.y) + o.d), dy = g.y - o.y, min = o.r + 13;
    if (Math.abs(dy) >= min) continue;
    const need = Math.sqrt(min * min - dy * dy), dx = g.x - ox;
    if (Math.abs(dx) < need) {
      const side = dx === 0 ? (ox > c0 ? -1 : 1) : Math.sign(dx);
      g.x = ox + side * need;
      if (g.vx * side < 0) { if (Math.abs(g.vx) > 40) bump(); g.vx = -g.vx * 0.3; }
    }
  }
  const hw = rv.hw(g.y) - 16;
  if (g.x < c0 - hw) { g.x = c0 - hw; if (g.vx < 0) { if (g.vx < -40) bump(); g.vx = -g.vx * 0.3 + 4; } }
  if (g.x > c0 + hw) { g.x = c0 + hw; if (g.vx > 0) { if (g.vx > 40) bump(); g.vx = -g.vx * 0.3 - 4; } }

  // 등불
  const Ls = world.lights;
  for (let i = fromY(Ls, g.y - 30); i < Ls.length && Ls[i].y < g.y + 30; i++) {
    const L = Ls[i];
    if (L.got) continue;
    const lx = rv.cx(L.y) + L.u * (rv.hw(L.y) - 22);
    if (Math.hypot(lx - g.x, L.y - g.y) < 24) collect(L, lx);
  }

  // 지나온 길 (뒤따르는 등불 자리)
  const lc = g.crumbs[g.crumbs.length - 1];
  if (!lc || Math.hypot(lc.x - g.x, lc.y - g.y) > 2.2) { g.crumbs.push({ x: g.x, y: g.y }); if (g.crumbs.length > 300) g.crumbs.shift(); }

  g.rippleT -= dt;
  if (g.rippleT <= 0 && g.spd > 3) { g.ripples.push({ x: g.x, y: g.y - 2, r: 8, a: 0.55 }); g.rippleT = 1.1; }
  for (const r of g.ripples) { r.r += 11 * dt; r.a -= 0.22 * dt; }
  g.ripples = g.ripples.filter(r => r.a > 0);
  for (const s of g.sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= 0.95; s.vy *= 0.95; s.life -= dt * 0.9; }
  g.sparks = g.sparks.filter(s => s.life > 0);
  if (g.words) { g.words.t += dt; if (g.words.t > 6) g.words = null; }
  g.plipT -= dt;
  if (g.plipT <= 0) { Sound.plip(0.5); g.plipT = 2.5 + Math.random() * 5; }
  if (world.idx === 0 && !Save.data.hint && g.t > 14) { Save.data.hint = 1; Save.save(); }

  // 공중의 것들
  if (ch.id === 'kyoto') for (let k = 0; k < g.air.length; k++) {
    const p = g.air[k];
    p.x += (p.vx + Math.sin(T * 0.9 + p.ph) * 10) * dt; p.y += (p.vy + g.spd * 0.9) * dt; p.rot += p.vr * dt;
    if (p.y > V.H + 10 || p.x > V.W + 10) { g.air[k] = newPetal(false); if (Math.random() < 0.4) { g.air[k].x = -10; g.air[k].y = Math.random() * V.H * 0.6; } }
  }
  if (ch.id === 'ganges') {
    g.birdT -= dt;
    if (g.birdT <= 0) {
      const by = V.H * (0.1 + Math.random() * 0.4), vx = 28 + Math.random() * 12;
      for (let j = 0; j < 5; j++) g.birds.push({ x: -30 - j * 14, y: by + (j % 2 ? 1 : -1) * j * 5, vx, ph: Math.random() * 6.28 });
      g.birdT = 13 + Math.random() * 10;
    }
    for (const b of g.birds) b.x += b.vx * dt;
    g.birds = g.birds.filter(b => b.x < V.W + 90);
    for (const m of g.mist) { m.x += m.sp * dt; m.y += g.spd * 0.6 * dt; if (m.y > V.H + 80) { m.y = -80; m.x = Math.random() * V.W; } if (m.x > V.W + m.w) m.x = -m.w; }
  }

  // 앞쪽 타일을 미리 한 장씩 그려 둔다
  const ahead = Math.floor((g.y + V.H * 0.68 + 40 + TILE * 0.6) / TILE);
  if (!tiles.has(ahead)) tiles.set(ahead, paintTile(world, ahead));
  if (tiles.size > 9) {
    const cur = Math.floor(g.y / TILE);
    for (const key of tiles.keys()) if (key < cur - 3 || key > cur + 5) tiles.delete(key);
  }
}

// ───────── 그리기 도우미 ─────────
function text(s, x, y, size, col, align, alpha, weight, shadow) {
  ctx.font = (weight || 400) + ' ' + size + 'px ' + SERIF;
  ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
  ctx.globalAlpha = alpha === undefined ? 1 : clamp(alpha, 0, 1);
  if (shadow) { ctx.shadowColor = shadow; ctx.shadowBlur = 10 * V.dpr; }
  ctx.fillStyle = col; ctx.fillText(s, x, y);
  ctx.shadowBlur = 0; ctx.shadowColor = 'transparent'; ctx.globalAlpha = 1;
}
function spaced(s, x, y, size, col, sp, alpha, shadow) {
  if ('letterSpacing' in ctx) { ctx.letterSpacing = sp + 'px'; text(s, x + sp / 2, y, size, col, 'center', alpha, 400, shadow); ctx.letterSpacing = '0px'; }
  else text(s, x, y, size, col, 'center', alpha, 400, shadow);
}
function rrect(x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function button(id, label, cx, cy, w, fn, primary) {
  const h = 46;
  buttons.push({ id, x: cx - w / 2, y: cy - h / 2, w, h, fn });
  rrect(cx - w / 2, cy - h / 2, w, h, 23);
  ctx.fillStyle = primary ? 'rgba(255,250,240,0.92)' : 'rgba(255,250,240,0.6)'; ctx.fill();
  ctx.strokeStyle = 'rgba(90,70,50,0.35)'; ctx.lineWidth = 1; ctx.stroke();
  text(label, cx, cy + 1, 18, '#4a3a30', 'center', 1, primary ? 700 : 400);
}
function area(id, x, y, w, h, fn) { buttons.push({ id, x, y, w, h, fn }); }
function paperBg() {
  ctx.fillStyle = '#efe6d6'; ctx.fillRect(0, 0, V.W, V.H);
  Glow.draw(ctx, V.W * 0.2, V.H * 0.15, V.W * 0.7, '#f7d9c4', 0.35);
  Glow.draw(ctx, V.W * 0.85, V.H * 0.8, V.W * 0.8, '#d9dcec', 0.35);
}
function dev() { ctx.setTransform(1, 0, 0, 1, 0, 0); }
function logical() { const k = V.S * V.dpr; ctx.setTransform(k, 0, 0, k, 0, 0); }

// ───────── 그리기 ─────────
function draw() {
  logical();
  buttons.length = 0;
  if (state === 'title') drawTitle();
  else if (state === 'play') drawPlay();
  else if (state === 'card') drawCard();
  else if (state === 'album') drawAlbum();
  if (fade.a > 0) { ctx.globalAlpha = fade.a; ctx.fillStyle = '#f1e9da'; ctx.fillRect(0, 0, V.W, V.H); ctx.globalAlpha = 1; }
}

function drawTitle() {
  const W = V.W, H = V.H;
  if (!titleCache) { const a = titleArt(); titleIsArt = !!a; titleCache = a || paintTitle(); }
  dev(); ctx.drawImage(titleCache, 0, 0); logical();
  if (!titleBits) {
    const R = rng(5); titleBits = { sh: [], flies: [] };
    for (let i = 0; i < 150; i++) titleBits.sh.push({ q: Math.pow(R(), 1.1), u: R() * 2 - 1, l: 3 + R() * 10, ph: R() * 6.28 });
    for (let i = 0; i < 16; i++) titleBits.flies.push({ x: R(), y: 0.6 + R() * 0.35, ph: R() * 6.28 });
  }
  ctx.strokeStyle = '#fff4e4'; ctx.lineCap = 'round';
  for (const m of titleBits.sh) {
    // 손그림일 때는 해가 비친 물길(가운데) 위에서만 살짝 반짝인다
    const y = titleIsArt ? H * 0.64 + m.q * H * 0.36 : H * 0.56 + m.q * H * 0.44;
    const x = titleIsArt ? W / 2 + m.u * (W * 0.04 + m.q * W * 0.22) : TRiver.c(y) + m.u * TRiver.hw(y) * 0.85;
    const l = m.l * (0.3 + m.q * 1.4), a = (titleIsArt ? 0.6 : 1) * (0.12 + 0.2 * Math.sin(T * 1.2 + m.ph));
    if (a < 0.03) continue;
    ctx.globalAlpha = a; ctx.lineWidth = 0.8 + m.q; line(ctx, x - l / 2, y, x + l / 2, y);
  }
  ctx.globalAlpha = 1;
  const by = H * 0.8, bx = (titleIsArt ? W / 2 : TRiver.c(by)) + Math.sin(T * 0.4) * 6;
  for (let j = 0; j < 2; j++) {
    const q = ((T * 0.35 + j * 0.5) % 1);
    ctx.strokeStyle = 'rgba(255,248,235,' + (0.4 * (1 - q)) + ')'; ctx.lineWidth = 1.2;
    ell(ctx, bx, by + 14, 30 + q * 60, (30 + q * 60) * 0.3); ctx.stroke();
  }
  drawBoat(ctx, bx, by + Math.sin(T * 1.6) * 1.5, Math.sin(T * 1.1) * 0.04, 2.1);
  for (const f of titleBits.flies) {
    const x = f.x * W + Math.sin(T * 0.5 + f.ph) * 20, y = f.y * H + Math.cos(T * 0.4 + f.ph) * 12;
    Glows.add(x, y, 10, '#fff0b0', 0.4 + 0.4 * Math.sin(T * 2 + f.ph * 3));
  }
  Glows.flush(ctx, 'screen');
  text(t('title'), W / 2, H * 0.17, 46, '#fffaf0', 'center', 1, 700, 'rgba(80,50,90,0.55)');
  spaced(t('sub'), W / 2, H * 0.17 + 40, 12, '#fff6ea', 4, 0.9, 'rgba(80,50,90,0.5)');
  button('start', t('start'), W / 2, H * 0.33, 190, startFromTitle, true);
  button('album', t('album'), W / 2, H * 0.33 + 58, 150, () => go(() => { state = 'album'; }), false);
  const sl = Save.data.sound ? t('soundOn') : t('soundOff');
  text('♪ ' + sl, W - 20, H - 26, 14, '#fff6ea', 'right', 0.85, 400, 'rgba(0,0,0,0.4)');
  area('sound', W - 140, H - 50, 140, 50, () => { Save.data.sound = Save.data.sound ? 0 : 1; Save.save(); Sound.apply(); });
  text(t('proto'), 20, H - 26, 11, '#fff6ea', 'left', 0.55);
  Paper.over(ctx, W, H, 0.7);
}

function drawPlay() {
  const g = game, ch = world.ch, rv = world.rv, P = ch.pal, W = V.W, H = V.H, k = V.S * V.dpr;
  const baseY = H * 0.68;
  const Y = wy => baseY - (wy - g.y);
  const X = (wy, s, d) => W / 2 + rv.cx(wy) + s * (rv.hw(wy) + d);
  const UX = (wy, u, m) => W / 2 + rv.cx(wy) + u * (rv.hw(wy) - m);
  const yTop = g.y + baseY + 20, yBot = g.y - (H - baseY) - 20;

  // 강 타일
  dev();
  for (let ti = Math.floor(yBot / TILE); ti <= Math.floor(yTop / TILE); ti++) {
    if (!tiles.has(ti)) tiles.set(ti, paintTile(world, ti));
    ctx.drawImage(tiles.get(ti), 0, Math.round(Y(ti * TILE + TILE) * k));
  }
  logical();

  // 물결 반짝임
  ctx.lineCap = 'round'; ctx.lineWidth = 1.3;
  const sh = world.shimmer;
  for (let i = fromY(sh, yBot); i < sh.length && sh[i].y < yTop; i++) {
    const m = sh[i], a = 0.1 + 0.16 * Math.sin(T * 1.3 + m.ph);
    if (a < 0.03) continue;
    const x = UX(m.y, m.u, 8), y = Y(m.y);
    ctx.globalAlpha = a; ctx.strokeStyle = m.w ? P.shimmer2 : P.shimmer;
    line(ctx, x - m.l / 2, y, x + m.l / 2, y);
  }
  ctx.globalAlpha = 1;
  // 떠다니는 꽃잎 · 금잔화
  const fl = world.floats;
  for (let i = fromY(fl, yBot); i < fl.length && fl[i].y < yTop; i++) {
    const f = fl[i], x = UX(f.y, f.u, 6) + Math.sin(T * 0.5 + f.ph) * 3, y = Y(f.y);
    if (ch.id === 'kyoto') { ctx.fillStyle = '#f7c9d4'; ctx.globalAlpha = 0.85; ell(ctx, x, y, 2.4 * f.sz, 1.4 * f.sz, f.rot + Math.sin(T * 0.3 + f.ph) * 0.4); ctx.fill(); }
    else {
      ctx.globalAlpha = 0.9; ctx.fillStyle = '#ff9f1c'; ctx.beginPath(); ctx.arc(x, y, 2 * f.sz, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffc53d'; ctx.beginPath(); ctx.arc(x - 0.4, y - 0.4, 1.1 * f.sz, 0, 7); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  // 물무늬
  for (const r of g.ripples) {
    ctx.strokeStyle = ch.dark ? 'rgba(210,225,255,' + r.a * 0.4 + ')' : 'rgba(255,255,255,' + r.a * 0.6 + ')'; ctx.lineWidth = 1;
    ell(ctx, W / 2 + r.x, Y(r.y), r.r, r.r * 0.45); ctx.stroke();
  }
  for (const b of world.bridges) if (b.y - 90 < yTop && b.y + 90 > yBot) bridgeUnder(ctx, b, Y, X, W, T);

  // 아직 모으지 않은 등불
  const Ls = world.lights;
  for (let i = fromY(Ls, yBot - 20); i < Ls.length && Ls[i].y < yTop + 20; i++) {
    const L = Ls[i];
    if (L.got) continue;
    const x = UX(L.y, L.u, 22), y = Y(L.y) + Math.sin(T * 1.6 + L.ph) * 0.8;
    lightItem(ctx, ch.light, x, y, 1);
    Glows.add(x, y - 4, 32, P.lightCol, 0.55 * (0.85 + 0.15 * Math.sin(T * 7 + L.ph * 5)));
  }

  // 배 뒤를 따르는 등불
  const bx = W / 2 + g.x, by = Y(g.y) + Math.sin(T * 2) * 0.8;
  if (g.spd > 3) {
    const sp = g.spd / ch.speed;
    ctx.strokeStyle = ch.dark ? 'rgba(200,215,255,0.16)' : 'rgba(255,255,255,0.32)'; ctx.lineWidth = 1.2;
    line(ctx, bx - 9, by + 7, bx - 18 - g.vx * 0.05, by + 7 + 34 * sp);
    line(ctx, bx + 9, by + 7, bx + 18 - g.vx * 0.05, by + 7 + 34 * sp);
  }
  const n = Math.min(g.got, 12), cr = g.crumbs;
  for (let j = n - 1; j >= 0; j--) {
    const idx = cr.length - 1 - (j + 1) * 8;
    if (idx < 0) continue;
    const c = cr[idx];
    let x = W / 2 + c.x, y = Y(c.y) + Math.sin(T * 1.8 + j) * 0.8, sc = 0.72, a = 1;
    if (g.arrived) { const q = clamp(g.arriveT * 0.55 - j * 0.08, 0, 1); sc *= 1 + q * 0.8; a = 1 - q; y -= q * 46; x += Math.sin(j * 2.3) * q * 30; }
    if (a <= 0.01) continue;
    ctx.globalAlpha = a; lightItem(ctx, ch.light, x, y, sc); ctx.globalAlpha = 1;
    Glows.add(x, y - 3, 22, P.lightCol, 0.5 * a);
  }
  drawBoat(ctx, bx, by, clamp(g.vx / 120, -1, 1) * 0.22 + Math.sin(T * 1.3) * 0.035, 1);
  if (ch.dark) Glows.add(bx, by - 6, 28, '#fff4e0', 0.16);
  for (const s of g.sparks) {
    const x = W / 2 + s.x, y = Y(s.y);
    ctx.globalAlpha = s.life; ctx.fillStyle = P.shimmer; ctx.beginPath(); ctx.arc(x, y, 1.3, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    Glows.add(x, y, 7, P.lightCol, s.life * 0.6);
  }
  for (const b of world.bridges) if (b.y - 90 < yTop && b.y + 90 > yBot) bridgeOver(ctx, b, Y, X, W);

  // 물가의 불빛
  const lm = world.lamps;
  for (let i = fromY(lm, yBot - 30); i < lm.length && lm[i].y < yTop + 30; i++) {
    const l = lm[i], x = X(l.y, l.s, l.d), y = Y(l.y);
    if (l.t === 'street') { Glows.add(x, y - 13.5, 24, '#ffd27a', 0.5); Glows.add(x, y, 18, '#ffb85a', 0.16); }
    else if (l.t === 'chochin') {
      const sw = Math.sin(T * 1.2 + l.ph) * 0.8;
      ctx.strokeStyle = 'rgba(40,30,30,0.6)'; ctx.lineWidth = 0.6; line(ctx, x, y - 15, x + sw, y - 10.5);
      ctx.fillStyle = l.red ? '#d8463a' : '#f4e8cf'; ell(ctx, x + sw, y - 6, 3.2, 4.3); ctx.fill();
      ctx.fillStyle = '#3a2a2a'; ctx.fillRect(x + sw - 2, y - 10.8, 4, 1.2); ctx.fillRect(x + sw - 2, y - 2.4, 4, 1.2);
      Glows.add(x + sw, y - 6, 22, l.red ? '#ff8a5c' : '#ffe2a8', 0.5);
    } else {
      const fk = 0.7 + 0.3 * Math.sin(T * 9 + l.ph * 7);
      ctx.fillStyle = '#7a4a2a'; ell(ctx, x, y, 2.6, 1.3); ctx.fill();
      ctx.fillStyle = '#fff2b0'; ell(ctx, x, y - 1.6, 0.9, 1.8); ctx.fill();
      Glows.add(x, y - 1.5, 12, '#ffb35c', 0.55 * fk);
    }
  }
  // 반딧불
  const fs = world.flies;
  for (let i = fromY(fs, yBot - 40); i < fs.length && fs[i].y < yTop + 40; i++) {
    const f = fs[i], x = X(f.y, f.s, f.d) + Math.sin(T * 0.6 + f.ph) * 14, y = Y(f.y) + Math.cos(T * 0.45 + f.ph * 1.3) * 10;
    const a = 0.5 + 0.5 * Math.sin(T * 2.1 + f.ph * 3);
    ctx.globalAlpha = a; ctx.fillStyle = '#f2ffd0'; ctx.beginPath(); ctx.arc(x, y, 1, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    Glows.add(x, y, 9, '#d9ff9c', a * 0.7);
  }
  // 공중: 꽃잎 · 새 · 물안개
  if (ch.id === 'kyoto') {
    ctx.fillStyle = '#f9d3dc';
    for (const p of g.air) { ctx.globalAlpha = 0.85; ell(ctx, p.x, p.y, 2.6 * p.sz, 1.5 * p.sz, p.rot); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
  if (ch.id === 'ganges') {
    for (const b of g.birds) {
      const fl2 = Math.sin(T * 7 + b.ph) * 3;
      ctx.fillStyle = 'rgba(90,50,30,0.12)'; ell(ctx, b.x + 30, b.y + 70, 5, 2); ctx.fill();
      ctx.strokeStyle = '#6a4a3a'; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(b.x - 6, b.y - fl2); ctx.quadraticCurveTo(b.x - 2, b.y - 2, b.x, b.y); ctx.quadraticCurveTo(b.x + 2, b.y - 2, b.x + 6, b.y - fl2); ctx.stroke();
    }
    for (const m of g.mist) { ctx.globalAlpha = 0.16; ctx.drawImage(Glow.get('#ffffff'), m.x - m.w, m.y - m.w * 0.22, m.w * 2, m.w * 0.44); }
    ctx.globalAlpha = 1;
  }
  // 먼 곳의 안개, 빛, 가장자리, 종이 결
  const hz = ctx.createLinearGradient(0, 0, 0, H * 0.35);
  hz.addColorStop(0, hexA(P.haze, ch.dark ? 0.35 : 0.32)); hz.addColorStop(1, hexA(P.haze, 0));
  ctx.fillStyle = hz; ctx.fillRect(0, 0, W, H * 0.35);
  Glows.flush(ctx, P.glow);
  const vg = ctx.createRadialGradient(W / 2, H * 0.55, Math.min(W, H) * 0.35, W / 2, H * 0.55, Math.max(W, H) * 0.8);
  vg.addColorStop(0, 'rgba(20,15,30,0)'); vg.addColorStop(1, ch.dark ? 'rgba(5,5,20,0.45)' : 'rgba(70,45,45,0.22)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  Paper.over(ctx, W, H, 0.85);
  drawPlayUI(baseY);
}

function drawPlayUI(baseY) {
  const g = game, ch = world.ch, P = ch.pal, W = V.W, H = V.H;
  // 모은 등불
  Glow.draw(ctx, 30, 34, 16, P.lightCol, ch.dark ? 0.8 : 0.6);
  ctx.fillStyle = '#fff6dc'; ctx.beginPath(); ctx.arc(30, 34, 2.4, 0, 7); ctx.fill();
  text(String(g.got), 46, 35, 17, P.ui, 'left', 0.9, 700, P.uiShadow);
  // 지나온 거리
  const pl = Math.min(120, W * 0.3), px = W / 2 - pl / 2, prog = clamp(g.y / (ch.len - 60), 0, 1);
  ctx.strokeStyle = P.ui; ctx.globalAlpha = 0.3; ctx.lineWidth = 1; line(ctx, px, 34, px + pl, 34);
  ctx.globalAlpha = 0.85; ctx.fillStyle = P.ui; ctx.beginPath(); ctx.arc(px + pl * prog, 34, 2.6, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
  // 쉬기 버튼
  if (!g.paused && !g.arrived) {
    ctx.strokeStyle = P.ui; ctx.globalAlpha = 0.55; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(W - 32, 34, 14, 0, 7); ctx.stroke();
    ctx.fillStyle = P.ui; ctx.fillRect(W - 36.5, 28, 2.6, 12); ctx.fillRect(W - 30, 28, 2.6, 12); ctx.globalAlpha = 1;
    area('pause', W - 60, 6, 56, 56, () => { g.paused = true; Input.down = false; });
  }
  // 장 제목
  if (g.t < 6.5) {
    const a = smooth(clamp((g.t - 0.4) / 1.2, 0, 1)) * (1 - smooth(clamp((g.t - 5) / 1.5, 0, 1)));
    spaced(t('ord')[world.idx] || '', W / 2, H * 0.26 - 34, 13, P.ui, 3, a * 0.8, P.uiShadow);
    text(tl(ch.name), W / 2, H * 0.26, 32, P.ui, 'center', a, 700, P.uiShadow);
    spaced(tl(ch.place), W / 2, H * 0.26 + 34, 13, P.ui, 2, a * 0.8, P.uiShadow);
  }
  if (world.idx === 0 && !Save.data.hint && g.t > 5.5 && g.t < 14) {
    const a = smooth(clamp((g.t - 5.5) / 1, 0, 1)) * (1 - smooth(clamp((g.t - 12.5) / 1.5, 0, 1)));
    text(t('hint'), W / 2, H * 0.86, 16, P.ui, 'center', a, 400, P.uiShadow);
    text(t('hint2'), W / 2, H * 0.86 + 26, 13, P.ui, 'center', a * 0.75, 400, P.uiShadow);
  }
  if (g.words) {
    const q = g.words.t, a = smooth(clamp(q / 1.2, 0, 1)) * (1 - smooth(clamp((q - 4.2) / 1.8, 0, 1)));
    text(g.words.text, W / 2, H * 0.3 - q * 3, 21, P.ui, 'center', a, 400, P.uiShadow);
  }
  if (g.arrived) {
    const a = smooth(clamp(g.arriveT / 1.5, 0, 1));
    text(tl(ch.name), W / 2, H * 0.28, 28, P.ui, 'center', a, 700, P.uiShadow);
  }
  if (g.paused) {
    ctx.fillStyle = 'rgba(25,20,35,0.42)'; ctx.fillRect(0, 0, W, H);
    text(t('paused'), W / 2, H * 0.38, 24, '#fff8ec', 'center', 1, 700, 'rgba(0,0,0,0.4)');
    button('resume', t('resume'), W / 2, H * 0.48, 200, () => { g.paused = false; }, true);
    button('home', t('home'), W / 2, H * 0.48 + 58, 150, () => go(enterTitle), false);
  }
}

function drawCard() {
  const W = V.W, H = V.H, i = cardView.i, ch = CHAPTERS[i];
  paperBg();
  const pw = Math.min(W - 56, 380), ph = Math.round(pw * 0.66);
  const img = scene(ch.id, pw, ph);
  const cy = Math.max(24, H * 0.06) + ph / 2 + 8;
  ctx.save(); ctx.translate(W / 2, cy); ctx.rotate(-0.018);
  ctx.fillStyle = 'rgba(70,50,30,0.16)'; ctx.fillRect(-pw / 2 - 4, -ph / 2 - 2, pw + 16, ph + 16);
  ctx.fillStyle = '#fbf7ee'; ctx.fillRect(-pw / 2 - 8, -ph / 2 - 8, pw + 16, ph + 16);
  ctx.drawImage(img, -pw / 2, -ph / 2, pw, ph);
  ctx.strokeStyle = 'rgba(170,80,60,0.6)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(pw / 2 - 32, -ph / 2 + 32, 21, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.arc(pw / 2 - 32, -ph / 2 + 32, 16, 0, 7); ctx.stroke();
  text('No.' + (i + 1), pw / 2 - 32, -ph / 2 + 32, 10, 'rgba(170,80,60,0.85)', 'center', 1, 700);
  ctx.restore();
  let y = cy + ph / 2 + 40;
  spaced(tl(ch.place), W / 2, y, 13, '#8a7560', 2, 1);
  y += 32; text(tl(ch.name), W / 2, y, 26, '#3e3328', 'center', 1, 700);
  y += 42;
  tl(ch.poem).split('\n').forEach((ln, j) => text(ln, W / 2, y + j * 28, 17, '#5a4a3c'));
  y += 2 * 28 + 24;
  const c = Save.data.cards[i];
  if (c) {
    Glow.draw(ctx, W / 2 - 52, y, 14, ch.pal.lightCol, 0.7);
    text(t('lights') + '  ' + c.got + ' / ' + c.total, W / 2 + 6, y + 1, 15, '#8a6a40');
  }
  const by = Math.max(y + 60, H - 120);
  if (cardView.fresh) {
    if (i + 1 < CHAPTERS.length) {
      button('next', t('next'), W / 2, by, 200, () => go(() => startChapter(i + 1)), true);
      button('album', t('album'), W / 2 - 78, by + 58, 140, () => go(() => { state = 'album'; }), false);
      button('home', t('home'), W / 2 + 78, by + 58, 140, () => go(enterTitle), false);
    } else {
      button('album', t('album'), W / 2, by, 200, () => go(() => { state = 'album'; }), true);
      button('home', t('home'), W / 2, by + 58, 150, () => go(enterTitle), false);
    }
  } else {
    button('again', t('again'), W / 2, by, 200, () => go(() => startChapter(i)), true);
    button('back', t('back'), W / 2, by + 58, 160, () => go(() => { state = 'album'; }), false);
  }
  Paper.over(ctx, W, H, 0.8);
}

function drawAlbum() {
  const W = V.W, H = V.H;
  paperBg();
  text(t('album'), W / 2, 62, 28, '#3e3328', 'center', 1, 700);
  const gap = 18, cw = Math.min((W - 56 - gap) / 2, 220), chh = Math.round(cw * 0.66);
  const x0 = W / 2 - (cw * 2 + gap) / 2, y0 = 112;
  const items = CHAPTERS.map((c, i) => i).concat([-1]);
  items.forEach((it, n) => {
    const x = x0 + (n % 2) * (cw + gap), y = y0 + ((n / 2) | 0) * (chh + 62);
    ctx.fillStyle = 'rgba(70,50,30,0.14)'; ctx.fillRect(x - 2, y - 1, cw + 10, chh + 10);
    ctx.fillStyle = '#fbf7ee'; ctx.fillRect(x - 5, y - 5, cw + 10, chh + 10);
    if (it >= 0 && Save.data.cards[it]) {
      const ch = CHAPTERS[it];
      ctx.drawImage(scene(ch.id, cw, chh), x, y, cw, chh);
      text(tl(ch.name), x + cw / 2, y + chh + 24, 15, '#3e3328', 'center', 1, 700);
      area('card' + it, x - 5, y - 5, cw + 10, chh + 40, () => go(() => showCard(it, false)));
    } else {
      ctx.fillStyle = '#e8dfcf'; ctx.fillRect(x, y, cw, chh);
      ctx.strokeStyle = 'rgba(120,100,80,0.3)'; ctx.setLineDash([4, 5]); ctx.strokeRect(x + 6, y + 6, cw - 12, chh - 12); ctx.setLineDash([]);
      if (it >= 0) {
        text('?', x + cw / 2, y + chh / 2, 30, 'rgba(120,100,80,0.5)');
        text(t('locked'), x + cw / 2, y + chh + 24, 13, '#8a7a68');
      } else text(t('more'), x + cw / 2, y + chh / 2, 12, '#8a7a68');
    }
  });
  button('home', t('home'), W / 2, H - 60, 160, () => go(enterTitle), false);
  Paper.over(ctx, W, H, 0.8);
}

// ───────── 입력 ─────────
function pt(e) { const r = cvs.getBoundingClientRect(); return { x: (e.clientX - r.left) / V.S, y: (e.clientY - r.top) / V.S }; }
function hit(p) {
  for (let i = buttons.length - 1; i >= 0; i--) { const b = buttons[i]; if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) return b; }
  return null;
}
let pressId = null;
cvs.addEventListener('pointerdown', e => {
  e.preventDefault();
  Sound.init();
  try { cvs.setPointerCapture(e.pointerId); } catch (_) {}
  if (fade.cb) return;
  const p = pt(e), b = hit(p);
  if (state === 'play' && game && !game.paused) {
    if (b) { b.fn(); return; }
    Input.down = true; Input.x = p.x; Input.y = p.y;
    return;
  }
  pressId = b ? b.id : null;
});
cvs.addEventListener('pointermove', e => { if (Input.down) { const p = pt(e); Input.x = p.x; Input.y = p.y; } });
cvs.addEventListener('pointerup', e => {
  Input.down = false;
  if (fade.cb) return;
  if (state !== 'play' || (game && game.paused)) { const b = hit(pt(e)); if (b && b.id === pressId) b.fn(); }
  pressId = null;
});
cvs.addEventListener('pointercancel', () => { Input.down = false; pressId = null; });
addEventListener('keydown', e => {
  if (e.key === 'ArrowLeft' || e.key === 'a') Input.key = -1;
  else if (e.key === 'ArrowRight' || e.key === 'd') Input.key = 1;
  else if ((e.key === 'Escape' || e.key === 'p') && state === 'play' && game) game.paused = !game.paused;
  else if ((e.key === ' ' || e.key === 'Enter') && state === 'title' && !fade.cb) { Sound.init(); startFromTitle(); }
});
addEventListener('keyup', e => { if (['ArrowLeft', 'ArrowRight', 'a', 'd'].includes(e.key)) Input.key = 0; });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (state === 'play' && game) game.paused = true; if (Sound.ctx) Sound.ctx.suspend(); }
  else if (Sound.ctx) Sound.ctx.resume();
});
addEventListener('resize', resize);

// ───────── 시작 ─────────
resize();
Paper.init();
enterTitle();
if (Q.has('ch')) { startChapter(clamp(+Q.get('ch') || 0, 0, CHAPTERS.length - 1), Q.has('at') ? +Q.get('at') : 0); }
else if (Q.has('card')) { const i = +Q.get('card') || 0; if (!Save.data.cards[i]) Save.data.cards[i] = { got: 0, total: 0 }; showCard(i, true); }
else if (Q.has('album')) state = 'album';

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  update(dt); draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// 테스트용 (미리보기 창이 숨겨지면 requestAnimationFrame 이 멈추므로 직접 돌린다)
window.PB = {
  get state() { return state; }, get game() { return game; }, get world() { return world; },
  start: startChapter, card: showCard, title: enterTitle,
  album() { state = 'album'; },
  step(n, dt) { for (let i = 0; i < (n || 60); i++) update(dt || 1 / 60); draw(); }
};
