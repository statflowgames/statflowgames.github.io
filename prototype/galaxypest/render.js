// 은하 방역대 - 렌더링 (배경, 몹, 탄막, 이펙트, HUD)
const Render = (() => {
  const R = { scale: 1 };
  let cv, c, wrap, stage, dpr = 1, sky = null, skyS = null;
  const blobs = [], dust = [];
  let FD = "'Black Han Sans', sans-serif", FB = "'Jua', sans-serif";
  R.setFonts = (d, b) => { FD = d; FB = b; };

  // ── 원근: 화면 위쪽이 멀리 있는 기울어진 판 ──
  // 논리 좌표 (x, y) → 화면 (cx + (x - cx)·k, y). k = (y - yv) / (yn - yv): 위로 갈수록 작아지고 가운데로 모인다.
  // 판정·움직임은 그대로 논리 좌표, 그릴 때만 바꾼다. 물체는 세워진 채(찌그러지지 않게) 크기만 줄인다.
  const PV = { yv: -975, yn: 533, cx: 180 };
  let bs = 1, shx = 0, shy = 0;
  const pk = y => (y - PV.yv) / (PV.yn - PV.yv);
  const ppx = (x, y) => PV.cx + (x - PV.cx) * pk(y);
  function pj(x, y) { const k = pk(y); c.setTransform(bs * k, 0, 0, bs * k, bs * (ppx(x, y) - x * k + shx), bs * (y - y * k + shy)); }
  function unpj() { c.setTransform(bs, 0, 0, bs, bs * shx, bs * shy); }
  // 보스는 멀리 있어도 위압감이 줄지 않게 원근 축소를 일부만 적용
  function pjBoss(b) { pj(b.x, b.y); const m = Math.pow(1 / Math.max(0.3, pk(b.y)), 0.6); c.translate(b.x, b.y); c.scale(m, m); c.translate(-b.x, -b.y); }
  // 논리 직선을 화면에서 (살짝 휘는) 선으로
  function projLine(x0, y0, x1, y1, n = 10) {
    c.moveTo(ppx(x0, y0), y0);
    for (let i = 1; i <= n; i++) { const f = i / n, x = x0 + (x1 - x0) * f, y = y0 + (y1 - y0) * f; c.lineTo(ppx(x, y), y); }
  }
  // 세로 띠(경고 줄, 레이저)를 원근 사다리꼴로
  function column(x, hw, y0, y1) {
    c.beginPath();
    c.moveTo(ppx(x - hw, y0), y0); c.lineTo(ppx(x + hw, y0), y0);
    c.lineTo(ppx(x + hw, y1), y1); c.lineTo(ppx(x - hw, y1), y1); c.closePath();
  }
  R.pk = pk; R.px = ppx; R.pj = (x, y) => pj(x, y); R.unpj = () => unpj();
  R.column = (x, hw, y0, y1) => column(x, hw, y0, y1);

  R.init = function () {
    cv = document.getElementById('game'); c = cv.getContext('2d');
    wrap = document.getElementById('wrap'); stage = document.getElementById('stage');
    for (let i = 0; i < 110; i++) G.stars.push({ x: rand(0, 360), y: rand(0, 800), z: rand(0.2, 1) });
    for (let i = 0; i < 4; i++) blobs.push({ x: rand(0, 360), y: rand(-200, 800), r: rand(90, 170), v: rand(6, 14) });
    // 가장 가까운 층: 빠르게 스쳐 가는 먼지 (깊이감). 판이 위로 좁아지니 양옆으로 넓게 뿌린다
    for (let i = 0; i < 16; i++) dust.push({ x: rand(-160, 520), y: rand(0, 800), v: rand(420, 600), l: rand(12, 26) });
    // 다가오는 별: 소실점(화면 위 먼 곳)에서 퍼져 나오며 커지고 빨라진다 → 앞으로 날아가는 느낌
    for (let i = 0; i < 90; i++) fstars.push({ x: rand(-260, 620), y: rand(0, 800), v: rand(70, 150) });
    addEventListener('resize', R.resize); R.resize();
  };
  R.resize = function () {
    const w = wrap.clientWidth || 360, h = wrap.clientHeight || 640;
    G.H = Math.round(Math.max(560, Math.min(800, G.W * h / w)));
    R.scale = Math.min(w / G.W, h / G.H);
    const cw = Math.round(G.W * R.scale), ch = Math.round(G.H * R.scale);
    stage.style.width = cw + 'px'; stage.style.height = ch + 'px';
    dpr = Math.min(R.cap || 2, devicePixelRatio || 1);
    cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
    PV.cx = G.W / 2; PV.yn = G.H * 0.82; PV.yv = -G.H * 1.15;
    if (skyS) R.makeSky(skyS);
  };
  // ── 우주 배경 ──
  // 층: 성운 그림(아주 천천히 흐름) → 먼 행성·위성 → 반짝이는 먼 별 → 다가오는 별(소실점에서 퍼짐) → 소품 → 스치는 운석 → 먼지
  // 의뢰 그림(bg_w0~9, planet_w0~9, moon_1~3, rock_1~4)이 있으면 그것을, 없으면 코드로 그린 그림을 쓴다.
  const SC = 2, TAU2 = Math.PI * 2;
  const hx = a => Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, '0');
  let skyPanMax = 0;
  const planets = [], fstars = [], rocks = [], rockTex = [], glowTex = {};
  let rockT = 3;
  function glowOf(col) {
    if (glowTex[col]) return glowTex[col];
    const g = document.createElement('canvas'); g.width = g.height = 64; const k = g.getContext('2d'), gr = k.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, col + 'ff'); gr.addColorStop(0.25, col + '88'); gr.addColorStop(1, col + '00');
    k.fillStyle = gr; k.fillRect(0, 0, 64, 64); return (glowTex[col] = g);
  }
  function paintNebula(k, W, H, S) {
    const r = Rng.make(1000 + (S.world || 0) * 77), Rr = (a, b) => a + (b - a) * r();
    const g = k.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, S.sky[0]); g.addColorStop(0.45, S.sky[1]); g.addColorStop(1, S.sky[0]);
    k.fillStyle = g; k.fillRect(0, 0, W, H);
    // 비스듬한 띠를 따라 밝은 구름을 겹쳐 성운을 만든다
    const ang = Rr(-0.5, 0.5), cx = W * Rr(0.35, 0.65), u = W / 360;
    k.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 60; i++) {
      const tp = Rr(-0.1, 1.1), y = tp * H, x = cx + Math.tan(ang) * (tp - 0.5) * H * 0.5 + Rr(-1, 1) * W * 0.32 * (0.3 + r());
      const rad = Rr(30, 190) * u, col = r() < 0.6 ? S.sky[2] : S.sky[1];
      const gr = k.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, col + hx(Rr(0.05, 0.15))); gr.addColorStop(1, col + '00');
      k.fillStyle = gr; k.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // 띠 가운데 밝은 심
    for (let i = 0; i < 10; i++) {
      const tp = Rr(0, 1), y = tp * H, x = cx + Math.tan(ang) * (tp - 0.5) * H * 0.5 + Rr(-1, 1) * W * 0.08, rad = Rr(20, 70) * u;
      const gr = k.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, '#ffffff' + hx(Rr(0.04, 0.09))); gr.addColorStop(1, '#ffffff00');
      k.fillStyle = gr; k.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // 어두운 먼지 줄기
    k.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 18; i++) {
      const tp = Rr(0, 1), y = tp * H, x = cx + Math.tan(ang) * (tp - 0.5) * H * 0.5 + Rr(-1, 1) * W * 0.2, rad = Rr(25, 90) * u;
      const gr = k.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, S.sky[0] + hx(Rr(0.2, 0.45))); gr.addColorStop(1, S.sky[0] + '00');
      k.fillStyle = gr; k.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // 별: 아주 작은 별 많이 + 빛 번지는 별 + 십자 빛 별
    for (let i = 0; i < 900; i++) {
      k.globalAlpha = Rr(0.15, 0.85); k.fillStyle = r() < 0.7 ? '#ffffff' : r() < 0.5 ? '#bcd6ff' : '#ffe2c0';
      const sz = Rr(0.6, 1.8) * u * 0.5; k.fillRect(Rr(0, W), Rr(0, H), sz, sz);
    }
    k.globalAlpha = 1; k.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 36; i++) {
      const x = Rr(0, W), y = Rr(0, H), rad = Rr(3, 9) * u * 0.5, gr = k.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, '#ffffffcc'); gr.addColorStop(0.3, '#cfe0ff55'); gr.addColorStop(1, '#cfe0ff00');
      k.fillStyle = gr; k.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 6; i++) {
      const x = Rr(0, W), y = Rr(0, H), L = Rr(10, 22) * u;
      for (const [dx, dy] of [[1, 0], [0, 1]]) {
        const gr = k.createLinearGradient(x - dx * L, y - dy * L, x + dx * L, y + dy * L);
        gr.addColorStop(0, '#ffffff00'); gr.addColorStop(0.5, '#ffffffcc'); gr.addColorStop(1, '#ffffff00');
        k.fillStyle = gr; k.fillRect(x - dx * L - dy, y - dy * L - dx, dx * L * 2 + dy * 2, dy * L * 2 + dx * 2);
      }
    }
    k.globalCompositeOperation = 'source-over';
  }
  // 코드로 그린 행성: 빛이 왼쪽 위에서 오는 구 + 줄무늬/구덩이 + 대기 테두리 (+ 고리)
  function makePlanet(R, base, band, r, opt = {}) {
    const pad = opt.ring ? R * 1.0 : R * 0.3, half = R + pad, size = Math.ceil(half * 2 * SC);
    const cv2 = document.createElement('canvas'); cv2.width = cv2.height = size;
    const k = cv2.getContext('2d'); k.scale(SC, SC);
    const o = half, ringTilt = -0.35;
    const ringHalf = front => {
      k.save(); k.translate(o, o); k.rotate(ringTilt); k.beginPath();
      k.ellipse(0, 0, R * 1.75, R * 0.42, 0, front ? 0 : Math.PI, front ? Math.PI : TAU2);
      k.lineWidth = R * 0.11; k.strokeStyle = band + '4a'; k.stroke();
      k.lineWidth = R * 0.03; k.strokeStyle = '#ffffff33'; k.stroke(); k.restore();
    };
    if (opt.ring) ringHalf(false);
    k.save(); k.beginPath(); k.arc(o, o, R, 0, TAU2); k.clip();
    k.fillStyle = base; k.fillRect(o - R, o - R, R * 2, R * 2);
    if (opt.bands) {
      k.save(); k.translate(o, o); k.rotate(-0.25);
      for (let i = 0; i < 11; i++) { k.globalAlpha = 0.1 + r() * 0.22; k.fillStyle = r() < 0.55 ? band : '#000000'; k.fillRect(-R * 1.3, -R + r() * R * 2, R * 2.6, R * (0.04 + r() * 0.16)); }
      k.restore(); k.globalAlpha = 1;
    } else {
      for (let i = 0; i < 9; i++) { const a = r() * TAU2, d = r() * R * 0.85, cr = R * (0.05 + r() * 0.13); Art.ell(k, o + Math.cos(a) * d, o + Math.sin(a) * d, cr, cr * 0.85, 0, 'rgba(0,0,0,0.18)'); Art.ell(k, o + Math.cos(a) * d - cr * 0.2, o + Math.sin(a) * d - cr * 0.2, cr * 0.6, cr * 0.5, 0, 'rgba(255,255,255,0.08)'); }
    }
    let gr = k.createRadialGradient(o - R * 0.45, o - R * 0.5, 0, o - R * 0.45, o - R * 0.5, R * 1.1);
    gr.addColorStop(0, 'rgba(255,255,255,0.38)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.05)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    k.fillStyle = gr; k.fillRect(o - R, o - R, R * 2, R * 2);
    gr = k.createRadialGradient(o - R * 0.55, o - R * 0.6, R * 0.2, o - R * 0.3, o - R * 0.35, R * 1.9);
    gr.addColorStop(0, 'rgba(0,0,12,0)'); gr.addColorStop(0.45, 'rgba(0,0,12,0.05)'); gr.addColorStop(0.8, 'rgba(0,0,12,0.75)'); gr.addColorStop(1, 'rgba(0,0,12,0.95)');
    k.fillStyle = gr; k.fillRect(o - R, o - R, R * 2, R * 2);
    k.restore();
    // 대기: 빛을 받는 쪽 테두리가 은은하게 빛남
    k.globalCompositeOperation = 'lighter';
    gr = k.createRadialGradient(o, o, R * 0.9, o, o, R * 1.22);
    gr.addColorStop(0, band + '00'); gr.addColorStop(0.35, band + '55'); gr.addColorStop(1, band + '00');
    k.fillStyle = gr; k.beginPath(); k.arc(o, o, R * 1.22, 0, TAU2); k.fill();
    k.globalCompositeOperation = 'source-over';
    if (opt.ring) ringHalf(true);
    return { cv: cv2, half };
  }
  function makeRock(r) {
    const R = 40, size = R * 2.4 * SC, cv2 = document.createElement('canvas'); cv2.width = cv2.height = size;
    const k = cv2.getContext('2d'); k.scale(SC, SC); const o = R * 1.2, n = 11;
    k.beginPath();
    for (let i = 0; i < n; i++) { const a = i / n * TAU2, d = R * (0.72 + r() * 0.3); k.lineTo(o + Math.cos(a) * d, o + Math.sin(a) * d * 0.85); }
    k.closePath(); k.save(); k.clip();
    k.fillStyle = '#3a3440'; k.fillRect(0, 0, o * 2, o * 2);
    for (let i = 0; i < 6; i++) { const a = r() * TAU2, d = r() * R * 0.6, cr = R * (0.08 + r() * 0.16); Art.ell(k, o + Math.cos(a) * d, o + Math.sin(a) * d, cr, cr * 0.8, 0, 'rgba(0,0,0,0.3)'); }
    let gr = k.createRadialGradient(o - R * 0.5, o - R * 0.55, 0, o - R * 0.4, o - R * 0.45, R * 1.5);
    gr.addColorStop(0, 'rgba(255,240,220,0.45)'); gr.addColorStop(0.45, 'rgba(120,110,130,0.1)'); gr.addColorStop(1, 'rgba(0,0,8,0.85)');
    k.fillStyle = gr; k.fillRect(0, 0, o * 2, o * 2); k.restore();
    return cv2;
  }
  R.makeSky = function (S) {
    skyS = S;
    const w = S.world || 0, bg = Sprites.get('bg_w' + w), SW = G.W * SC, SH = Math.round(G.H * 1.5) * SC;
    sky = document.createElement('canvas'); sky.width = SW;
    // 의뢰 배경: 가로를 맞추고, 화면보다 짧으면 위아래 뒤집은 그림을 이어 붙여 길게 (천천히 왕복하니 이음새가 거울처럼 자연스러움)
    if (bg) {
      const h = Math.round(bg.im.height * SW / bg.im.width), need = Math.round(G.H * SC * 1.3), k2 = sky.getContext('2d');
      sky.height = h >= need ? h : h * 2;
      k2.drawImage(bg.im, 0, 0, SW, h);
      if (h < need) { k2.save(); k2.translate(0, h * 2); k2.scale(1, -1); k2.drawImage(bg.im, 0, 0, SW, h); k2.restore(); }
    }
    else { sky.height = SH; paintNebula(sky.getContext('2d'), SW, SH, S); }
    skyPanMax = Math.max(0, sky.height - G.H * SC);
    // 먼 행성 1개 + 위성 1~2개
    const r = Rng.make(500 + w * 31);
    planets.length = 0;
    const pim = Sprites.get('planet_w' + w), side = r() < 0.5 ? -1 : 1;
    const big = pim ? { im: pim.im, half: 95 } : makePlanet(52 + r() * 26, S.sky[1], S.sky[2], r, { bands: r() < 0.6, ring: r() < 0.45 });
    planets.push({ tex: big, x: G.W / 2 + side * G.W * (0.22 + r() * 0.18), y: G.H * (0.05 + r() * 0.3), v: 2.2, s: 1 });
    for (let i = 0; i < 1 + (r() < 0.5 ? 1 : 0); i++) {
      const mim = Sprites.get('moon_' + (1 + Math.floor(r() * 3)));
      const moon = mim ? { im: mim.im, half: 22 } : makePlanet(12 + r() * 10, '#8a8496', S.sky[2], r, {});
      planets.push({ tex: moon, x: G.W / 2 - side * G.W * (0.1 + r() * 0.3), y: G.H * (0.1 + r() * 0.6), v: 4 + r() * 3, s: 1 });
    }
    props.length = 0;
    const depth = S.k || 0;
    for (let i = 0; i < 5 + depth * 3; i++) props.push({ x: rand(-G.W * 0.45, G.W * 1.45), y: rand(-G.H, G.H), s: rand(0.8, 1.6), rot: rand(0, 6), v: rand(40, 70), w });
  };
  R.onArt = function (name) { if (skyS && /^(bg_|planet_|moon_)/.test(name)) R.makeSky(skyS); if (/^rock_/.test(name)) rockTex.length = 0; };
  R.updateStars = function (dt) {
    const sp = G.state === 'play' && G.phase === 'warn' ? 3 : 1;
    for (const s of G.stars) { s.y += (3 + s.z * 10) * dt * sp; if (s.y > G.H) { s.y = -2; s.x = rand(0, G.W); } }
    for (const b of blobs) { b.y += b.v * dt; if (b.y - b.r > G.H) { b.y = -b.r; b.x = rand(0, G.W); } }
    for (const q of planets) { q.y += q.v * dt; if (q.y - q.tex.half > G.H) { q.y = -q.tex.half - rand(80, 300); q.x = rand(G.W * 0.15, G.W * 0.85); } }
    for (const f of fstars) { const k = pk(f.y); f.y += f.v * k * k * k * dt * sp; if (f.y > G.H + 10) { f.y = rand(-40, 0); f.x = rand(-260, 620); } }
    if ((rockT -= dt) <= 0 && G.state !== 'title') {
      rockT = rand(5, 10);
      const left = Math.random() < 0.5;
      rocks.push({ x: left ? rand(-150, -10) : rand(G.W + 10, G.W + 150), y: -120, v: rand(160, 240), s: rand(0.9, 1.8), rot: rand(0, 6), vr: rand(-1, 1), i: Math.floor(rand(0, 4)) });
    }
    for (const q of rocks) { const k = pk(q.y); q.y += q.v * k * k * dt * sp; q.rot += q.vr * dt; if (q.y > G.H + 150) q.gone = true; }
    for (let i = rocks.length - 1; i >= 0; i--) if (rocks[i].gone) rocks.splice(i, 1);
    for (const d of dust) { const k = pk(d.y); d.y += d.v * k * k * dt * sp; if (d.y > G.H + 30) { d.y = -30; d.x = rand(-G.W * 0.45, G.W * 1.45); } }
    for (const p of props) { const k = pk(p.y); p.y += p.v * k * k * dt * sp; p.rot += dt * 0.3; if (p.y > G.H + 60) { p.y = -60; p.x = rand(-G.W * 0.45, G.W * 1.45); } }
  };

  // 월드별 배경 소품 (뒤로 흘러가는 장식, 판정 없음)
  const props = [];
  const PROP = [
    p => { c.strokeStyle = 'rgba(255,201,60,0.28)'; c.lineWidth = 2; c.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; c.lineTo(Math.cos(a) * 18, Math.sin(a) * 18); } c.closePath(); c.stroke(); },
    p => { c.strokeStyle = 'rgba(230,225,255,0.08)'; c.lineWidth = 1; c.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; c.moveTo(0, 0); c.lineTo(Math.cos(a) * 30, Math.sin(a) * 30); } c.arc(0, 0, 14, 0, 6.3); c.moveTo(24, 0); c.arc(0, 0, 24, 0, 6.3); c.stroke(); },
    p => { c.fillStyle = 'rgba(90,50,30,0.55)'; c.beginPath(); c.moveTo(-16, -6); c.lineTo(-6, -15); c.lineTo(12, -11); c.lineTo(17, 4); c.lineTo(4, 15); c.lineTo(-13, 10); c.closePath(); c.fill(); Art.ell(c, -3, -2, 3, 2, 0, 'rgba(40,20,10,0.6)'); },
    p => { c.strokeStyle = 'rgba(127,224,255,0.3)'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(0, 0, 22, 9, 0, 0, 6.3); c.stroke(); c.beginPath(); c.ellipse(0, 0, 12, 5, 0, 0, 6.3); c.stroke(); },
    p => { Art.ell(c, 0, 0, 14, 9, 0, 'rgba(160,150,180,0.25)'); Art.ell(c, 8, -3, 9, 7, 0, 'rgba(160,150,180,0.2)'); },
    p => { c.fillStyle = 'rgba(80,160,60,0.4)'; c.beginPath(); c.moveTo(0, -20); c.quadraticCurveTo(14, 0, 0, 20); c.quadraticCurveTo(-14, 0, 0, -20); c.fill(); c.strokeStyle = 'rgba(30,80,20,0.5)'; c.beginPath(); c.moveTo(0, -18); c.lineTo(0, 18); c.stroke(); },
    p => { c.strokeStyle = 'rgba(255,215,140,0.25)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-30, 0); c.quadraticCurveTo(-15, -8, 0, 0); c.quadraticCurveTo(15, 8, 30, 0); c.stroke(); },
    p => { for (let i = 0; i < 5; i++) { const a = i * Math.PI * 0.4; Art.ell(c, Math.cos(a) * 7, Math.sin(a) * 7, 6, 3.5, a, 'rgba(255,154,216,0.35)'); } Art.ell(c, 0, 0, 3, 3, 0, 'rgba(255,224,102,0.5)'); },
    p => { c.fillStyle = 'rgba(40,10,6,0.7)'; c.beginPath(); c.moveTo(-14, -8); c.lineTo(2, -14); c.lineTo(15, -2); c.lineTo(8, 13); c.lineTo(-10, 10); c.closePath(); c.fill(); c.strokeStyle = 'rgba(255,106,42,0.7)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-8, -4); c.lineTo(2, 2); c.lineTo(8, -6); c.stroke(); },
    p => { const k = 0.6 + 0.4 * Math.sin(G.time * 3 + p.x); Art.ell(c, 0, 0, 10, 10, 0, `rgba(255,45,85,${0.15 * k})`); Art.ell(c, 0, 0, 4, 4, 0, `rgba(255,120,150,${0.5 * k})`); c.strokeStyle = 'rgba(199,125,255,0.25)'; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, 16, 0, 6.3); c.stroke(); },
  ];
  function drawProps() {
    // 의뢰 배경 그림이 있으면 코드로 그린 소품은 그림체가 달라 빼 둔다
    if (skyS && Sprites.get('bg_w' + (skyS.world || 0))) return;
    for (const p of props) { pj(p.x, p.y); c.translate(p.x, p.y); c.rotate(p.rot); c.scale(p.s, p.s); PROP[p.w](p); }
    unpj();
  }
  // 다가오는 별과 스치는 운석
  function drawFlowStars() {
    const k0 = pk(0), k1 = pk(G.H), warp = G.state === 'play' && G.phase === 'warn';
    c.globalCompositeOperation = 'lighter'; c.fillStyle = '#e8f0ff';
    for (const f of fstars) {
      const k = pk(f.y), a = (k - k0) / (k1 - k0), x = ppx(f.x, f.y), sz = 0.5 + 1.5 * a * a;
      c.globalAlpha = 0.15 + 0.75 * a;
      c.fillRect(x - sz / 2, f.y, sz, sz + f.v * k * k * k * (warp ? 0.09 : 0.018));
    }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }
  function drawRocks() {
    if (!rocks.length) return;
    if (!rockTex.length) for (let i = 0; i < 4; i++) { const sp = Sprites.get('rock_' + (i + 1)); rockTex.push(sp ? sp.im : makeRock(Rng.make(90 + i))); }
    for (const q of rocks) {
      const im = rockTex[q.i % rockTex.length], sz = 96 * q.s;
      pj(q.x, q.y); c.translate(q.x, q.y); c.rotate(q.rot);
      c.globalAlpha = 0.95; c.drawImage(im, -sz / 2, -sz / 2, sz, sz);
    }
    c.globalAlpha = 1; unpj();
  }
  function txt(s, x, y, size, color, align = 'left', font = FD) {
    c.font = `${size}px ${font}`; c.textAlign = align; c.textBaseline = 'middle';
    const w = c.measureText(s).width, max = align === 'center' ? G.W - 20 : G.W * 0.6;
    if (w > max) { size *= max / w; c.font = `${size}px ${font}`; }
    // 어두운 테두리: 밝은 행성·폭발 위에서도 읽히게
    c.lineJoin = 'round'; c.lineWidth = Math.max(2.5, size * 0.16); c.strokeStyle = 'rgba(6,2,18,0.75)'; c.strokeText(s, x, y + 1);
    c.fillStyle = color; c.fillText(s, x, y);
  }

  function drawBg() {
    // 성운 그림은 아주 천천히 위아래로 흐른다 (몇 분에 한 번 왕복). 아래 1픽셀이 남지 않게 2만큼 더 그린다
    if (sky) {
      const pan = skyPanMax * (0.5 - 0.5 * Math.cos(G.time * 0.02));
      c.drawImage(sky, 0, pan, sky.width, G.H * SC, 0, 0, G.W, G.H + 2);
    } else { c.fillStyle = '#0b0618'; c.fillRect(0, 0, G.W, G.H + 2); }
    // 싸우는 자리(화면 가운데 아래)로 내려온 행성·위성은 옅어진다: 부딪히는 물체로 보이지 않게
    for (const q of planets) {
      const t = q.tex, im = t.cv || t.im, h = t.half, a = 0.8 * Math.max(0, Math.min(1, 1 - (q.y - G.H * 0.26) / (G.H * 0.2)));
      if (a <= 0.02) continue;
      c.globalAlpha = a; c.drawImage(im, q.x - h, q.y - h, h * 2, h * 2);
    }
    c.globalAlpha = 1;
    const tint = skyS ? skyS.sky[2] : '#ffffff';
    c.globalCompositeOperation = 'lighter';
    for (const b of blobs) {
      const g = c.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
      g.addColorStop(0, tint + '22'); g.addColorStop(1, tint + '00');
      c.fillStyle = g; c.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
    }
    for (const s of G.stars) {
      c.globalAlpha = (0.2 + s.z * 0.5) * (0.75 + 0.25 * Math.sin(G.time * (1 + s.z * 3) + s.x)); c.fillStyle = s.z > 0.8 ? '#fff' : '#bcd6ff';
      const len = G.phase === 'warn' && G.state === 'play' ? 10 * s.z : 1.4 * s.z + 0.6;
      c.fillRect(s.x, s.y, 1.4 * s.z + 0.4, len);
    }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    drawFlowStars();
    drawProps();
    drawRocks();
    c.strokeStyle = 'rgba(220,235,255,0.16)';
    c.beginPath();
    for (const d of dust) { const k = pk(d.y); c.lineWidth = 1.4 * k; c.moveTo(ppx(d.x, d.y), d.y); c.lineTo(ppx(d.x, d.y + d.l * k), d.y + d.l * k); }
    c.stroke();
  }
  // 그림자: 화면 아래쪽(오른쪽 아래)으로 살짝 어긋난 어두운 타원 → 떠 있는 느낌
  function shadow(x, y, r, k = 1) {
    const sx = x + r * 0.25 + 5, sy = y + r * 0.7 + 16;
    Art.ell(c, sx, sy, r * 1.0 * k, r * 0.46 * k, 0, 'rgba(0,0,12,0.16)');
    Art.ell(c, sx, sy, r * 0.7 * k, r * 0.3 * k, 0, 'rgba(0,0,12,0.2)');
  }
  function drawShadows() {
    for (const e of G.enemies) if (!e.ghost && e.y > -20) { pj(e.x, e.y); shadow(e.x, e.y, e.r); }
    const B = G.boss;
    if (B && !B.ghost) { pjBoss(B); shadow(B.x, B.y, B.r * (B.def.scale || 1), B.entering ? 0.6 + 0.4 * Math.max(0, (B.y + 90) / 240) : 1); }
    if (G.p && G.state !== 'over') { pj(G.p.x, G.p.y); shadow(G.p.x, G.p.y, 16); }
    unpj();
  }

  // 공격 예고: 조준선, 다시 나타날 자리
  function drawTells(e) {
    const lines = e.aimLines || (e.aimLine != null ? [e.aimLine] : null);
    if (lines) {
      c.strokeStyle = `rgba(255,60,90,${0.35 + 0.3 * Math.sin(G.time * 30)})`; c.lineWidth = 2; c.setLineDash([8, 6]);
      for (const a of lines) { c.beginPath(); projLine(e.x, e.y, e.x + Math.cos(a) * 900, e.y + Math.sin(a) * 900, 16); c.stroke(); }
      c.setLineDash([]);
    }
    if (e.warnAt) {
      const k = 0.5 + 0.5 * Math.sin(G.time * 20);
      c.strokeStyle = `rgba(255,140,66,${0.5 + 0.4 * k})`; c.lineWidth = 2;
      pj(e.warnAt.x, e.warnAt.y); c.beginPath(); c.arc(e.warnAt.x, e.warnAt.y, 10 + k * 4, 0, Math.PI * 2); c.stroke(); unpj();
    }
  }
  function drawEnemy(e) {
    if (e.def.thread) { c.strokeStyle = 'rgba(230,220,255,0.35)'; c.lineWidth = 1; c.beginPath(); projLine(e.x, -10, e.x, e.y - 8, 6); c.stroke(); }
    drawTells(e);
    pj(e.x, e.y);
    c.save(); c.translate(e.x, e.y);
    if (e.ghost) c.globalAlpha = 0.45;
    if (e.rotate && (e.vx || e.vy)) c.rotate(Math.atan2(e.vy, e.vx) - Math.PI / 2);
    if (e.flash > 0) c.scale(1.15, 1.15);
    if (e.fodder) c.scale(0.86, 0.86);
    if (e.crown) {
      c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.5; const q = e.r * 4.4; c.drawImage(glowOf('#ffb000'), -q / 2, -q / 2, q, q); c.restore();
      c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(-24, e.r + 9, 48, 5); c.fillStyle = '#ffd23f'; c.fillRect(-24, e.r + 9, 48 * Math.max(0, e.hp / e.maxHp), 5);
      c.fillStyle = '#ffd23f'; c.strokeStyle = '#6e3d00'; c.lineWidth = 1.5; c.beginPath(); const h = -e.r - 8; c.moveTo(-13, h); c.lineTo(-15, h - 14); c.lineTo(-6, h - 7); c.lineTo(0, h - 17); c.lineTo(6, h - 7); c.lineTo(15, h - 14); c.lineTo(13, h); c.closePath(); c.fill(); c.stroke();
      c.scale(1.5, 1.5);
    }
    if (e.gold) {
      const k = 0.5 + 0.5 * Math.sin(G.time * 7);
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.75 + 0.25 * k; c.drawImage(glowOf('#ffd23f'), -34, -34, 68, 68); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      c.scale(1.5, 1.5);
    }
    e.def.draw(c, G.time + e.x * 0.01, e);
    if (e.flash > 0) { c.globalAlpha = 0.6; Art.ell(c, 0, 0, e.r, e.r, 0, '#fff'); c.globalAlpha = 1; }
    if (e.guard) { c.strokeStyle = 'rgba(127,224,255,0.8)'; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, e.r + 4, 0, Math.PI * 2); c.stroke(); }
    c.restore();
    if (e.def.elite && e.hp < e.maxHp) {
      c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(e.x - 14, e.y + e.r + 6, 28, 3);
      c.fillStyle = '#ffd23f'; c.fillRect(e.x - 14, e.y + e.r + 6, 28 * Math.max(0, e.hp / e.maxHp), 3);
    }
    unpj();
  }
  function drawBoss(b) {
    if (b.warn) {
      c.globalAlpha = 0.18 + 0.12 * Math.sin(G.time * 30); c.fillStyle = '#ff2d55';
      column(b.x, b.r, b.y, G.H); c.fill(); c.globalAlpha = 1;
    }
    drawTells(b);
    pjBoss(b);
    c.save(); c.translate(b.x, b.y); c.scale(b.def.scale, b.def.scale);
    // 등장할 때 멀리서 다가오듯 작게 → 크게
    if (b.entering) { const k = 0.55 + 0.45 * Math.max(0, Math.min(1, (b.y + 90) / 240)); c.scale(k, k); }
    if (b.flash > 0) c.scale(1.04, 1.04);
    if (b.ghost) c.globalAlpha = 0.45;
    b.def.draw(c, G.time, b);
    c.globalAlpha = 1;
    if (b.flash > 0) { c.globalAlpha = 0.35; Art.ell(c, 0, 0, b.r, b.r * 1.1, 0, '#fff'); c.globalAlpha = 1; }
    c.restore();
    // 호위 단계 보호막 / 분노
    if (b.guarded) {
      const k = 0.5 + 0.5 * Math.sin(G.time * 8), R = b.r * (b.def.scale || 1) * 1.35;
      c.globalCompositeOperation = 'lighter';
      Art.ell(c, b.x, b.y, R, R, 0, `rgba(127,224,255,${0.1 + 0.06 * k})`);
      c.strokeStyle = `rgba(160,240,255,${0.55 + 0.3 * k})`; c.lineWidth = 2.5; c.beginPath(); c.arc(b.x, b.y, R, 0, Math.PI * 2); c.stroke();
      c.globalCompositeOperation = 'source-over';
    }
    if (b.enraged) { c.globalCompositeOperation = 'lighter'; Art.ell(c, b.x, b.y, b.r * 1.3, b.r * 1.3, 0, `rgba(255,40,70,${0.1 + 0.08 * Math.sin(G.time * 12)})`); c.globalCompositeOperation = 'source-over'; }
    unpj();
  }
  function drawBullets() {
    c.globalCompositeOperation = 'lighter';
    for (const b of G.pb) {
      pj(b.x, b.y);
      if (b.homing && !b.sting) {
        c.save(); c.translate(b.x, b.y); c.rotate(Math.atan2(b.vy, b.vx));
        const ms = Sprites.get('item_missile');
        if (ms) { c.rotate(Math.PI / 2); Sprites.blit(c, ms, 16); }
        else { c.fillStyle = '#ff8c42'; c.fillRect(-6, -2, 12, 4); c.fillStyle = '#fff'; c.fillRect(2, -1, 5, 2); }
        c.restore();
      } else if (b.saw) {
        const sw = Sprites.get(G.p.ev.saw && Sprites.get('item_sawEvo') ? 'item_sawEvo' : 'item_saw');
        c.globalCompositeOperation = 'source-over'; c.save(); c.translate(b.x, b.y); c.rotate(G.time * 18);
        if (sw) Sprites.blit(c, sw, 24); else Art.ell(c, 0, 0, 10, 10, 0, '#cfd8e6');
        c.restore(); c.globalCompositeOperation = 'lighter';
      } else if (b.drone) { Art.ell(c, b.x, b.y, 2.5, 5, 0, '#ffd23f'); }
      else if (b.sting) { Art.ell(c, b.x, b.y, 2.5, 2.5, 0, '#ffe066'); }
      else if (b.big) { Art.ell(c, b.x, b.y, 6, 14, 0, 'rgba(255,93,115,0.5)'); Art.ell(c, b.x, b.y, 3, 10, 0, '#fff0f3'); }
      else { Art.ell(c, b.x, b.y, 4, 9, 0, 'rgba(45,226,166,0.55)'); Art.ell(c, b.x, b.y, 2, 6, 0, '#e6fff7'); }
    }
    c.globalCompositeOperation = 'source-over'; unpj();
  }
  // 적 탄은 내 무기·폭발보다 나중에 그린다 (늘 보이게)
  function drawEnemyBullets() {
    for (const b of G.eb) {
      pj(b.x, b.y);
      if (b.shape === 'sting') {
        c.save(); c.translate(b.x, b.y); c.rotate(Math.atan2(b.vy, b.vx));
        c.fillStyle = b.c; c.beginPath(); c.moveTo(9, 0); c.lineTo(-6, -4); c.lineTo(-6, 4); c.fill();
        c.fillStyle = '#fff'; c.beginPath(); c.moveTo(6, 0); c.lineTo(-3, -1.6); c.lineTo(-3, 1.6); c.fill(); c.restore();
      } else if (b.shape === 'web') {
        Art.ell(c, b.x, b.y, b.r, b.r, 0, 'rgba(224,212,255,0.25)');
        c.strokeStyle = '#f2ecff'; c.lineWidth = 1; c.beginPath();
        for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4 + G.time; c.moveTo(b.x + Math.cos(a) * b.r, b.y + Math.sin(a) * b.r); c.lineTo(b.x - Math.cos(a) * b.r, b.y - Math.sin(a) * b.r); }
        c.stroke(); c.beginPath(); c.arc(b.x, b.y, b.r * 0.55, 0, Math.PI * 2); c.stroke();
      } else if (b.shape === 'gas') {
        const k = b.life !== undefined ? Math.min(1, b.life) : 1;
        c.globalAlpha = 0.7 * k; Art.ell(c, b.x, b.y, b.r + 3, b.r + 1, 0, b.c); Art.ell(c, b.x - 3, b.y - 2, b.r * 0.6, b.r * 0.5, 0, 'rgba(220,255,180,0.6)'); c.globalAlpha = 1;
      } else if (b.shape === 'dust') {
        Art.ell(c, b.x, b.y, b.r + 1.5, b.r + 1.5, 0, 'rgba(224,200,240,0.35)'); Art.ell(c, b.x, b.y, b.r * 0.7, b.r * 0.7, 0, b.c);
      } else if (b.shape === 'blade') {
        c.save(); c.translate(b.x, b.y); c.rotate(Math.atan2(b.vy, b.vx));
        c.fillStyle = b.c; c.beginPath(); c.moveTo(8, 0); c.quadraticCurveTo(0, -6, -7, -2); c.quadraticCurveTo(-2, 0, -7, 2); c.quadraticCurveTo(0, 6, 8, 0); c.fill();
        c.fillStyle = '#fff'; c.fillRect(-2, -0.8, 7, 1.6); c.restore();
      } else if (b.shape === 'dung' || b.shape === 'egg' || b.shape === 'bubble') {
        const blink = b.fuse !== undefined && b.fuse < 0.4 && Math.sin(G.time * 40) > 0;
        if (b.shape === 'bubble') { c.strokeStyle = b.c; c.lineWidth = 2; c.beginPath(); c.arc(b.x, b.y, b.r, 0, Math.PI * 2); c.stroke(); Art.ell(c, b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.3, b.r * 0.3, 0, '#fff'); }
        else { Art.ell(c, b.x, b.y, b.r + 1.5, b.r + 1.5, 0, blink ? '#ffffff' : '#2a1a0a'); Art.ell(c, b.x, b.y, b.r, b.r, 0, b.c); Art.ell(c, b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.3, b.r * 0.3, 0, 'rgba(255,255,255,0.5)'); }
      } else {
        Art.ell(c, b.x, b.y, b.r + 2, b.r + 2, 0, b.c);
        Art.ell(c, b.x, b.y, b.r * 0.55, b.r * 0.55, 0, '#fff');
      }
    }
    unpj();
  }
  // 보급 상자
  function drawChest(it) {
    const k = 0.5 + 0.5 * Math.sin(G.time * 6);
    c.globalCompositeOperation = 'lighter'; Art.ell(c, 0, 0, 22, 22, 0, `rgba(255,210,63,${0.18 + 0.12 * k})`); c.globalCompositeOperation = 'source-over';
    const sp = Sprites.get('item_chest');
    if (sp) { c.translate(0, Math.sin(G.time * 4) * 1.5); Sprites.blit(c, sp, 30); return; }
    c.fillStyle = '#8a4b14'; c.fillRect(-11, -6, 22, 14); c.fillStyle = '#c8741e'; c.fillRect(-12, -10, 24, 6);
    c.fillStyle = '#ffd23f'; c.fillRect(-2, -10, 4, 18); c.fillRect(-12, -5, 24, 2);
  }
  // 무기 그림: 레이저 광선, 화염, 톱날, 번개
  function drawWeapons() {
    const p = G.p;
    c.globalCompositeOperation = 'lighter';
    if (p.beam > 0) {
      const w = p.beamW * (0.85 + 0.15 * Math.sin(G.time * 50)), top = 0, bot = p.y - 18, N = 18;
      // 멀어질수록 가늘어지는 광선: 몇 토막으로 나눠 토막마다 가로 그라데이션
      for (let i = 0; i < N; i++) {
        const y0 = top + (bot - top) * i / N, y1 = top + (bot - top) * (i + 1) / N, ym = (y0 + y1) / 2, k = pk(ym), xm = ppx(p.x, ym);
        const g = c.createLinearGradient(xm - w * k, 0, xm + w * k, 0);
        g.addColorStop(0, 'rgba(255,240,120,0)'); g.addColorStop(0.35, 'rgba(255,220,90,0.35)'); g.addColorStop(0.5, 'rgba(255,255,230,0.95)');
        g.addColorStop(0.65, 'rgba(255,220,90,0.35)'); g.addColorStop(1, 'rgba(255,240,120,0)');
        c.globalAlpha = p.y - ym < 90 ? 0.4 : 0.9; c.fillStyle = g; column(p.x, w, y0, y1 + 0.5); c.fill(); c.globalAlpha = 1;
      }
      pj(p.x, bot); Art.ell(c, p.x, bot, Math.min(16, w * 0.6), Math.min(10, w * 0.35), 0, 'rgba(255,250,200,0.8)'); unpj();
    }
    if (p.flameL > 0) {
      const L = p.flameL, A = p.flameA;
      pj(p.x, p.y);
      // 부드러운 불꽃 덩이를 겹친다: 뿌리는 희고 끝으로 갈수록 붉게
      const N = p.ev.flame ? 26 : 22;
      for (let i = 0; i < N; i++) {
        const f = ((G.time * 2.6 + i * 0.618) % 1), d = 6 + f * L, sp = Math.sin(i * 12.9 + Math.floor(G.time * 2.6 + i * 0.618) * 4.1) * A * 0.85;
        const x = p.x + Math.sin(sp) * d, y = p.y - 14 - Math.cos(sp) * d, r = (7 + f * L * Math.tan(A) * 0.5) * (0.85 + 0.3 * Math.sin(i * 3.7));
        c.globalAlpha = Math.min(1, f * 6) * (1 - f) * (d < 90 ? 0.4 + 0.5 * d / 90 : 0.9);
        c.drawImage(glowOf(f < 0.22 ? '#fff0b0' : f < 0.55 ? (p.ev.flame ? '#7fb8ff' : '#ffa030') : (p.ev.flame ? '#a060ff' : '#ff4a1a')), x - r, y - r * 1.25, r * 2, r * 2.5);
      }
      c.globalAlpha = 0.9; c.drawImage(glowOf('#fff6d0'), p.x - 11, p.y - 32, 22, 26); c.globalAlpha = 1;
      unpj();
    }
    c.globalCompositeOperation = 'source-over';
    const ns = Arms.saws(p);
    if (ns) {
      const R = Arms.sawR(p), evo = p.ev.saw, ssp = Sprites.get(evo && Sprites.get('item_sawEvo') ? 'item_sawEvo' : 'item_saw');
      for (let i = 0; i < ns; i++) {
        const a = p.sawA + i * Math.PI * 2 / ns, x = p.x + Math.cos(a) * R, y = p.y + Math.sin(a) * R;
        pj(x, y); c.translate(x, y); c.rotate(G.time * 14);
        if (ssp) { Sprites.blit(c, ssp, 24); continue; }
        c.fillStyle = evo ? '#ffd23f' : '#cfd8e6'; c.beginPath();
        for (let k = 0; k < 16; k++) { const rr = k % 2 ? 7 : 11; const aa = k * Math.PI / 8; c.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr); }
        c.closePath(); c.fill(); Art.ell(c, 0, 0, 3.5, 3.5, 0, '#4a5568');
      }
      unpj();
    }
    if (G.bolts.length) {
      c.globalCompositeOperation = 'lighter';
      for (const b of G.bolts) {
        const k = b.life / 0.2;
        for (const [w, col] of [[5, `rgba(120,190,255,${0.35 * k})`], [2, `rgba(235,250,255,${k})`]]) {
          c.strokeStyle = col; c.lineWidth = w; c.beginPath();
          b.pts.forEach((q, i) => {
            if (!i) { c.moveTo(ppx(q.x, q.y), q.y); return; }
            const o = b.pts[i - 1], mx = (o.x + q.x) / 2 + rand(-10, 10), my = (o.y + q.y) / 2 + rand(-10, 10);
            c.lineTo(ppx(mx, my), my); c.lineTo(ppx(q.x, q.y), q.y);
          });
          c.stroke();
        }
      }
      c.globalCompositeOperation = 'source-over';
    }
  }
  function drawPlayer() {
    const p = G.p;
    if (G.state === 'over') return;
    // 반딧불호 슬로: 화면을 살짝 푸르게
    if (G.bulletT > 0) { c.fillStyle = 'rgba(120,190,255,0.08)'; c.fillRect(0, 0, G.W, G.H); }
    for (const d of dronePos()) { pj(d.x, d.y); c.translate(d.x, d.y); Art.drone(c, G.time); }
    unpj();
    // 무적 시간: 완전히 사라지지 않고 반투명으로만 깜빡인다 (기체 위치를 놓치지 않게)
    const dim = p.inv > 0 && Math.floor(p.inv * 8) % 2 === 0 ? 0.55 : 1;
    pj(p.x, p.y);
    c.globalCompositeOperation = 'lighter';
    const fl = 0.85 + 0.15 * Math.sin(G.time * 40);
    c.globalAlpha = 0.7; { const tr = Ships.trail(); c.drawImage(glowOf(tr || '#7fd8ff'), p.x - 14 * fl, p.y + 4, 28 * fl, 34 * fl); if (tr) for (let i = 1; i < 6; i++) { c.globalAlpha = 0.85 - i * 0.13; const q = 26 - i * 2.5; c.drawImage(glowOf(tr), p.x - q / 2 - (p.tilt || 0) * i * 5 + Math.sin(G.time * 9 + i) * 1.5, p.y + 12 + i * 9, q, q * 1.3); } }
    c.globalAlpha = 0.35; c.drawImage(glowOf('#b8e6ff'), p.x - 34, p.y - 30, 68, 68);
    if (G.fever > 0) {
      const k = 0.5 + 0.5 * Math.sin(G.time * 16);
      c.globalAlpha = 0.8; c.drawImage(glowOf('#ffb020'), p.x - 62 - k * 6, p.y - 62 - k * 6, 124 + k * 12, 124 + k * 12);
      c.globalAlpha = 0.9; c.strokeStyle = k > 0.5 ? '#ffe98a' : '#ff9a3c'; c.lineWidth = 2.5; c.beginPath(); c.arc(p.x, p.y, 42, 0, Math.PI * 2); c.stroke();
    }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    // 좌우로 움직이면 기체가 기울어짐 (돌면서 폭이 줄어드는 것처럼)
    const tl = p.tilt || 0;
    c.save(); c.translate(p.x, p.y); c.rotate(tl * 0.16); c.scale(1 - Math.abs(tl) * 0.24, 1); c.globalAlpha = dim; Ships.cur.draw(c, G.time); c.globalAlpha = 1;
    if (Math.abs(tl) > 0.15) { c.globalCompositeOperation = 'lighter'; Art.ell(c, -Math.sign(tl) * 9, 2, 6, 10, 0, `rgba(255,255,255,${0.12 * Math.abs(tl)})`); c.globalCompositeOperation = 'source-over'; }
    c.restore();
    if (p.shield > 0) {
      c.strokeStyle = `rgba(94,242,255,${0.5 + 0.2 * Math.sin(G.time * 6)})`; c.lineWidth = 2;
      c.beginPath(); c.arc(p.x, p.y, 22, 0, Math.PI * 2); c.stroke();
      if (p.shield > 1) { c.beginPath(); c.arc(p.x, p.y, 26, 0, Math.PI * 2); c.stroke(); }
    }
    // 폭주 게이지: 기체를 두른 금색 고리 (폭주 중에는 남은 시간)
    const fk = G.fever > 0 ? G.fever / Fever.DUR : G.fvG;
    if (fk > 0.02) {
      const R = G.fever > 0 ? 48 : 30;
      c.lineWidth = 3; c.strokeStyle = 'rgba(255,210,63,0.14)'; c.beginPath(); c.arc(p.x, p.y, R, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = fk > 0.85 && !G.fever ? `rgba(255,235,150,${0.6 + 0.4 * Math.sin(G.time * 14)})` : 'rgba(255,190,50,0.7)';
      c.beginPath(); c.arc(p.x, p.y, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * fk); c.stroke();
    }
    Art.ell(c, p.x, p.y, 3.5, 3.5, 0, '#ff2d75'); Art.ell(c, p.x, p.y, 1.8, 1.8, 0, '#fff');
    unpj();
  }
  function drawItems() {
    for (const it of G.items) {
      pj(it.x, it.y);
      c.save(); c.translate(it.x, it.y);
      if (it.kind === 'heart') { Art.ell(c, 0, 0, 12, 12, 0, 'rgba(255,77,109,0.2)'); Art.heart(c, G.time, 1.2 + Math.sin(G.time * 8) * 0.1); }
      else if (it.kind === 'bomb') Art.bombItem(c, G.time);
      else if (it.kind === 'chest') drawChest(it);
      else Art.pollen(c, G.time + it.x, it.kind === 'xpBig');
      c.restore();
    }
    unpj();
  }
  function drawParts() {
    c.globalCompositeOperation = 'lighter';
    for (const q of G.parts) {
      const k = q.life / q.max;
      pj(q.x, q.y);
      c.globalAlpha = Math.max(0, k);
      if (q.glow) { const sz = q.s * (1.4 - k * 0.4); c.globalAlpha = k * 0.55; c.drawImage(glowOf(q.c), q.x - sz, q.y - sz, sz * 2, sz * 2); }
      else if (q.ring) { c.strokeStyle = q.c; c.lineWidth = 3 * k; c.beginPath(); c.arc(q.x, q.y, q.s * (1 - k) + 2, 0, Math.PI * 2); c.stroke(); }
      else if (q.chunk) { c.save(); c.translate(q.x, q.y); c.rotate(q.rot); c.fillStyle = q.c; c.fillRect(-q.s / 2, -q.s / 3, q.s, q.s * 0.66); c.restore(); }
      else { c.fillStyle = q.c; c.fillRect(q.x - q.s / 2, q.y - q.s / 2, q.s, q.s); }
    }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    for (const t of G.texts) { pj(t.x, t.y); c.globalAlpha = Math.min(1, t.life * 2); txt(String(t.txt), t.x, t.y, t.size, t.c, 'center'); }
    c.globalAlpha = 1; unpj();
  }

  // 화면 아래 가운데: 지금 가진 무기·장비와 단계 (진화하면 금색). 진화할 준비가 되면 반짝인다
  // 보스 필살 공격의 예고(붉은 띠)와 광선. 원근에 맞춰 사다리꼴로 그린다
  function drawHaz() {
    for (const h of Haz.list) {
      if (h.t < 0) continue;
      const on = h.t >= h.warn, k = Math.min(1, h.t / h.warn), blink = 0.5 + 0.5 * Math.sin(h.t * (10 + 14 * k));
      if (h.k === 'ring') {
        pj(h.x, h.y); c.strokeStyle = `rgba(255,70,100,${0.35 + 0.45 * blink})`; c.lineWidth = 5; c.setLineDash([10, 8]); c.beginPath(); c.arc(h.x, h.y, h.r, h.a + 4.5 / 26 * TAU, h.a + TAU - 0.5 / 26 * TAU); c.stroke(); c.setLineDash([]);
        const g = h.a + 2 / 26 * TAU; c.fillStyle = `rgba(120,255,190,${0.5 + 0.4 * blink})`; c.beginPath(); const gx = h.x + Math.cos(g) * h.r, gy = h.y + Math.sin(g) * h.r; c.moveTo(gx + Math.cos(g) * 14, gy + Math.sin(g) * 14); c.lineTo(gx + Math.cos(g + 2.4) * 12, gy + Math.sin(g + 2.4) * 12); c.lineTo(gx + Math.cos(g - 2.4) * 12, gy + Math.sin(g - 2.4) * 12); c.fill(); unpj(); continue;
      }
      if (h.k === 'mark') {
        pj(h.x, h.y); c.translate(h.x, h.y);
        if (!on) {
          c.fillStyle = `rgba(255,50,85,${0.12 + 0.16 * blink * k})`; c.beginPath(); c.arc(0, 0, h.r, 0, Math.PI * 2); c.fill(); c.strokeStyle = `rgba(255,90,120,${0.5 + 0.4 * k})`; c.lineWidth = 2; c.stroke();
          c.beginPath(); c.arc(0, 0, h.r * (1 - k) + 3, 0, Math.PI * 2); c.stroke();
          c.beginPath(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; c.moveTo(Math.cos(a) * h.r * 0.75, Math.sin(a) * h.r * 0.75); c.lineTo(Math.cos(a) * h.r * 1.15, Math.sin(a) * h.r * 1.15); } c.stroke();
        } else {
          const f = Math.max(0, 1 - (h.t - h.warn) / 0.45), R = h.r * (1.1 + 0.35 * (1 - f)); c.globalCompositeOperation = 'lighter';
          c.globalAlpha = f; c.drawImage(glowOf(h.c), -R * 1.3, -R * 1.3, R * 2.6, R * 2.6); c.drawImage(glowOf('#ffffff'), -R * 0.7, -R * 0.7, R * 1.4, R * 1.4);
          c.strokeStyle = h.c; c.lineWidth = 5 * f; c.beginPath(); c.arc(0, 0, R, 0, Math.PI * 2); c.stroke(); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
        }
        unpj(); continue;
      }
      const w2 = h.w / 2 * (on ? 1 : 0.35 + 0.65 * k), y0 = h.k === 'lane' ? 0 : h.p - w2, y1 = h.k === 'lane' ? G.H : h.p + w2, xa = h.k === 'lane' ? h.p - w2 : 0, xb = h.k === 'lane' ? h.p + w2 : G.W;
      const quad = (m) => { const mx = h.k === 'lane' ? w2 * m : 0, my = h.k === 'row' ? w2 * m : 0; c.beginPath(); c.moveTo(ppx(xa + mx, y0 + my), y0 + my); c.lineTo(ppx(xb - mx, y0 + my), y0 + my); c.lineTo(ppx(xb - mx, y1 - my), y1 - my); c.lineTo(ppx(xa + mx, y1 - my), y1 - my); c.closePath(); };
      if (!on) { quad(0); c.fillStyle = `rgba(255,50,85,${0.10 + 0.16 * blink * k})`; c.fill(); c.strokeStyle = `rgba(255,90,120,${0.4 + 0.4 * k})`; c.lineWidth = 1.5; c.stroke(); continue; }
      const f = 1 - (h.t - h.warn) / 0.45; c.globalCompositeOperation = 'lighter';
      c.globalAlpha = 0.55 * f + 0.15; quad(0); c.fillStyle = h.c; c.fill(); c.globalAlpha = 0.8 * f; quad(0.45); c.fillStyle = '#ffffff'; c.fill();
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    }
  }
  // 꿀 웅덩이: 모양 세 가지를 한 번만 그려 두고 돌려 쓴다 (매 프레임 그라데이션을 만들면 느리다)
  const honeyTex = {};
  function honeyOf(evo, n) {
    const key = (evo ? 'e' : 'n') + n; if (honeyTex[key]) return honeyTex[key];
    const cv2 = document.createElement('canvas'), R = 88; cv2.width = cv2.height = 200; const k = cv2.getContext('2d'); k.translate(100, 100);
    const g = k.createRadialGradient(-R * 0.25, -R * 0.3, R * 0.1, 0, 0, R);
    g.addColorStop(0, 'rgba(255,240,150,0.5)'); g.addColorStop(0.55, 'rgba(255,184,40,0.3)'); g.addColorStop(1, evo ? 'rgba(255,120,30,0.2)' : 'rgba(214,120,10,0.16)');
    k.fillStyle = g; k.beginPath();
    for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2, q = R * (1 + 0.05 * Math.sin(a * 5 + n * 2) + 0.03 * Math.sin(a * 3 + n)); k.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
    k.fill(); k.strokeStyle = 'rgba(255,226,120,0.45)'; k.lineWidth = 3; k.stroke();
    k.fillStyle = 'rgba(255,250,210,0.55)'; for (let i = 0; i < 3; i++) { const a = n + i * 2.1; k.beginPath(); k.ellipse(Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5, 8 + i * 2, 6 + i * 1.4, 0, 0, Math.PI * 2); k.fill(); }
    return (honeyTex[key] = cv2);
  }
  function drawZones() {
    for (const z of G.zones) {
      const k = Math.min(1, z.t * 5) * Math.min(1, (z.life - z.t) * 2.5), r = z.r * (0.96 + 0.04 * Math.sin(z.t * 6 + z.ph));
      pj(z.x, z.y); c.save(); c.translate(z.x, z.y); c.scale(k, k * 0.72);
      c.rotate(z.ph + z.t * 0.35); const q = r * 200 / 88; c.drawImage(honeyOf(z.evo, Math.floor(z.ph * 10) % 3), -q / 2, -q / 2, q, q); c.rotate(-z.ph - z.t * 0.35);
      if (z.fire) {
        c.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 4; i++) { const a = i * 1.7 + z.ph, d = r * (0.25 + 0.14 * i), s = 30 + 10 * Math.sin(z.t * 9 + i * 2); c.drawImage(glowOf(i % 2 ? '#ff5a1a' : '#ffb030'), Math.cos(a) * d - s / 2, Math.sin(a) * d - s, s, s * 1.7); }
        c.globalCompositeOperation = 'source-over';
      }
      c.restore(); unpj();
    }
  }
  // 떨어지는 운석: 땅의 표시 원이 좁아지고 불붙은 바위가 내려온다
  function drawFalls() {
    for (const f of G.falls) {
      if (f.t < 0) continue;
      const k = f.t / 0.5, y = f.y - (1 - k) * 330, x = f.x + (1 - k) * 70, sp = Sprites.get('rock_' + (f.k + 1));
      pj(f.x, f.y); c.strokeStyle = `rgba(255,170,80,${0.25 + 0.4 * k})`; c.lineWidth = 2; c.beginPath(); c.ellipse(f.x, f.y, f.r * (1.5 - 0.5 * k), f.r * (1.5 - 0.5 * k) * 0.6, 0, 0, Math.PI * 2); c.stroke();
      c.globalCompositeOperation = 'lighter';
      for (let i = 5; i > 0; i--) { c.globalAlpha = 0.5 - i * 0.07; const s = 34 - i * 3; c.drawImage(glowOf(i > 2 ? '#ff5a2a' : '#ffb35c'), x + i * 5 - s / 2, y - i * 17 - s / 2, s, s); }
      c.globalAlpha = 1; c.drawImage(glowOf('#ff8c42'), x - 27, y - 27, 54, 54); c.globalCompositeOperation = 'source-over';
      c.save(); c.translate(x, y); c.rotate(f.t * 7 + f.k); if (sp) Sprites.blit(c, sp, 30); else Art.ell(c, 0, 0, 13, 12, 0, '#8a6a5a'); c.restore(); unpj();
    }
    c.globalAlpha = 1;
  }
  function drawSlots(p) {
    const ws = Object.keys(p.w), ps = Object.keys(p.ps), ready = Arms.evolvable(p), S = 19, gap = 3;
    const row = (list, y, kind) => {
      let x = G.W / 2 - (list.length * (S + gap) - gap) / 2;
      for (const id of list) {
        const evo = kind === 'w' && p.ev[id], max = kind === 'w' ? W_MAX : P_MAX[id], lv = kind === 'w' ? p.w[id] : p.ps[id], sp = Sprites.get(`icon_${kind}_${id}`), rdy = kind === 'w' && ready.includes(id);
        c.globalAlpha = 0.85;
        c.fillStyle = evo ? 'rgba(120,80,0,0.75)' : 'rgba(8,5,20,0.6)'; c.fillRect(x, y, S, S);
        if (evo || rdy) { c.strokeStyle = evo ? '#ffd23f' : `rgba(255,210,63,${0.4 + 0.6 * Math.abs(Math.sin(G.time * 5))})`; c.lineWidth = 1.5; c.strokeRect(x, y, S, S); }
        if (sp) { c.save(); c.translate(x + S / 2, y + S / 2 - 1); Sprites.blit(c, sp, S - 4); c.restore(); }
        c.fillStyle = 'rgba(255,255,255,0.2)'; c.fillRect(x + 1, y + S - 2, S - 2, 2);
        c.fillStyle = evo || lv >= max ? '#ffd23f' : '#2ff0ff'; c.fillRect(x + 1, y + S - 2, (S - 2) * Math.min(1, lv / max), 2);
        x += S + gap;
      }
    };
    row(ws, G.H - 46, 'w'); row(ps, G.H - 24, 'p');
    c.globalAlpha = 1;
  }
  function drawHud() {
    const p = G.p, W = G.W;
    drawSlots(p);
    // 경험치 바
    c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(0, 0, W, 5);
    c.fillStyle = '#2ff0ff'; c.fillRect(0, 0, W * (p.xp / p.xpNext), 5);
    txt(fmt(G.score), 12, 22, 20, '#fff');
    const where = `LV ${p.level}   ${Run.label()}${G.daily ? ' 📅' : ''}`;
    txt(where, 12, 42, 12, '#ffffff', 'left', FB);
    c.font = `12px ${FB}`;
    const lw = c.measureText(where).width;
    txt(t('diff_' + G.diff), 12 + lw + 8, 42, 12, { easy: '#2de2a6', normal: '#ffd23f', hard: '#ff2d55', nightmare: '#c77dff' }[G.diff], 'left', FB);
    for (let i = 0; i < p.hpMax; i++) {
      c.save(); c.translate(W - 20 - i * 16, 21);
      c.globalAlpha = i < p.hp ? 1 : 0.22; Art.heart(c, G.time, 1); c.restore();
    }
    for (let i = 0; i < p.shieldMax; i++) {
      c.strokeStyle = i < p.shield ? '#5ef2ff' : 'rgba(94,242,255,0.25)'; c.lineWidth = 2;
      c.beginPath(); c.arc(W - 20 - (p.hpMax + i) * 16, 21, 6, 0, Math.PI * 2); c.stroke();
    }
    if (G.combo >= 5) {
      const s = 14 + Math.min(10, G.combo / 10);
      txt(`${G.combo} COMBO`, W - 12, 46, s, G.combo >= 50 ? '#ff8c42' : '#ffd23f', 'right');
      txt(t('comboMult', { m: mult().toFixed(2) }), W - 12, 46 + s * 0.9, 10, 'rgba(255,255,255,0.7)', 'right', FB);
    }
    const B = G.boss;
    if (B) {
      const y = 70;
      txt(B.def.name + (B.enraged ? ' 💢' : ''), W / 2, y, 13, B.enraged ? '#ff6b88' : '#fff', 'center', FB);
      c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(20, y + 10, W - 40, 7);
      const k = Math.max(0, B.hp / B.maxHp);
      c.fillStyle = B.guarded ? '#7fe0ff' : k < 0.5 ? '#ff2d55' : '#ffd23f'; c.fillRect(20, y + 10, (W - 40) * k, 7);
      // 호위 단계 표시 (보스만: 66%·33%)
      c.fillStyle = 'rgba(255,255,255,0.6)';
      if (B.def.chief) c.fillRect(W / 2, y + 9, 1, 9);
      else for (const q of [0.66, 0.33]) c.fillRect(20 + (W - 40) * q, y + 9, 1.5, 9);
    }
  }
  // 보급 상자 여는 연출: 상자가 흔들리다 열리고 오른 무기·장비가 하나씩 튀어나온다
  function drawChestFx() {
    const f = G.chestFx, W = G.W, H = G.H, cy = H * 0.52, big = f.got.length > 1;
    c.fillStyle = 'rgba(6,2,18,0.72)'; c.fillRect(0, 0, W, H);
    const open = Math.min(1, f.t / 0.45), sp = Sprites.get('item_chest');
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = open;
    c.save(); c.translate(W / 2, cy); c.rotate(G.time * 0.6);
    c.fillStyle = big ? 'rgba(255,210,63,0.20)' : 'rgba(127,224,255,0.13)';
    for (let i = 0; i < 12; i++) { c.rotate(Math.PI / 6); c.beginPath(); c.moveTo(0, 0); c.lineTo(-22, -330); c.lineTo(22, -330); c.fill(); }
    c.restore(); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    c.save(); c.translate(W / 2 + Math.sin(f.t * 70) * 5 * (1 - open), cy); c.scale(1 + open * 0.15, 1 + open * 0.15);
    if (sp) Sprites.blit(c, sp, 84); c.restore();
    f.got.forEach((g, i) => {
      const k = Math.max(0, Math.min(1, (f.t - 0.25) / 0.22)), stop = f.t >= g.stop; if (!k) return;
      const n = f.got.length, x = W / 2 + (i - (n - 1) / 2) * 62, y = cy - 40 - 96 * Math.sin(k * Math.PI / 2), z = 54 * (0.4 + 0.6 * k) * (stop ? 1 + 0.35 * Math.max(0, 1 - (f.t - g.stop) / 0.2) : 1), im = Sprites.get(stop ? `icon_${g.kind}_${g.id}` : f.reel[(Math.floor(f.t / 0.07) + i * 3) % f.reel.length]);
      c.fillStyle = 'rgba(20,12,44,0.95)'; c.fillRect(x - z / 2, y - z / 2, z, z); c.strokeStyle = stop ? '#ffd23f' : 'rgba(255,255,255,0.45)'; c.lineWidth = 2; c.strokeRect(x - z / 2, y - z / 2, z, z);
      if (im) { c.save(); c.translate(x, y); Sprites.blit(c, im, z - 8); c.restore(); }
      const mx = g.lv >= (g.kind === 'w' ? W_MAX : P_MAX[g.id]);
      if (stop) txt(mx ? 'MAX' : `Lv ${g.lv}`, x, y + 40, 15, mx ? '#ffd23f' : '#fff', 'center');
    });
    if (big && f.t > 0.5) txt(`LUCKY ×${f.got.length}!`, W / 2, cy - 200, 34, '#ffd23f', 'center');
  }
  function drawOverlays() {
    const W = G.W, H = G.H;
    if (G.fever > 0) {
      const a = Math.min(1, G.fever) * (0.22 + 0.08 * Math.sin(G.time * 10)), g = c.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, H * 0.62);
      g.addColorStop(0, 'rgba(255,180,40,0)'); g.addColorStop(1, `rgba(255,170,30,${a})`); c.fillStyle = g; c.fillRect(0, 0, W, H);
    }
    if (G.state === 'chest' && G.chestFx) { drawChestFx(); return; }
    if (G.phase === 'warn') {
      const a = 0.5 + 0.5 * Math.sin(G.time * 10);
      c.fillStyle = `rgba(255,45,85,${0.12 * a})`; c.fillRect(0, 0, W, H);
      c.fillStyle = `rgba(255,45,85,${0.7 * a})`; c.fillRect(0, H * 0.4 - 26, W, 3); c.fillRect(0, H * 0.4 + 26, W, 3);
      txt(G.warnChief ? 'CAUTION' : 'WARNING', W / 2, H * 0.4 - 4, 40, G.warnChief ? `rgba(255,210,63,${0.6 + 0.4 * a})` : `rgba(255,80,110,${0.6 + 0.4 * a})`, 'center');
      txt(G.warnChief ? t('cautionChief', { name: INFO[G.chiefKey][0] }) : t('warnBoss', { name: BOSSES[STAGES[G.stage].boss].name }), W / 2, H * 0.4 + 46, 13, '#fff', 'center', FB);
    }
    if (G.banner) {
      const t = G.banner.t, a = t < 0.4 ? t / 0.4 : t > 2.4 ? Math.max(0, (3 - t) / 0.6) : 1;
      c.globalAlpha = a;
      const y = H * 0.36, slide = (1 - Math.min(1, t / 0.4)) * 40;
      c.fillStyle = 'rgba(5,3,15,0.55)'; c.fillRect(0, y - 46, W, G.banner.gim ? 118 : 96);
      txt(G.banner.label, W / 2 - slide, y - 24, 13, '#c6ff4d', 'center', FB);
      txt(G.banner.title, W / 2 + slide, y + 6, 34, '#fff', 'center');
      txt(G.banner.sub, W / 2, y + 34, G.banner.newBug ? 13 : 11, G.banner.newBug ? '#ffd23f' : 'rgba(255,255,255,0.6)', 'center', FB);
      if (G.banner.gim) txt(G.banner.gim, W / 2, y + 56, 12, '#ff8c42', 'center', FB);
      c.globalAlpha = 1;
    }
    if (G.phase === 'cleared' && G.clearT < 3.8) {
      const a = Math.min(1, (3.8 - G.clearT) * 2);
      c.globalAlpha = a;
      const boss = !!STAGES[G.stage].boss, last = boss && G.sec === Run.N - 1 && !G.endless;
      txt(last ? t('allClear') : boss ? 'SECTOR CLEAR!' : 'CHIEF DOWN!', W / 2, H * 0.4, 36, '#ffd23f', 'center');
      if (!boss || (healsNow() && !last)) txt(boss ? t('healed') : t('nextBoss'), W / 2, H * 0.4 + 34, 13, '#fff', 'center', FB);
      if (boss && G.paceTxt) { const d = G.paceTxt.d; txt(`🏆 ${d >= 0 ? '+' : '−'}${fmt(Math.abs(d))}`, W / 2, H * 0.4 + 60, 20, d >= 0 ? '#7dff9a' : '#ff7d8e', 'center'); }
      c.globalAlpha = 1;
    }
    if (G.tutorial > 0 && G.state === 'play') {
      c.globalAlpha = Math.min(1, G.tutorial);
      txt(t('tut1'), W / 2, H - 172, 13, '#fff', 'center', FB);
      txt(t('tut2'), W / 2, H - 152, 11, '#c6ff4d', 'center', FB);
      c.globalAlpha = 1;
    }
    if (G.synBanner && G.synBanner.t > 0) {
      const q = G.synBanner, a = Math.min(1, q.t * 5, (3 - q.t) * 2), [m, n] = SYN[q.k]; c.globalAlpha = Math.max(0, a);
      c.fillStyle = 'rgba(40,16,0,0.72)'; c.fillRect(0, H * 0.27 - 34, W, 92); txt('SYNERGY!', W / 2, H * 0.27, 30, '#ffb347', 'center');
      const L = tl('weapons'); txt(`${L[m][2]} + ${L[n][2]}`, W / 2, H * 0.27 + 24, 13, '#ffe9b0', 'center', FB); txt(tl('syn')[q.k], W / 2, H * 0.27 + 44, 13, '#fff', 'center', FB); c.globalAlpha = 1;
    }
    if (G.evoBanner) {
      const tt = G.evoBanner.t, a = tt < 0.3 ? tt / 0.3 : tt > 2.1 ? Math.max(0, (2.6 - tt) / 0.5) : 1, w = tl('weapons')[G.evoBanner.id];
      c.globalAlpha = a;
      const y = H * 0.3, sc = 1 + Math.max(0, 0.3 - tt) * 1.5;
      c.fillStyle = 'rgba(40,20,0,0.6)'; c.fillRect(0, y - 40, W, 88);
      txt(t('evolved'), W / 2, y - 18, 16 * sc, '#ffd23f', 'center', FB);
      txt(`${W_ICON[G.evoBanner.id]} ${w[2]}`, W / 2, y + 10, 30 * sc, '#fff', 'center');
      txt(w[3], W / 2, y + 36, 12, '#ffe9a8', 'center', FB);
      c.globalAlpha = 1;
    }
    if (G.flash > 0) { c.fillStyle = `rgba(255,255,255,${Math.min(0.7, G.flash)})`; c.fillRect(0, 0, W, H); }
  }

  // 한 물체를 그리다 오류가 나도 나머지는 계속 그린다. 바뀐 투명도·합성 방식도 원래대로 돌린다
  let warned = false;
  function safe(fn, a) {
    c.save();
    try { fn(a); } catch (e) { if (!warned) { warned = true; console.error('draw error', e); } }
    c.restore(); unpj(); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }
  R.draw = function () {
    const s = R.scale * dpr;
    // 캔버스 전체를 먼저 지운다 (흔들릴 때 드러나는 가장자리나 반올림으로 남는 줄에 이전 그림이 남지 않게)
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#0b0618'; c.fillRect(0, 0, cv.width, cv.height);
    bs = s; shx = G.shake > 0 ? rand(-1, 1) * G.shake * 0.5 : 0; shy = G.shake > 0 ? rand(-1, 1) * G.shake * 0.5 : 0;
    unpj();
    drawBg();
    if (!G.p || G.state === 'title') return;
    Gimmick.under(c);
    drawShadows();
    safe(drawHaz);
    safe(drawZones);
    drawItems();
    for (const e of G.enemies) safe(drawEnemy, e);
    if (G.boss) safe(drawBoss, G.boss);
    safe(drawBullets);
    if (G.state !== 'over') safe(drawWeapons);
    safe(drawFalls);
    safe(drawParts);
    safe(drawEnemyBullets);
    safe(drawPlayer);
    safe(() => Gimmick.over(c));
    drawHud();
    drawOverlays();
  };
  return R;
})();
