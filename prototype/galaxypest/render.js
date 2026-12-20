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
  let bs = 1, shx = 0, shy = 0, floorZ = 0;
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
    addEventListener('resize', R.resize); R.resize();
  };
  R.resize = function () {
    const w = wrap.clientWidth || 360, h = wrap.clientHeight || 640;
    G.H = Math.round(Math.max(560, Math.min(800, G.W * h / w)));
    R.scale = Math.min(w / G.W, h / G.H);
    const cw = Math.round(G.W * R.scale), ch = Math.round(G.H * R.scale);
    stage.style.width = cw + 'px'; stage.style.height = ch + 'px';
    dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
    PV.cx = G.W / 2; PV.yn = G.H * 0.82; PV.yv = -G.H * 1.15;
    if (skyS) R.makeSky(skyS);
  };
  R.makeSky = function (S) {
    skyS = S; sky = document.createElement('canvas');
    sky.width = G.W; sky.height = G.H;
    const k = sky.getContext('2d'), g = k.createLinearGradient(0, 0, 0, G.H);
    g.addColorStop(0, S.sky[0]); g.addColorStop(1, S.sky[1]);
    k.fillStyle = g; k.fillRect(0, 0, G.W, G.H);
    // 멀리 보이는 행성
    const px = G.W * 0.78, py = G.H * 0.22, pr = 46;
    const pg = k.createRadialGradient(px - 14, py - 14, 4, px, py, pr);
    pg.addColorStop(0, S.sky[2]); pg.addColorStop(1, S.sky[0]);
    k.globalAlpha = 0.45; k.fillStyle = pg; k.beginPath(); k.arc(px, py, pr, 0, Math.PI * 2); k.fill();
    k.globalAlpha = 0.25; k.strokeStyle = S.sky[2]; k.lineWidth = 2;
    k.beginPath(); k.ellipse(px, py, pr * 1.6, pr * 0.35, -0.3, 0, Math.PI * 2); k.stroke();
    k.globalAlpha = 1;
    // 중심부: 아래쪽이 월드 색으로 물듦 / 보스 둥지: 위가 어둡고 가장자리가 붉게
    const depth = S.k || 0;
    if (depth >= 1) {
      const d = k.createLinearGradient(0, G.H * 0.4, 0, G.H); d.addColorStop(0, S.sky[2] + '00'); d.addColorStop(1, S.sky[2] + '40');
      k.fillStyle = d; k.fillRect(0, 0, G.W, G.H);
    }
    if (depth >= 2) {
      const v = k.createRadialGradient(G.W / 2, G.H / 2, G.H * 0.3, G.W / 2, G.H / 2, G.H * 0.75);
      v.addColorStop(0, 'rgba(120,0,30,0)'); v.addColorStop(1, 'rgba(120,0,30,0.45)');
      k.fillStyle = v; k.fillRect(0, 0, G.W, G.H);
    }
    props.length = 0;
    for (let i = 0; i < 5 + depth * 3; i++) props.push({ x: rand(-G.W * 0.45, G.W * 1.45), y: rand(-G.H, G.H), s: rand(0.8, 1.6), rot: rand(0, 6), v: rand(40, 70), w: S.world || 0 });
  };
  R.updateStars = function (dt) {
    const sp = G.state === 'play' && G.phase === 'warn' ? 3 : 1;
    for (const s of G.stars) { s.y += (8 + s.z * 34) * dt * sp; if (s.y > G.H) { s.y = -2; s.x = rand(0, G.W); } }
    for (const b of blobs) { b.y += b.v * dt; if (b.y - b.r > G.H) { b.y = -b.r; b.x = rand(0, G.W); } }
    floorZ += 0.045 * dt * sp;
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
    for (const p of props) { pj(p.x, p.y); c.translate(p.x, p.y); c.rotate(p.rot); c.scale(p.s, p.s); PROP[p.w](p); }
    unpj();
  }
  // 바닥 격자: 깊이(z)로 같은 간격 → 화면에서는 멀수록 촘촘. 가까이 다가오며 흐른다
  function drawFloor() {
    const W = G.W, H = G.H, tint = skyS ? skyS.sky[2] : '#7fe0ff';
    const kTop = pk(0), kBot = pk(H + 2), zTop = 1 / kTop, zBot = 1 / kBot, dz = 0.034;
    c.globalCompositeOperation = 'lighter'; c.strokeStyle = tint;
    let z = zBot + dz - ((floorZ + zBot) % dz);
    for (; z < zTop; z += dz) {
      const k = 1 / z, y = PV.yv + (PV.yn - PV.yv) * k, f = (k - kTop) / (kBot - kTop);
      c.globalAlpha = 0.04 + 0.2 * f * f; c.lineWidth = 0.7 + f * 1.0;
      c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke();
    }
    c.lineWidth = 1; c.globalAlpha = 1;
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, tint + '00'); g.addColorStop(0.5, tint + '18'); g.addColorStop(1, tint + '48');
    c.strokeStyle = g; c.beginPath();
    for (let i = -9; i <= 9; i++) { const X = PV.cx + i * 44; c.moveTo(ppx(X, H + 2), H + 2); c.lineTo(ppx(X, 0), 0); }
    c.stroke();
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    // 먼 곳 안개: 위쪽(멀리)을 하늘색으로 덮어 깊이를 준다
    const sk = skyS ? skyS.sky[0] : '#0b0618', fg = c.createLinearGradient(0, 0, 0, H * 0.42);
    fg.addColorStop(0, sk + 'cc'); fg.addColorStop(1, sk + '00');
    c.fillStyle = fg; c.fillRect(0, 0, W, H * 0.42);
  }

  function txt(s, x, y, size, color, align = 'left', font = FD) {
    c.font = `${size}px ${font}`; c.textAlign = align; c.textBaseline = 'middle';
    const w = c.measureText(s).width, max = align === 'center' ? G.W - 20 : G.W * 0.6;
    if (w > max) { size *= max / w; c.font = `${size}px ${font}`; }
    c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillText(s, x + 1.5, y + 2);
    c.fillStyle = color; c.fillText(s, x, y);
  }

  function drawBg() {
    // 화면 비율에 맞춰 늘릴 때 반올림으로 맨 아래 1픽셀이 남을 수 있어서 2만큼 더 그린다
    if (sky) c.drawImage(sky, 0, 0, G.W, G.H + 2); else { c.fillStyle = '#0b0618'; c.fillRect(0, 0, G.W, G.H + 2); }
    const tint = skyS ? skyS.sky[2] : '#ffffff';
    c.globalCompositeOperation = 'lighter';
    for (const b of blobs) {
      const g = c.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
      g.addColorStop(0, tint + '22'); g.addColorStop(1, tint + '00');
      c.fillStyle = g; c.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
    }
    for (const s of G.stars) {
      c.globalAlpha = 0.3 + s.z * 0.7; c.fillStyle = s.z > 0.8 ? '#fff' : '#bcd6ff';
      const len = G.phase === 'warn' && G.state === 'play' ? 10 * s.z : 1.4 * s.z + 0.6;
      c.fillRect(s.x, s.y, 1.4 * s.z + 0.4, len);
    }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    drawFloor();
    drawProps();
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
    if (e.ghost) c.globalAlpha = 0.25;
    if (e.rotate && (e.vx || e.vy)) c.rotate(Math.atan2(e.vy, e.vx) - Math.PI / 2);
    if (e.flash > 0) c.scale(1.15, 1.15);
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
    if (b.ghost) c.globalAlpha = 0.3;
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
        c.fillStyle = '#ff8c42'; c.fillRect(-6, -2, 12, 4); c.fillStyle = '#fff'; c.fillRect(2, -1, 5, 2); c.restore();
      } else if (b.drone) { Art.ell(c, b.x, b.y, 2.5, 5, 0, '#ffd23f'); }
      else if (b.sting) { Art.ell(c, b.x, b.y, 2.5, 2.5, 0, '#ffe066'); }
      else if (b.big) { Art.ell(c, b.x, b.y, 6, 14, 0, 'rgba(255,93,115,0.5)'); Art.ell(c, b.x, b.y, 3, 10, 0, '#fff0f3'); }
      else { Art.ell(c, b.x, b.y, 4, 9, 0, 'rgba(45,226,166,0.55)'); Art.ell(c, b.x, b.y, 2, 6, 0, '#e6fff7'); }
    }
    c.globalCompositeOperation = 'source-over';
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
        c.fillStyle = g; column(p.x, w, y0, y1 + 0.5); c.fill();
      }
      pj(p.x, bot); Art.ell(c, p.x, bot, Math.min(16, w * 0.6), Math.min(10, w * 0.35), 0, 'rgba(255,250,200,0.8)'); unpj();
    }
    if (p.flameL > 0) {
      const L = p.flameL, A = p.flameA;
      pj(p.x, p.y);
      for (let i = 0; i < 9; i++) {
        const f = ((G.time * 3.2 + i / 9) % 1), d = 14 + f * L, sp = Math.sin(i * 7.3 + G.time * 20) * A * 0.7 * f;
        const x = p.x + Math.sin(sp) * d, y = p.y - 14 - Math.cos(sp) * d, r = 5 + f * L * Math.tan(A) * 0.55;
        Art.ell(c, x, y, r, r, 0, `rgba(255,${Math.round(200 - f * 140)},60,${0.38 * (1 - f)})`);
      }
      Art.ell(c, p.x, p.y - 18, 7, 9, 0, 'rgba(255,240,180,0.7)');
      unpj();
    }
    c.globalCompositeOperation = 'source-over';
    const ns = Arms.saws(p);
    if (ns) {
      const R = Arms.sawR(p), evo = p.ev.saw;
      for (let i = 0; i < ns; i++) {
        const a = p.sawA + i * Math.PI * 2 / ns, x = p.x + Math.cos(a) * R, y = p.y + Math.sin(a) * R;
        pj(x, y); c.translate(x, y); c.rotate(G.time * 14);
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
    drawWeapons();
    // 반딧불호 슬로: 화면을 살짝 푸르게
    if (G.bulletT > 0) { c.fillStyle = 'rgba(120,190,255,0.08)'; c.fillRect(0, 0, G.W, G.H); }
    for (const d of dronePos()) { pj(d.x, d.y); c.translate(d.x, d.y); Art.drone(c, G.time); }
    unpj();
    if (p.inv > 0 && Math.floor(p.inv * 12) % 2 === 0) return;
    pj(p.x, p.y);
    // 좌우로 움직이면 기체가 기울어짐 (돌면서 폭이 줄어드는 것처럼)
    const tl = p.tilt || 0;
    c.save(); c.translate(p.x, p.y); c.rotate(tl * 0.16); c.scale(1 - Math.abs(tl) * 0.24, 1); Ships.cur.draw(c, G.time);
    if (Math.abs(tl) > 0.15) { c.globalCompositeOperation = 'lighter'; Art.ell(c, -Math.sign(tl) * 9, 2, 6, 10, 0, `rgba(255,255,255,${0.12 * Math.abs(tl)})`); c.globalCompositeOperation = 'source-over'; }
    c.restore();
    if (p.shield > 0) {
      c.strokeStyle = `rgba(94,242,255,${0.5 + 0.2 * Math.sin(G.time * 6)})`; c.lineWidth = 2;
      c.beginPath(); c.arc(p.x, p.y, 22, 0, Math.PI * 2); c.stroke();
      if (p.shield > 1) { c.beginPath(); c.arc(p.x, p.y, 26, 0, Math.PI * 2); c.stroke(); }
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
      if (q.ring) { c.strokeStyle = q.c; c.lineWidth = 3 * k; c.beginPath(); c.arc(q.x, q.y, q.s * (1 - k) + 2, 0, Math.PI * 2); c.stroke(); }
      else if (q.chunk) { c.save(); c.translate(q.x, q.y); c.rotate(q.rot); c.fillStyle = q.c; c.fillRect(-q.s / 2, -q.s / 3, q.s, q.s * 0.66); c.restore(); }
      else { c.fillStyle = q.c; c.fillRect(q.x - q.s / 2, q.y - q.s / 2, q.s, q.s); }
    }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    for (const t of G.texts) { pj(t.x, t.y); c.globalAlpha = Math.min(1, t.life * 2); txt(String(t.txt), t.x, t.y, t.size, t.c, 'center'); }
    c.globalAlpha = 1; unpj();
  }

  function drawHud() {
    const p = G.p, W = G.W;
    // 경험치 바
    c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(0, 0, W, 5);
    c.fillStyle = '#c6ff4d'; c.fillRect(0, 0, W * (p.xp / p.xpNext), 5);
    txt(fmt(G.score), 12, 22, 20, '#fff');
    const where = `LV ${p.level}   ${Run.label()}${G.daily ? ' 📅' : ''}`;
    txt(where, 12, 42, 11, '#c6ff4d', 'left', FB);
    c.font = `11px ${FB}`;
    const lw = c.measureText(where).width;
    txt(t('diff_' + G.diff), 12 + lw + 8, 42, 11, { easy: '#2de2a6', normal: '#ffd23f', hard: '#ff2d55', nightmare: '#c77dff' }[G.diff], 'left', FB);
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
  function drawOverlays() {
    const W = G.W, H = G.H;
    if (G.phase === 'warn') {
      const a = 0.5 + 0.5 * Math.sin(G.time * 10);
      c.fillStyle = `rgba(255,45,85,${0.12 * a})`; c.fillRect(0, 0, W, H);
      c.fillStyle = `rgba(255,45,85,${0.7 * a})`; c.fillRect(0, H * 0.4 - 26, W, 3); c.fillRect(0, H * 0.4 + 26, W, 3);
      txt(G.warnChief ? 'CAUTION' : 'WARNING', W / 2, H * 0.4 - 4, 40, G.warnChief ? `rgba(255,210,63,${0.6 + 0.4 * a})` : `rgba(255,80,110,${0.6 + 0.4 * a})`, 'center');
      txt(G.warnChief ? t('cautionChief', { name: INFO[STAGES[G.stage].featured][0] }) : t('warnBoss', { name: BOSSES[STAGES[G.stage].boss].name }), W / 2, H * 0.4 + 46, 13, '#fff', 'center', FB);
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
      txt(last ? t('allClear') : boss ? 'SECTOR CLEAR!' : 'STAGE CLEAR!', W / 2, H * 0.4, 36, '#ffd23f', 'center');
      txt(boss ? t('healed') : t('nextBoss'), W / 2, H * 0.4 + 34, 13, '#fff', 'center', FB);
      c.globalAlpha = 1;
    }
    if (G.tutorial > 0 && G.state === 'play') {
      c.globalAlpha = Math.min(1, G.tutorial);
      txt(t('tut1'), W / 2, H - 70, 13, '#fff', 'center', FB);
      txt(t('tut2'), W / 2, H - 50, 11, '#c6ff4d', 'center', FB);
      c.globalAlpha = 1;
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
    drawItems();
    for (const e of G.enemies) drawEnemy(e);
    if (G.boss) drawBoss(G.boss);
    drawBullets();
    drawPlayer();
    drawParts();
    Gimmick.over(c);
    drawHud();
    drawOverlays();
  };
  return R;
})();
