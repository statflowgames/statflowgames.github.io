// 🆕 2026-11-29 2.5D 분위기: 빛 번짐 · 낮게 깔린 안개 · 공기 입자 · 화면 가장자리 어둡게
//   그림: assets/atmos (tools/build_atmos.py, 의뢰서 docs/art-brief-atmosphere.md)
//   켜는 테마만 ATMOS에 둔다 → 되돌리려면 그 테마 줄을 지우면 끝. 비교용: 주소에 ?noatmos
//   전투를 가리지 않게: 인물 뒤(깊이 < 1000)에는 진하게, 인물 앞(깊이 4300)에는 아주 옅고 작게.
//   글자·버튼(깊이 5000 이상)에는 아무것도 덮지 않는다.
const ATMOS = {
  // 6장 흑월 심연: 검은 달 테두리 빛 · 보랏빛 낮은 안개 · 흑월 가루와 재
  abyss: {
    bgGlow: [{ x: 1095, y: 262, size: 980, tint: 0xd8a8ff, a: [0.42, 0.7], ms: 2600 },   // 검은 달 테두리 (배경 그림 좌표)
             { key: 'light_shaft', x: 1060, y: 330, size: 1000, tint: 0xc890ff, a: [0.14, 0.26], ms: 3800, oy: 0.12 },   // 달에서 내려오는 빛줄기
             { x: 400, y: 330, size: 520, tint: 0xc090ff, a: [0.18, 0.32], ms: 3400 }],   // 왼쪽 떠 있는 폐허 섬
    bands: [{ key: 'band_mist', y: 360, h: 130, tint: 0xe6d0ff, a: 0.5, sf: 0.45, drift: 9, depth: 9 },    // 지평선 안개 (먼 배경 앞)
            { key: 'band_mist', y: 424, h: 100, tint: 0xcfb0f4, a: 0.42, sf: 0.8, drift: -14, depth: 12.5 }],   // 땅 끝 안개 (소품 앞, 인물 뒤)
    back: { key: 'p_void', freq: 160, scale: [0.24, 0.55], a: 0.85, speedY: [-14, -40], sf: 0.7, add: true, tint: 0xf0d0ff },
    sparks: { freq: 160, scale: [0.03, 0.08], a: 0.9, speedY: [-18, -50], sf: 0.85, tint: 0xd890ff },   // 떠다니는 작은 빛 알갱이 (light_glow)
    front: { key: 'p_ash', freq: 420, scale: [0.16, 0.32], a: 0.7, speedY: [-20, -55], sf: 1.15, tint: 0x5a4668 },
    vignette: { col: 0x14051e, a: 0.6 },
  },
};

const Atmos = {
  on(theme) { return !!ATMOS[theme] && !(typeof Q !== 'undefined' && Q.has('noatmos')); },
  // 스테이지에 필요한 그림 (Assets.forStage에서)
  keys(theme) {
    if (!this.on(theme)) return [];
    const C = ATMOS[theme], k = new Set(['atmos/light_glow']);
    for (const g of C.bgGlow || []) if (g.key) k.add('atmos/' + g.key);
    for (const b of C.bands || []) k.add('atmos/' + b.key);
    for (const p of [C.back, C.front]) if (p) k.add('atmos/' + p.key);
    return [...k];
  },
  start(sc) {
    const theme = sc.def && sc.def.theme;
    if (!this.on(theme)) return;
    const C = ATMOS[theme], cam = sc.cameras.main, made = [], has = k => sc.textures.exists(k);
    const keep = o => { made.push(o); return o; };
    // 1) 배경 그림 속 광원 빛 번짐 (먼 배경과 같은 시차 0.35, 그림 한 장마다 — 홀수 장은 좌우가 뒤집혀 있다)
    const fs = 0.74, fw = 1536 * fs;
    for (let i = 0; i * fw * 0.35 < STAGE_W * 0.35 + W; i++) {
      for (const g of C.bgGlow || []) {
        const key = 'atmos/' + (g.key || 'light_glow'); if (!has(key)) continue;
        const gx = i * fw + (i % 2 ? 1536 - g.x : g.x) * fs, gy = -40 + g.y * fs;
        const im = keep(sc.add.image(gx, gy, key).setOrigin(0.5, g.oy ?? 0.5).setScrollFactor(0.35, 1).setDepth(1).setBlendMode(Phaser.BlendModes.ADD).setTint(g.tint));
        im.setScale(g.size / im.width).setAlpha(g.a[0]);
        sc.tweens.add({ targets: im, alpha: g.a[1], duration: g.ms, yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: Math.random() * g.ms });
      }
    }
    // 2) 안개 띠: 화면 폭 하나를 카메라에 붙이고 무늬만 흘린다 (바닥과 같은 방식)
    const bands = [];
    for (const b of C.bands || []) {
      const key = 'atmos/' + b.key; if (!has(key)) continue;
      const src = sc.textures.get(key).getSourceImage(), s = b.h / src.height;
      const t = keep(sc.add.tileSprite(0, b.y, W, b.h, key).setOrigin(0).setScrollFactor(0).setDepth(b.depth).setTint(b.tint).setAlpha(b.a));
      t.tileScaleX = t.tileScaleY = s;
      bands.push({ t, b, s });
    }
    // 3) 공기 입자: 뒤(인물 뒤, 진하게) · 앞(인물 앞, 옅고 드물게)
    //   나오는 자리 = 지금 카메라가 보는 곳 (시차 sf 기준). 나온 뒤에는 그 자리에 남아 카메라가 움직이면 시차만큼 흘러간다
    const emit = (p, depth) => {
      if (!p || !has('atmos/' + p.key)) return null;
      const key = 'atmos/' + p.key, tex = sc.textures.get(key), strip = p.key.startsWith('p_');
      if (strip && !tex.has('a0')) for (let i = 0; i < 4; i++) tex.add('a' + i, 0, i * 96, 0, 96, 96);
      const e = sc.add.particles(0, 0, key, {
        ...(strip ? { frame: ['a0', 'a1', 'a2', 'a3'] } : {}), x: { onEmit: () => cam.scrollX * p.sf + Phaser.Math.Between(-120, W + 120) }, y: { min: 300, max: H + 20 },
        speedY: { min: p.speedY[0], max: p.speedY[1] }, speedX: { min: -14, max: 14 }, rotate: { min: -40, max: 40 },
        scale: { min: p.scale[0], max: p.scale[1] }, alpha: { onEmit: () => 0, onUpdate: (q, k, t) => Math.sin(t * Math.PI) * p.a },
        lifespan: { min: 4500, max: 8500 }, frequency: p.freq, advance: 6000,
        blendMode: p.add ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL, tint: p.tint || 0xffffff,
      }).setScrollFactor(p.sf, 1).setDepth(depth);
      return keep(e);
    };
    emit(C.back, 15); emit(C.sparks && { key: 'light_glow', add: true, ...C.sparks }, 16); emit(C.front, 4300);
    // 4) 화면 가장자리 어둡게 (글자·버튼보다 아래)
    if (C.vignette) {
      const k = 'atmos_vig';
      if (!has(k)) {
        const c = sc.textures.createCanvas(k, 320, 180), x = c.getContext(), gr = x.createRadialGradient(160, 96, 40, 160, 96, 200);
        gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.25)'); gr.addColorStop(1, 'rgba(0,0,0,1)');
        x.fillStyle = gr; x.fillRect(0, 0, 320, 180); c.refresh();
      }
      keep(sc.add.image(W / 2, H / 2, k).setDisplaySize(W, H).setScrollFactor(0).setDepth(4400).setTint(C.vignette.col).setAlpha(C.vignette.a));
    }
    // 매 프레임: 안개 띠 흘리기 (카메라 시차 + 천천히 떠가기)
    const tick = () => {
      const sx = cam.scrollX, now = sc.time.now / 1000;
      for (const { t, b, s } of bands) t.tilePositionX = (sx * b.sf + now * b.drift) / s;
    };
    tick(); sc.events.on('prerender', tick);
    sc.events.once('shutdown', () => sc.events.off('prerender', tick));
    sc.atmos = { made, theme };
  },
};
