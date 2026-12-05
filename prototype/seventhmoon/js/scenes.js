// 타이틀, 챕터 지도, 캠프, 메뉴(가방·대장간·상점·스킬·리세), 엔딩
const HERO_PLAYABLE = { warrior: true, mage: true, paladin: true, rogue: true, ranger: true, hexblade: true };
const HERO_KEYS = ['warrior', 'mage', 'paladin', 'rogue', 'ranger', 'hexblade'];
// 직업 전용 방이 나오는 장 (해당 장 두 번째 스테이지를 깨면)
const CLASS_ROOM = { warrior: 1, rogue: 2, paladin: 3, ranger: 4, mage: 5, hexblade: 6 };
const HERO_STAR = { warrior: 1, mage: 3, paladin: 2, rogue: 2, ranger: 2, hexblade: 3 };
const HERO_HINT = { ranger: '3장 모래폭풍 협곡에서 구출', hexblade: '다크 엔딩을 보면 열림' };
function heroOpen(k, s) { return !HERO_HINT[k] || (s && s.unlocked[k]) || globalUnlocks()[k]; }

// ---------------------------------------------------------------------------
class Title extends Phaser.Scene {
  constructor() { super('title'); }
  preload() { Save.fixSlot(); Assets.preloadFor(this, Assets.forTitle(Save.has() ? Save.load() : null)); }   // ✏️ 2026-12-03 fixSlot: 빈 슬롯에서 새로 시작하다 그만뒀으면 원래 모험으로
  create(data) {
    this.t = 0; this.rig = null; this.layers = null;
    if (typeof Demo !== 'undefined') this.time.delayedCall(0, () => Demo.badge(this));   // 🆕 2026-12-04 공개 체험판 표시
    if (data && data.pick) this.time.delayedCall(60, () => this.pickHero());   // 🆕 2026-11-28 체험을 마치고 돌아오면 직업 선택을 다시 연다
    // 🆕 2026-11-26 타이틀 전용 겹 그림 (tools/import_title_v2.py). 없으면(또는 ?oldtitle) 예전 화면
    if (this.textures.exists('title/sky') && !Q.has('oldtitle')) return this.createArt();
    const bg = UI.img(this, W / 2, H / 2, 'story/opening') || this.add.image(W / 2, 0, 'bg/far').setOrigin(0.5, 0);
    bg.setDisplaySize(W, W * bg.height / bg.width);
    this.add.rectangle(0, 0, W, H, 0x120a20, 0.5).setOrigin(0);
    const hk = Save.has() && Save.load() ? Save.data.hero : 'warrior';
    const r = new Rig(this, RIGS[hk]());
    r.measure(P.stand);
    const ts = 0.62 * 0.5 / r.def.scale * (r.def.scale / 0.5);
    r.c.setPosition(230, 690 - r.foot * r.def.scale * 1.24).setScale(r.def.scale * 1.24);
    this.rig = r; this.t = 0;
    // ✏️ 2026-11-22 제목 변경: 일곱 번째 달 → 흑월 — 여섯 달의 수호자 (다국어 표는 js/data/title.js)
    const GT = gameTitle(I18N.titleLang());
    if (this.textures.exists(GT.logo)) {
      // ✏️ 로고 그림 (금속 금빛 글자 + 흑월 광환). 천천히 숨 쉬듯 빛난다
      const lg = this.add.image(W / 2 + 120, 146, GT.logo); lg.setScale(Math.min(520 / lg.width, 270 / lg.height));
      this.tweens.add({ targets: lg, scale: lg.scale * 1.02, duration: 2600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    } else {
      UI.text(this, W / 2 + 120, 128, GT.main, 120, '#ffe7a8', { serif: true, stroke: '#3a1606', st: 14 }).setOrigin(0.5);
      UI.text(this, W / 2 + 120, 214, '— ' + GT.sub + ' —', 32, '#f0d9b0', { serif: true, stroke: '#2a1206', st: 6 }).setOrigin(0.5);
      UI.text(this, W / 2 + 120, 284, GT.brand.toUpperCase(), 16, '#c8b090', { stroke: '#2a1206', st: 4 }).setOrigin(0.5).setLetterSpacing(10);
    }
    const has = Save.has() && Save.load();
    let y = 340;
    if (has) {
      const s = Save.data;
      UI.button(this, W / 2 + 120, y, '이어하기', () => this.cont(), { w: 360, h: 70, size: 30 });
      UI.text(this, W / 2 + 120, y + 48, tf('{0} Lv.{1} · {2}장 {3}', DB.heroes[s.hero].name, s.lv, s.ch, CHAPTERS[s.ch - 1].name) + (s.savedAt ? `  ·  ${UI.savedAgo(s)}` : ''), 18, '#e8dcc8').setOrigin(0.5);   // ✏️ 2026-11-26 마지막 저장
      y += 110;
    }
    UI.button(this, W / 2 + 120, y, has ? '저장 슬롯' : '새로 시작', () => (has ? this.slots() : this.newGame(false)), { w: 360, h: 66, size: 28, col: has ? 0x4a2a14 : 0x7a3a10 });   // ✏️ 2026-12-03 저장 슬롯
    y += 90;
    UI.button(this, W / 2 + 30, y, '조작법', () => this.help(), { w: 175, h: 56, size: 22, col: 0x3a2a1a });
    UI.button(this, W / 2 + 210, y, '설정', () => openSettings(this), { w: 175, h: 56, size: 22, col: 0x2a3a5a });
    SFX.music('bgm_title');
    this.input.keyboard.once('keydown-ENTER', () => (has ? this.cont() : this.newGame(false)));
  }
  // 🆕 2026-11-26 새 타이틀: 하늘 · 구름 · 먼 산 · 중간 · 안개 · 앞 절벽 · 주인공 6인 (겹마다 다른 속도로 아주 느리게 흔들림)
  //   흑월 광환이 숨 쉬고, 여섯 달이 차례로 반짝이고, 반딧불이 난다. 로고는 흑월 위, 버튼은 오른쪽 명판 위
  createArt() {
    const S = W / 1440 * 1.03, X = x => W / 2 + (x - 720) * S, Y = y => H / 2 + (y - 405) * S;
    const world = this.add.container(W / 2, H / 2);   // 처음 켤 때 다가오는 연출용
    const L = [];
    const layer = (key, f, o = {}) => { const im = this.add.image(0, 0, key).setScale(S); world.add(im); L.push({ o: im, f, x0: 0 }); return im; };
    layer('title/sky', 0.2);
    // 흑월 광환 (하늘 흑월 중심 1440 기준 (721, 309), 지름 약 305 — 광환 고리 지름 410)
    const gx = X(721) - W / 2, gy = Y(309) - H / 2;
    const glow = this.add.image(gx, gy, 'title/moonglow').setScale(S * 0.78).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.6);
    world.add(glow); L.push({ o: glow, f: 0.2, x0: gx });
    this.tweens.add({ targets: glow, alpha: 0.95, scale: S * 0.81, duration: 2600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    // 여섯 달이 차례로 반짝 (적·황·백·청·은·녹)
    const fx = typeof TitleFx !== 'undefined' && TitleFx.on(), moons = [];   // 🆕 2026-12-01 표지 연출 보강 (js/title-fx.js, ?oldtitle2면 예전)
    [[349, 169, 0xff6a4a], [478, 109, 0xffd84a], [632, 70, 0xfff6e0], [808, 71, 0x6ab8ff], [960, 109, 0xd8e0ff], [1091, 166, 0x7ae07a]].forEach(([x, y, col], i) => {
      const c = this.add.circle(X(x) - W / 2, Y(y) - H / 2, 58 * S, col, 1).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
      world.add(c); L.push({ o: c, f: 0.2, x0: c.x }); moons.push(c);
      this.tweens.add({ targets: c, alpha: 0.4, scale: 1.15, duration: 700, yoyo: true, delay: 1800 + i * 420, repeat: -1, repeatDelay: 3600, ease: 'Sine.inOut' });
    });
    // 구름 (좌우로 흐름)
    if (this.textures.exists('title/clouds')) {
      const ck = this.textures.get('title/clouds').getSourceImage();
      this.clouds = this.add.tileSprite(0, Y(330) - H / 2, W * 1.1 / S, ck.height, 'title/clouds').setScale(S).setAlpha(0.42);
      world.add(this.clouds); L.push({ o: this.clouds, f: 0.3, x0: 0 });
    }
    layer('title/far', 0.4); layer('title/mid', 0.7);
    if (this.textures.exists('title/fog')) {
      const fk = this.textures.get('title/fog').getSourceImage();
      this.fog = this.add.tileSprite(0, Y(700) - H / 2, W * 1.1 / S, fk.height, 'title/fog').setScale(S).setAlpha(0.75);
      world.add(this.fog); L.push({ o: this.fog, f: 0.8, x0: 0 });
    }
    layer('title/front', 1);
    // 주인공 6인: 왼쪽 절벽 위
    let h = null;
    if (this.textures.exists('title/heroes')) {
      h = this.add.image(255 - W / 2, 606 - H / 2, 'title/heroes').setOrigin(0.5, 1);
      h.setScale(390 / h.height); world.add(h); L.push({ o: h, f: 1.1, x0: h.x });
    }
    // 반딧불
    for (let i = 0; i < 26; i++) {
      const fx = Phaser.Math.Between(-W / 2, W / 2), fy = Phaser.Math.Between(40, H / 2 - 10);
      const d = this.add.circle(fx, fy, Phaser.Math.FloatBetween(1.6, 3.2), Phaser.Math.RND.pick([0xffe08a, 0xffc8f0, 0xbfe8ff]), 1).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
      world.add(d);
      this.tweens.add({ targets: d, alpha: { from: 0, to: 0.9 }, x: fx + Phaser.Math.Between(-60, 60), y: fy - Phaser.Math.Between(30, 110), duration: Phaser.Math.Between(2600, 5200), yoyo: true, repeat: -1, delay: Phaser.Math.Between(0, 4000), ease: 'Sine.inOut' });
    }
    this.layers = L;
    // 처음 켤 때: 어둠이 걷히며 천천히 다가온다
    const fade = this.add.rectangle(0, 0, W, H, 0x05030a, 1).setOrigin(0).setDepth(50);
    if (!fx) {
      world.setScale(1.07);
      this.tweens.add({ targets: world, scale: 1, duration: 2200, ease: 'Sine.out' });
      this.tweens.add({ targets: fade, alpha: 0, duration: 1100, ease: 'Sine.out', onComplete: () => fade.destroy() });
    }
    // 로고: 흑월 위
    const GT = gameTitle(I18N.titleLang());
    let lg = null, ls = 1;
    if (this.textures.exists(GT.logo)) {
      lg = this.add.image(W / 2 + 50, 240, GT.logo).setDepth(10).setAlpha(0);
      ls = Math.min(500 / lg.width, 250 / lg.height); lg.setScale(ls * 0.92);
      if (!fx) {
        this.tweens.add({ targets: lg, alpha: 1, scale: ls, duration: 900, delay: 700, ease: 'Back.out' });
        this.tweens.add({ targets: lg, scale: ls * 1.02, duration: 2600, yoyo: true, repeat: -1, delay: 1700, ease: 'Sine.inOut' });
      }
      try { if (lg.preFX) lg.preFX.addShine(0.45, 0.22, 3.2); } catch (e) { /* 캔버스 렌더러 */ }
    } else {
      UI.text(this, W / 2, 230, GT.main, 110, '#ffe7a8', { serif: true, stroke: '#3a1606', st: 14 }).setOrigin(0.5).setDepth(10);
      UI.text(this, W / 2, 318, '— ' + GT.sub + ' —', 30, '#f0d9b0', { serif: true, stroke: '#2a1206', st: 6 }).setOrigin(0.5).setDepth(10);
    }
    // 버튼: 오른쪽 명판 위
    const mx = 1082, menu = this.add.container(0, 0).setDepth(20).setAlpha(0);
    const pl = UI.img(this, mx, 712, 'title/plaque');
    if (pl) { pl.setOrigin(0.5, 1).setScale(388 / pl.height); menu.add(pl); }
    const has = Save.has() && Save.load();
    let y = pl ? 452 : 420;
    if (has) {
      const s = Save.data;
      menu.add(UI.button(this, mx, y, '이어하기', () => this.cont(), { w: 268, h: 62, size: 28 }));
      menu.add(UI.text(this, mx, y + 50, tf('{0} Lv.{1} · {2}장 {3}', DB.heroes[s.hero].name, s.lv, s.ch, CHAPTERS[s.ch - 1].name) + (s.savedAt ? `\n${UI.savedAgo(s)}` : ''), 15, '#f0e4cc', { align: 'center', st: 4, ls: 2 }).setOrigin(0.5));
      y += 112;
    } else y += 20;
    menu.add(UI.button(this, mx, y, has ? '저장 슬롯' : '새로 시작', () => (has ? this.slots() : this.newGame(false)), { w: 268, h: 56, size: 25, col: has ? 0x4a2a14 : 0x7a3a10 }));   // ✏️ 2026-12-03 저장 슬롯
    y += 66;
    menu.add(UI.button(this, mx - 68, y, '조작법', () => this.help(), { w: 128, h: 46, size: 19, col: 0x3a2a1a }));
    menu.add(UI.button(this, mx + 68, y, '설정', () => openSettings(this), { w: 128, h: 46, size: 19, col: 0x2a3a5a }));
    if (fx) TitleFx.enhance(this, { world, L, S, glow, moons, heroes: h, logo: lg, logoScale: ls, menu, fade });
    else this.tweens.add({ targets: menu, alpha: 1, duration: 600, delay: 1200 });
    SFX.music('bgm_title');
    this.input.keyboard.once('keydown-ENTER', () => (has ? this.cont() : this.newGame(false)));
  }
  cont() { SFX.resume(); this.scene.start('map'); }
  // 🆕 2026-12-03 저장 슬롯 3개: 이어하기 · 지우기 · 빈 슬롯에서 새로 시작
  slots() {
    SFX.resume();
    const c = this.add.container(0, 0).setDepth(100);
    let changed = false;
    const close = () => { c.destroy(); if (changed) this.scene.restart(); };
    const draw = () => {
      c.removeAll(true);
      c.add(UI.blocker(this, 0.85));
      c.add(UI.text(this, W / 2, 70, '저장 슬롯', 44, '#ffe7a8', { serif: true, st: 8 }).setOrigin(0.5));
      c.add(UI.text(this, W / 2, 116, '슬롯마다 다른 직업으로 따로 모험할 수 있어요', 18, '#d8c8b0').setOrigin(0.5));
      SAVE_SLOTS.forEach((_, i) => {
        const d = Save.peek(i), x = W / 2 + (i - 1) * 392, top = 150, cur = i === Save.slot && !!d;
        c.add(UI.panel(this, x - 180, top, 360, 440, { line: cur ? 0xe0b45a : 0x5a4a38, alpha: 0.95 }));
        c.add(UI.text(this, x, top + 30, tf('슬롯 {0}', i + 1) + (cur ? '  ·  ' + tr('지금') : ''), 22, cur ? '#ffe27a' : '#c8b8a0', { bold: true }).setOrigin(0.5));
        if (!d) {
          c.add(UI.text(this, x, top + 190, '빈 슬롯', 30, '#6a5a48', { bold: true }).setOrigin(0.5));
          c.add(UI.button(this, x, top + 380, '새로 시작', () => { Save.use(i); c.destroy(); this.pickHero(); }, { w: 240, h: 58, size: 24, col: 0x7a3a10 }));
          return;
        }
        const p = UI.img(this, x, top + 200, 'portrait/' + d.hero);
        if (p) { p.setOrigin(0.5, 1).setScale(Math.min(140 / p.height, 160 / p.width)); c.add(p); }
        const C = CHAPTERS[Math.max(0, Math.min(CHAPTERS.length, d.ch) - 1)];
        c.add(UI.fit(UI.text(this, x, top + 226, `${DB.heroes[d.hero].name}  Lv.${d.lv}`, 24, '#ffe7a8', { bold: true }).setOrigin(0.5), 330));
        c.add(UI.fit(UI.text(this, x, top + 258, tf('{0}장 {1}', d.ch, C ? C.name : ''), 18, '#e8dcc8').setOrigin(0.5), 330));
        c.add(UI.text(this, x, top + 286, d.tower && d.tower.best ? tf('심연의 탑 최고 {0}층', d.tower.best) : '', 16, '#c8b8ff').setOrigin(0.5));
        c.add(UI.text(this, x, top + 310, UI.savedAgo(d), 15, '#a89a88').setOrigin(0.5));
        c.add(UI.button(this, x, top + 352, '이어하기', () => { Save.use(i); Save.load(); c.destroy(); this.cont(); }, { w: 240, h: 54, size: 24 }));
        c.add(UI.button(this, x, top + 408, '지우기', () => confirmWipe(i, d), { w: 160, h: 40, size: 18, col: 0x5a1a10 }));
      });
      c.add(UI.button(this, W / 2, 650, '뒤로', close, { w: 200, h: 52, size: 22, col: 0x3a2a1a }));
    };
    const confirmWipe = (i, d) => {
      const q = this.add.container(0, 0).setDepth(110);
      q.add(UI.blocker(this, 0.7));
      q.add(UI.panel(this, W / 2 - 330, 214, 660, 276));
      q.add(UI.text(this, W / 2, 290, tf('슬롯 {0} ({1} Lv.{2})을 지울까요?', i + 1, DB.heroes[d.hero].name, d.lv) + '\n' + tr('지우면 되돌릴 수 없어요 · 명예의 전당 기록은 남아요'), 24, '#fff', { align: 'center', ls: 8 }).setOrigin(0.5));
      q.add(UI.button(this, W / 2 - 130, 410, '지우기', () => { Save.wipe(i); changed = true; q.destroy(); draw(); }, { w: 220, col: 0x8a2a10 }));
      q.add(UI.button(this, W / 2 + 130, 410, '취소', () => q.destroy(), { w: 220, col: 0x3a2a1a }));
    };
    draw();
  }
  newGame(confirm) {
    SFX.resume();
    if (confirm) {
      const c = this.add.container(0, 0).setDepth(100);
      c.add(UI.blocker(this, 0.7));
      c.add(UI.panel(this, W / 2 - 330, 214, 660, 276));   // ✏️ 2026-11-26 그림 창 테두리만큼 넓힘
      c.add(UI.text(this, W / 2, 290, '저장된 모험이 지워져요.\n새로 시작할까요?', 30, '#fff', { align: 'center' }).setOrigin(0.5));
      c.add(UI.button(this, W / 2 - 130, 410, '새로 시작', () => { c.destroy(); this.pickHero(); }, { w: 220, col: 0x8a2a10 }));
      c.add(UI.button(this, W / 2 + 130, 410, '취소', () => c.destroy(), { w: 220, col: 0x3a2a1a }));
      return;
    }
    this.pickHero();
  }
  pickHero() {
    const c = this.add.container(0, 0).setDepth(100);
    c.add(UI.blocker(this, 0.82));
    c.add(UI.text(this, W / 2, 60, '직업 선택', 44, '#ffe7a8', { serif: true, st: 8 }).setOrigin(0.5));
    // ✏️ 2026-11-28 직업은 끝까지 고정 → 고르기 전에 「체험」으로 써 볼 수 있다
    c.add(UI.fit(UI.text(this, W / 2, 104, '고른 직업으로 끝까지 가요 · 「체험」으로 먼저 써 볼 수 있어요', 18, '#d8c8b0').setOrigin(0.5), 1100));
    const keys = ['warrior', 'mage', 'paladin', 'rogue', 'ranger', 'hexblade'];
    const star = { warrior: 1, mage: 3, paladin: 2, rogue: 2, ranger: 2, hexblade: 3 };
    keys.forEach((k, i) => {
      const x = 130 + i * 204, y = 340;
      const ok = HERO_PLAYABLE[k] && heroOpen(k, null);
      const hidden = !heroOpen(k, null);
      c.add(UI.panel(this, x - 92, y - 220, 184, 420, { line: ok ? 0xe0b45a : 0x5a4a38, alpha: 0.95 }));
      const p = UI.img(this, x, y + 40, 'portrait/' + k);
      if (p && !hidden) { p.setOrigin(0.5, 1).setScale(Math.min(220 / p.height, 176 / p.width)); c.add(p); }
      else if (p) { p.setOrigin(0.5, 1).setScale(Math.min(220 / p.height, 176 / p.width)).setTint(0x101010).setAlpha(0.8); c.add(p); }
      else c.add(UI.text(this, x, y - 60, hidden ? '?' : '…', 90, '#6a5a48', { bold: true }).setOrigin(0.5));
      c.add(UI.fit(UI.text(this, x, y + 64, hidden ? '숨은 직업' : DB.heroes[k].name, 26, ok ? '#ffe7a8' : '#9a8a78', { bold: true }).setOrigin(0.5), 148));   // ✏️ 2026-11-28 다국어
      c.add(UI.fitBox(UI.text(this, x, y + 98, hidden ? HERO_HINT[k] : heroClass(k), 16, '#d8c8b0', { align: 'center', wrap: 170 }).setOrigin(0.5), 34, 0.4));   // ✏️ 2026-11-28 두 줄이면 줄여서 별과 안 겹치게
      c.add(UI.text(this, x, y + 132, '★'.repeat(star[k]) + '☆'.repeat(3 - star[k]), 20, '#ffd34d').setOrigin(0.5));
      if (ok) c.add(UI.button(this, x, y + 172, '선택', () => this.begin(k), { w: 150, h: 52, size: 24 }));
      if (ok) {   // ✏️ 2026-11-28 조작법 · 체험 (반반)
        c.add(UI.button(this, x - 40, y + 236, '조작법', () => MoveList.open(this, k, { depth: 300 }), { w: 84, h: 42, size: 16, col: 0x2a3a5a }));   // 🆕 직업별 기술표
        c.add(UI.button(this, x + 44, y + 236, '체험', () => Trial.start(this, k), { w: 84, h: 42, size: 15, col: 0x2a5a3a }));
      }
      else c.add(UI.text(this, x, y + 172, '잠김', 18, '#9a8a78').setOrigin(0.5));
    });
    c.add(UI.button(this, W / 2, 650, '뒤로', () => { c.destroy(); if (!Save.trial && !Save.has() && Save.any()) { Save.fixSlot(); this.scene.restart(); } }, { w: 200, h: 52, size: 22, col: 0x3a2a1a }));
  }
  begin(hero) {
    Trial.stop();
    Save.fresh(hero);
    SFX.music(null, { fade: 0.6 });
    runTalk(this, 'opening', () => this.scene.start('game', { stage: 'c1_s1', ch: 1, node: 's1' }));
  }
  help() {
    // 실제 전투 화면의 버튼 자리를 그대로 그려서 보여 준다
    const c = this.add.container(0, 0).setDepth(100);
    c.add(UI.blocker(this, 0.96));
    c.add(UI.text(this, W / 2, 40, '조작법', 38, '#ffe7a8', { serif: true }).setOrigin(0.5));
    const g = this.add.graphics(); c.add(g);
    g.lineStyle(2, 0x8a7a68, 0.8).strokeRoundedRect(60, 80, W - 120, 560, 16);
    const sx = x => 60 + x * (W - 120) / W, sy = y => 80 + y * 560 / H;
    const circ = (x, y, r, col, label, sub, left) => {
      g.fillStyle(col, 0.85).fillCircle(sx(x), sy(y), r).lineStyle(3, 0xffe7a8).strokeCircle(sx(x), sy(y), r);
      c.add(UI.text(this, sx(x), sy(y), label, Math.min(22, r * 0.55), '#fff', { bold: true, align: 'center' }).setOrigin(0.5));
      if (sub && left) c.add(UI.text(this, sx(x) - r - 8, sy(y), sub, 14, '#e8dcc8', { align: 'right' }).setOrigin(1, 0.5));
      else if (sub) c.add(UI.text(this, sx(x), sy(y) + r + 4, sub, 14, '#e8dcc8', { align: 'center', wrap: 200 }).setOrigin(0.5, 0));
    };
    // 왼쪽: 이동 패드
    g.fillStyle(0x3a2a1a, 0.6).fillCircle(sx(170), sy(560), 70).lineStyle(3, 0xffe7a8, 0.8).strokeCircle(sx(170), sy(560), 70);
    g.fillStyle(0xffe7a8, 0.8).fillCircle(sx(170), sy(560), 26);
    c.add(UI.text(this, sx(170), sy(560) - 100, '이동 패드', 22, '#ffe7a8', { bold: true }).setOrigin(0.5));
    c.add(UI.text(this, sx(170) + 90, sy(560) - 40, '화면 왼쪽 어디든 누른 채 끌기\n위아래로 끌면 깊이 이동\n한쪽으로 오래 밀면 달리기', 17, '#e8dcc8', { ls: 6 }));
    // 오른쪽 버튼들 (전투 화면과 같은 자리)
    circ(1110, 590, 50, 0x8a2a10, '공격', '연달아 누르면 4연타');
    circ(960, 640, 32, 0x2a5a8a, '점프', '점프 중 공격 = 점프 공격', true);
    circ(960, 500, 32, 0x5a5a6a, '가드', '누르고 있기 · 맞기 직전 = 패리', true);
    circ(1190, 440, 30, 0x2a6a4a, '구르기', '구르는 동안 무적');
    circ(1065, 395, 28, 0xa07010, '각성', '게이지 가득일 때');
    circ(850, 420, 26, 0x4a3a7a, '스킬1', '스킬 (캠프 천막에서 장착)', true);
    circ(1190, 300, 26, 0x4a3a7a, '스킬2', null);
    circ(1228, 150, 18, 0x3a2a1a, 'II', '일시 정지');
    // 위쪽 칸들
    g.fillStyle(0x3a2a1a, 0.8).fillRoundedRect(sx(490), sy(20), sx(800) - sx(490), 50, 8);
    c.add(UI.text(this, (sx(490) + sx(800)) / 2, sy(20) + 25, '아이템 벨트 (눌러서 사용)', 18, '#ffe7a8', { bold: true }).setOrigin(0.5));
    g.fillStyle(0x1a2a3a, 0.8).fillRoundedRect(sx(16), sy(132), sx(316) - sx(16), 44, 8);
    c.add(UI.text(this, (sx(16) + sx(316)) / 2, sy(132) + 22, '동료 칸: 눌러서 명령 바꾸기', 16, '#9ae0ff', { bold: true }).setOrigin(0.5));
    // 커맨드
    c.add(UI.text(this, W / 2, 668, '패드를 앞으로 밀며 공격 = 돌진  ·  패드 위 + 공격 = 올려치기  ·  패드 아래 + 공격 = 내려찍기', 19, '#ffd34d', { bold: true }).setOrigin(0.5));
    c.add(UI.button(this, W - 130, 40, '닫기', () => c.destroy(), { w: 160, h: 50, size: 22 }));
  }
  update(t, dt) {
    this.t += dt;
    if (this.rig) this.rig.apply(CLIPS.idle.at(this.t));
    // 🆕 2026-11-26 겹 흔들림 (앞일수록 크게) · 구름·안개 흐름
    // ✏️ 2026-12-01 + 마우스·기울기 시차 (TitleFx.par, 앞 겹일수록 크게)
    if (this.layers) {
      if (typeof TitleFx !== 'undefined') TitleFx.update(this, dt);
      const P = typeof TitleFx !== 'undefined' && TitleFx.sc === this ? TitleFx.par : null;
      const sw = Math.sin(this.t / 4200) * 12 + (P ? -P.x * 26 : 0), sv = Math.sin(this.t / 5600) * 3 + (P ? -P.y * 10 : 0);
      for (const l of this.layers) { l.o.x = l.x0 + sw * l.f; l.o.y = (l.y0 ?? (l.y0 = l.o.y)) + sv * l.f; }
    }
    if (this.clouds) this.clouds.tilePositionX += dt * 0.012;
    if (this.fog) this.fog.tilePositionX -= dt * 0.02;
  }
}

// ---------------------------------------------------------------------------
// 챕터 지도
// ---------------------------------------------------------------------------
class MapScene extends Phaser.Scene {
  constructor() { super('map'); }
  init(d) { this.after = d && d.after; this.view = (d && d.ch) || null; this.sel = null; this.demoEnd = !!(d && d.demoEnd); }   // ✏️ 2026-12-04 demoEnd: 체험판 끝 안내
  preload() { const s = Save.data || Save.load(); Assets.preloadFor(this, Assets.forMap(s, this.view || (s ? s.ch : 1))); }
  create() {
    const s = Save.data || Save.load();
    if (!s) { this.scene.start('title'); return; }
    this.cameras.main.setBackgroundColor('#1a120a');
    const ch = this.view || s.ch;
    this.ch = ch;
    if (this.demoEnd && typeof Demo !== 'undefined') this.time.delayedCall(400, () => Demo.end(this));   // 🆕 2026-12-04 공개 체험판: 1장 끝
    const C = CHAPTERS[ch - 1];
    const m = UI.img(this, W / 2, H / 2, C.map) || UI.img(this, W / 2, H / 2, 'map/c1');
    const k = 0.84;
    if (m) m.setScale(k);
    if (m && C.mapTint) m.setTint(C.mapTint);   // 🆕 2부: 1부 지도에 색을 입힌 대역
    if (C.part === 2) UI.text(this, W / 2, 86, '2부 · 부서진 하늘', 18, '#c8d8ff', { st: 4 }).setOrigin(0.5);
    this.mx = W / 2 - 1280 * k / 2; this.my = H / 2 - 853 * k / 2; this.mk = k;
    // 장 제목 리본
    const rib = this.add.graphics();
    rib.fillStyle(0x3a1408, 0.95).fillRoundedRect(W / 2 - 260, 8, 520, 64, 12).lineStyle(3, 0xe0b45a).strokeRoundedRect(W / 2 - 260, 8, 520, 64, 12);
    UI.text(this, W / 2, 40, tf('{0}장  {1}', ch, C.name), 32, '#ffe7a8', { serif: true, st: 6 }).setOrigin(0.5);
    if (ch > 1) UI.button(this, W / 2 - 300, 40, '◀', () => this.scene.restart({ ch: ch - 1 }), { w: 56, h: 52, size: 24, col: 0x3a2a1a });
    if (ch < s.ch) UI.button(this, W / 2 + 300, 40, '▶', () => this.scene.restart({ ch: ch + 1 }), { w: 56, h: 52, size: 24, col: 0x3a2a1a });
    this.drawHud();
    this.drawNodes();
    SFX.music('bgm_map');
    SFX.ambience('off');
    this.input.keyboard.on('keydown-ESC', () => this.scene.start('camp'));
    if (this.after) this.time.delayedCall(50, () => this.afterStage(this.after));
    else if (ch === s.ch) this.time.delayedCall(50, () => this.chapterIntro());
  }
  drawHud() {
    const s = Save.data;
    if (this.hud) this.hud.destroy();
    const c = this.add.container(0, 0).setDepth(50);
    c.add(UI.panel(this, 12, 88, 300, 122, { alpha: 0.88 }));   // ✏️ 2026-11-26 체력 줄이 테두리에 걸려 늘림
    const p = UI.img(this, 62, 138, 'portrait/' + s.hero);
    if (p) { p.setScale(80 / p.height); c.add(p); }
    c.add(UI.text(this, 112, 102, `${DB.heroes[s.hero].name}  Lv.${s.lv}`, 22, '#ffe7a8', { bold: true }));
    const g = this.add.graphics();
    g.fillStyle(0x2a1a10).fillRect(112, 136, 180, 10).fillStyle(0x7ad0ff).fillRect(112, 136, 180 * Math.min(1, s.exp / expNeed(s.lv)), 10);
    c.add(g);
    c.add(UI.text(this, 112, 152, tf('금화 {0}   SP {1}', s.gold, s.sp), 18, '#ffd34d'));
    // 🆕 이어지는 체력
    const hpP = Math.round(Math.max(HP_CARRY_MIN, typeof s.hpPct === 'number' ? s.hpPct : 1) * 100);
    c.add(UI.text(this, 112, 176, tf('체력 {0}%', hpP) + (hpP < 100 ? '  · 보스를 깨면 회복' : ''), 15, hpP < 50 ? '#ff9a8a' : '#9ae07a'));
    c.add(UI.button(this, W - 110, 120, '캠프', () => this.scene.start('camp'), { w: 180, h: 56, size: 24 }));
    c.add(UI.button(this, W - 110, 186, '가방', () => openMenu(this, 'bag'), { w: 180, h: 52, size: 22, col: 0x4a2a14 }));
    const moons = Object.keys(s.moons).length;
    c.add(UI.text(this, W - 110, 232, (this.ch || s.ch) >= 7 ? tf('흑월 씨앗 {0}/6', Object.keys(s.seeds || {}).length) : tf('월석 {0}/6', moons), 20, '#d8c8ff').setOrigin(0.5, 0));
    if (towerOpen(s)) c.add(UI.button(this, W - 110, 300, '탑 · 도전', () => this.scene.start('towergate'), { w: 180, h: 56, size: 22, col: 0x4a2a7a }));
    else c.add(UI.text(this, W - 110, 286, typeof Demo !== 'undefined' && Demo.on ? '심연의 탑\n정식판에서 열려요' : '심연의 탑\n1장을 깨면 열려요', 15, '#8a7a98', { align: 'center' }).setOrigin(0.5, 0));
    c.add(UI.button(this, W - 110, 370, '💾 저장하기', () => UI.saveNow(this), { w: 180, h: 46, size: 20, col: 0x2a6a3a }));   // 🆕 2026-11-26
    this.hud = c;
  }
  pos(id) { const [x, y] = (MAP_NODES[this.ch] || MAP_POS)[id]; return [this.mx + x * this.mk, this.my + y * this.mk]; }
  drawNodes() {
    const s = Save.data, ch = this.ch;
    const nodes = chapterNodes(ch);
    const replay = ch < s.ch;
    const open = replay ? Object.keys(nodes) : openNodes(s, ch);
    const chosen = s.route['c' + ch], both = bothRoutes(ch);
    if (this.nodeLayer) this.nodeLayer.destroy();
    const L = this.add.container(0, 0).setDepth(20);
    // 캠프(출발점)
    const [cx, cy] = this.pos('camp');
    const campImg = UI.img(this, cx, cy, 'uiset/node_camp');
    if (campImg) { campImg.setScale(60 / campImg.height); L.add(campImg); }
    else { L.add(this.add.circle(cx, cy, 26, 0x3a2a1a).setStrokeStyle(3, 0xe0b45a)); const tent = UI.img(this, cx, cy, 'icon/tent'); if (tent) { tent.setScale(44 / tent.height); L.add(tent); } }
    for (const [id, n] of Object.entries(nodes)) {
      const [x, y] = this.pos(id);
      const done = nodeCleared(s, ch, id);
      const isOpen = open.includes(id) && !(!replay && done);
      const closed = !replay && n.route && chosen && n.route !== chosen && !both;
      const big = n.type === 'boss';
      const r = big ? 34 : 24;
      const col = done ? 0xe0b45a : isOpen ? 0xfff2c0 : 0x6a5a48;
      const keyA = keyRoute(ch) === 'A';
      const nodeImg = 'uiset/' + (closed ? 'node_locked' : { stage: 'node_battle', midboss: keyA ? 'node_moonstone' : 'node_elite', event: 'node_event', treasure: keyRoute(ch) === 'B' ? 'node_moonstone' : 'node_treasure', boss: 'node_boss', side: 'node_event', trial: 'node_moonstone', final: 'node_boss' }[n.type]);   // ✏️ 2026-11-25 달의 시련·달 너머
      let circ;
      if (this.textures.exists(nodeImg)) {
        circ = this.add.image(x, y, nodeImg); circ.setScale(r * 2.3 / circ.height);
        if (!isOpen && !done && !replay) circ.setTint(0x8a8070);
        L.add(circ);
        if (done) { const d = UI.img(this, x + r * 0.7, y + r * 0.6, 'uiset/node_done'); if (d) { d.setScale(r * 1.1 / d.height); L.add(d); } }
      } else {
        circ = this.add.circle(x, y, r, done ? 0x7a5a20 : isOpen ? 0xb04010 : 0x2a2018, closed ? 0.4 : 1).setStrokeStyle(4, col, closed ? 0.4 : 1);
        L.add(circ);
        L.add(UI.text(this, x, y, done ? '✓' : String(Object.keys(nodes).indexOf(id) + 1), 22, '#fff', { bold: true }).setOrigin(0.5));
      }
      const g = n.stage && s.grades[n.stage];
      if (g) L.add(UI.text(this, x + r - 4, y - r - 6, g, 22, { S: '#ffd34d', A: '#9ae07a', B: '#8ac8ff', C: '#d8c8b0' }[g], { bold: true, st: 5 }).setOrigin(0.5));
      if (isOpen) {
        this.tweens.add({ targets: circ, scale: circ.scale * 1.15, yoyo: true, repeat: -1, duration: 600 });
        circ.setInteractive({ useHandCursor: true }).on('pointerup', () => this.select(id));
      } else if (done || replay) circ.setInteractive({ useHandCursor: true }).on('pointerup', () => this.select(id));
    }
    // 갈림길 이름
    const [ax, ay] = this.pos('a2'), [bx, by] = this.pos('b2');
    const C = CHAPTERS[ch - 1];
    L.add(UI.text(this, ax, ay - 52, 'A · ' + C.routeA, 20, chosen === 'B' && !replay && !both ? '#8a7a68' : '#fff2c0', { bold: true, st: 5 }).setOrigin(0.5));
    L.add(UI.text(this, bx, by - 46, 'B · ' + C.routeB, 20, chosen === 'A' && !replay && !both ? '#8a7a68' : '#fff2c0', { bold: true, st: 5 }).setOrigin(0.5));
    // 🆕 길마다 얻는 것
    const RT = typeof ROUTES !== 'undefined' && ROUTES[ch];
    if (RT) {
      L.add(UI.text(this, ax, ay - 30, RT.A.tag, 15, chosen === 'B' && !replay && !both ? '#6a5a48' : '#ffd38a', { st: 4 }).setOrigin(0.5));
      L.add(UI.text(this, bx, by - 24, RT.B.tag, 15, chosen === 'A' && !replay && !both ? '#6a5a48' : '#c8b8ff', { st: 4 }).setOrigin(0.5));
    }
    // 🆕 2026-11-28 두 길 모두인 장: 보스 아래에 안내
    if (both && !replay && !nodeCleared(s, ch, 'boss') && !(nodeCleared(s, ch, 'a4') && nodeCleared(s, ch, 'b4'))) { const [bx2, by2] = this.pos('boss'); const t = UI.text(this, bx2 + 40, by2 + 30, '두 길을 모두 깨면 열려요', 16, '#ffd38a', { st: 4 }).setOrigin(0, 0); UI.fit(t, 165, 0.6); L.add(t); }
    // 🆕 숨은 보물을 찾은 스테이지에 별
    for (const [id, n] of Object.entries(nodes)) if (n.stage && s.secrets && s.secrets[n.stage]) { const [x, y] = this.pos(id); L.add(UI.text(this, x - 22, y - 30, '★', 18, '#ffe27a', { st: 4 }).setOrigin(0.5)); }
    if (typeof HiddenRoute !== 'undefined') HiddenRoute.mapMark(this, L, nodes, ch);   // 🆕 2026-11-24 숨은 길 ◇·◆
    if (typeof MoonW !== 'undefined') MoonW.mapMark(this, L, nodes, ch);   // 🆕 2026-11-25 달의 시련·달 너머
    this.nodeLayer = L;
    // 처음 열린 노드를 고른다
    const first = open.find(id => !nodeCleared(s, ch, id));
    if (first && !this.sel) this.select(first, true);
  }
  select(id, quiet) {
    const s = Save.data, ch = this.ch, n = chapterNodes(ch)[id];
    this.sel = id;
    if (this.info) this.info.destroy();
    const c = this.add.container(0, 0).setDepth(60);
    // ✏️ 2026-12-02 출발 창을 세로 카드로 (전엔 아래 가운데 820×166 — 지도 아래쪽 노드를 가렸다). 높이는 글 양에 맞춘다
    //   오른쪽 아래가 기본, 그 장의 노드를 가리면 왼쪽 아래 (2장 보스·12장 달 너머 등). 글이 길면(다국어) 글자를 줄이기 전에 카드를 넓힌다
    const st = n.stage && STAGES[n.stage];
    const keyKo = CHAPTERS[ch - 1].part === 2 ? '흑월 씨앗' : '월석', keyA = keyRoute(ch) === 'A';
    const typeKo = { trial: '달의 시련', final: '숨은 최종 보스', stage: '전투', midboss: keyA ? tf('중간 보스 · {0}', keyKo) : '중간 보스', event: '이벤트', treasure: keyA ? '보물 · 장비 상자' : keyRoute(ch) === 'none' ? '보물 · 길드 금고' : tf('보물 · {0}', keyKo), boss: '챕터 보스', side: '곁가지 의뢰 (선택)' }[n.type];
    const title = st ? st.name : n.type === 'event' ? tf('{0} 이벤트', CHAPTERS[ch - 1].routeB) : '';
    let desc = '';
    if (st) {
      const kinds = [...new Set(st.waves.flat().join(',').split(',').map(x => x.split('*')[0]))];
      desc = tf('등장: {0}', kinds.map(k => tr(MONDEF[k]?.ko || k)).join(', '));
      desc += tf('\n권장 Lv.{0}', CHAPTERS[ch - 1].lv + (id.startsWith('s') ? 0 : id === 'boss' ? 4 : id === 'moon' ? 6 : id === 'beyond' ? 10 : 2));   // ✏️ 2026-11-25 달의 시련·달 너머
      if (s.grades[n.stage]) desc += tf('   최고 등급 {0}', s.grades[n.stage]);
    } else desc = '이야기와 선택이 기다린다.';
    // 🆕 갈림길은 얻는 것과 감수할 것을 먼저 보여 준다
    const RT = n.route && typeof ROUTES !== 'undefined' && ROUTES[ch] && ROUTES[ch][n.route];
    const both = bothRoutes(ch), effRule = n.route ? routeRuleFor(s, ch, n.route) : null;   // ✏️ 2026-11-28 두 길 모두인 장의 두 번째 길은 수월한 규칙
    const pick = !!RT && (id === 'a1' || id === 'b1') && ch === s.ch && (!s.route['c' + ch] || both && !nodeCleared(s, ch, id));
    if (pick) desc = tf('얻는 것 · {0}\n감수할 것 · {1}', RT.gain, effRule === RT.rule ? RT.risk : effRule.ko);
    else if (RT && st) desc += tf('\n길의 규칙 · {0}', effRule.ko);
    if (st && !STAGES[n.stage].boss && !pick && !(n.route && !s.route['c' + ch] && ch === s.ch)) desc += (s.secrets && s.secrets[n.stage]) ? '   ★ 숨은 보물 찾음' : '   숨은 보물 ?';
    if (st && typeof HiddenRoute !== 'undefined') desc += HiddenRoute.mapDesc(ch, n.stage);   // 🆕 숨은 길
    if (typeof MoonW !== 'undefined') desc += MoonW.mapDesc(ch, id);   // 🆕 2026-11-25 달의 시련·달 너머
    if (n.route && !s.route['c' + ch] && ch === s.ch) desc += tr(both ? '\n※ 이 장은 두 길을 모두 지나야 보스에게 갈 수 있어요. 먼저 갈 길만 골라요' : '\n※ 고르면 이번 회차엔 다른 길이 막혀요');   // ✏️ 2026-12-02 tr — 번역표 키가 \n 으로 시작해 줄 단위 번역에서 빠졌다
    const lockBoth = both && id === 'boss' && ch === s.ch && !openNodes(s, ch).includes('boss') && !nodeCleared(s, ch, 'boss');   // 🆕 2026-11-28 출발 버튼 자리에 안내
    const replay = ch < s.ch;
    const again = n.type === 'trial' || n.type === 'final';   // 🆕 달의 시련·달 너머는 다른 주인공으로 다시 할 수 있다
    const can = replay ? true : openNodes(s, ch).includes(id) && (!nodeCleared(s, ch, id) || again);
    const btn = can || (replay && n.type !== 'event');
    const foot = btn || lockBoth ? 16 + 54 + 26 : 26;
    // 카드가 올라갈 수 있는 한계: 오른쪽 버튼들(저장하기) 아래 404, 그 장의 노드가 카드 폭 안에 있으면 그 노드 바로 아래까지
    //   노드(반지름 30) + 노드 사이 길(다음 노드까지 직선으로 8px마다, 폭 18)
    const NN = chapterNodes(ch), has = k => !!(MAP_NODES[ch] || MAP_POS)[k], pts = [];
    for (const k of Object.keys(NN).filter(has)) {
      const [x1, y1] = this.pos(k); pts.push([x1, y1, 30]);
      for (const nx of (NN[k].next || []).filter(has)) {
        const [x2, y2] = this.pos(nx), m = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 8);
        for (let i = 1; i < m; i++) pts.push([x1 + (x2 - x1) * i / m, y1 + (y2 - y1) * i / m, 18]);
      }
    }
    const cardX = (side, pw) => side === 'r' ? W - pw - 6 : 6;
    const room = (side, pw) => { const x0 = cardX(side, pw); return H - 6 - pts.reduce((t, [x, y, r]) => x > x0 - r && x < x0 + pw + r ? Math.max(t, y + r + 2) : t, 404); };
    const side = room('r', 300) >= 290 || room('r', 300) >= room('l', 300) ? 'r' : 'l';   // 장마다 한쪽으로 고정 (2장·12장은 왼쪽)
    const build = pw => {
      const PX = cardX(side, pw), IX = PX + 30, IW = pw - 60;
      const ty = UI.text(this, IX, 0, typeKo, 15, '#d8b070', { bold: true }); UI.fit(ty, IW);
      const tt = UI.text(this, IX, 0, title || ' ', 21, '#ffe7a8', { bold: true, wrap: IW }); UI.fitBox(tt, 66, 0.7);
      const dt = UI.text(this, IX, 0, desc.replace(/ {3}/g, '\n'), 16, '#e8dcc8', { wrap: IW, ls: 3 });
      const head = 28 + ty.displayHeight + 2 + tt.displayHeight + 8;
      return { pw, PX, IW, ty, tt, dt, head, maxH: room(side, pw), need: head + dt.height + foot, kill() { ty.destroy(); tt.destroy(); dt.destroy(); } };
    };
    // 넘치면 넓혀 본다: 다 들어가는 가장 좁은 폭, 없으면 가장 덜 넘치는 폭
    let L = build(300);
    for (const pw of [360, 420]) {
      if (L.need <= L.maxH) break;
      const L2 = build(pw);
      if (L2.maxH / L2.need > L.maxH / L.need) { L.kill(); L = L2; } else L2.kill();
    }
    const { ty, tt, dt, PX, IW } = L, PW = L.pw, maxH = L.maxH;
    UI.fitBox(dt, maxH - L.head - foot, 0.7);
    const PH = Math.max(btn ? 220 : 140, L.head + dt.displayHeight + foot), PY = H - 6 - PH, BX = PX + PW / 2, BY = PY + PH - 26 - 27;
    c.add([UI.panel(this, PX, PY, PW, PH, { alpha: 0.94 }), ty, tt, dt]);
    ty.y = PY + 28; tt.y = ty.y + ty.displayHeight + 2; dt.y = tt.y + tt.displayHeight + 8;
    if (btn) c.add(UI.button(this, BX, BY, replay || nodeCleared(s, ch, id) ? '다시 하기' : '출발', () => this.startNode(id), { w: 200, h: 54, size: 24 }));
    else if (lockBoth) { const t = UI.text(this, BX, BY, '두 길을 모두 깨면 열려요', 17, '#ffd38a', { bold: true, st: 4, align: 'center', wrap: IW }).setOrigin(0.5); UI.fitBox(t, 54, 0.6); c.add(t); }
    this.info = c;
    if (!quiet) SFX.go();
  }
  startNode(id) {
    const s = Save.data, ch = this.ch, node = chapterNodes(ch)[id];
    if (node.route && ch === s.ch && !s.route['c' + ch]) { s.route['c' + ch] = node.route; Save.write(); }
    if (node.type === 'event') {
      // ✏️ 사건은 한 번만 (다시 하기에서 반복해 리세 신뢰가 쌓이던 버그)
      runTalk(this, `c${ch}_event`, () => { clearNode(s, ch, id); Save.write(); this.scene.restart({ ch }); }, { once: true });
      return;
    }
    // ✏️ 2026-12-04 출발 → 운명의 수레바퀴(동료 0~2명) → 대화 → 전투 (js/fate.js)
    FateSlot.go(this, { stage: node.stage, ch, node: id }, cfg => {
      const go = () => { SFX.music(null, { fade: 0.4 }); this.scene.start('game', cfg); };
      if (node.type === 'boss') runTalk(this, `c${ch}_preboss`, go, { once: true });
      else if (node.type === 'side') runTalk(this, `c${ch}_side`, go, { once: true });   // 🆕 곁가지 의뢰
      else if (node.type === 'final') runTalk(this, 'pre_moonx', go);   // 🆕 2026-11-25 달 너머
      else go();
    });
  }
  chapterIntro() {
    const s = Save.data, ch = this.ch;
    // 1장 소개는 첫 스테이지를 깬 뒤(프롤로그 전투 다음)에 나온다
    if (ch === 1 && !nodeCleared(s, 1, 's1')) return;
    runTalk(this, `c${ch}_intro`, null, { once: true });
  }
  afterStage(a) {
    const s = Save.data, ch = a.ch;
    if (!a.win) return;
    const node = chapterNodes(ch)[a.node];
    const chain = [];
    if (a.node === 'void') { s.flags.void_done = true; Save.write(); return this.ending('end_true'); }
    if (a.node === 'beyond' && typeof MoonW !== 'undefined') return MoonW.afterBeyond(this);   // 🆕 2026-11-25 숨은 최종 보스
    // ✏️ 핵심 아이템은 장마다 A(중간 보스) 또는 B(보물)에 있다
    if (node && node.type === 'treasure') chain.push(keyRoute(ch) === 'A' ? `c${ch}_cache` : `c${ch}_moon`);   // 'none'(2장)은 보물 장면(c2_moon = 길드 장부)
    if (node && node.type === 'midboss' && keyRoute(ch) === 'A') chain.push(`c${ch}_moon`);
    if (node && node.type === 'side') chain.push(`c${ch}_side_end`);
    if (a.node === 's2' && CLASS_ROOM[s.hero] === ch) chain.push('cls_' + s.hero);
    if (node && node.type === 'boss') {
      chain.push(`c${ch}_end`);
      if (ch === 5) chain.push('c5_choice');
      if (ch === 11) chain.push('c11_choice');
    }
    const finish = () => {
      if (node && node.type === 'boss' && ch === s.ch) {
        if (typeof Demo !== 'undefined' && Demo.stopAt(ch)) { Save.write(); return this.scene.restart({ ch, demoEnd: true }); }   // 🆕 2026-12-04 공개 체험판: 1장까지
        if (ch === 6) return this.finalEnding();
        if (ch === 12) return this.part2Ending();
        s.ch = Math.min(12, s.ch + 1); Save.write();
        UI.toast(this, tf('{0}장 「{1}」이 열렸어요', s.ch, CHAPTERS[s.ch - 1].name), '#ffe27a', 300);
        this.time.delayedCall(1200, () => this.scene.start('map'));
        return;
      }
      if (node && node.type === 'boss' && ch === 6) return this.finalEnding();
      if (node && node.type === 'boss' && ch === 12) return this.part2Ending();
      this.scene.restart({ ch });
    };
    const runNext = () => {
      const k = chain.shift();
      if (!k) return finish();
      runTalk(this, k, runNext, { once: true });
    };
    runNext();
  }
  finalEnding() {
    const s = Save.data, e = endingFor(s);
    if (e === 'end_true' && !s.flags.void_done) {
      runTalk(this, 'pre_void', () => FateSlot.go(this, { stage: 'x_void', ch: 6, node: 'void' }));   // ✏️ 2026-12-04 수레바퀴
      return;
    }
    // 🆕 2026-11-24 (검토 B1) 희생은 리세가 자기 뜻과 대가를 말하고 함께 고른다 → 받아들이면 희생, 함께 버티면 봉인
    if (e === 'end_sacrifice') {
      delete s.flags.sac_yes; delete s.flags.sac_hold;
      runTalk(this, 'pre_sacrifice', () => this.ending(s.flags.sac_hold ? 'end_seal' : 'end_sacrifice'));
      return;
    }
    delete s.flags.sac_hold;   // 신뢰가 낮아 바로 봉인 엔딩: '함께 버텼다' 대사가 남지 않게
    this.ending(e);
  }
  // 🆕 2부 엔딩
  part2Ending() {
    const s = Save.data, seeds = Object.keys(s.seeds || {}).length;
    // ✏️ 2026-11-24 (검토 B1) 2부 진 엔딩 신뢰는 2부에서 쌓은 만큼 (예전: 1·2부 합계 7) — liseP2는 ui.js
    const e = s.flags.p2_accepted ? 'p2_dark' : (seeds >= 6 && liseP2(s) >= 5) ? 'p2_true' : 'p2_dawn';
    this.ending(e);
  }
  ending(e) {
    const s = Save.data;
    s.endings[e] = true;
    // ✏️ 어둠 엔딩은 완결 분기: 2부를 열지 않고, 2부 대사가 기준으로 삼는 lastEnding도 바꾸지 않는다
    if (e === 'end_dark') { /* 2부는 열지 않는다 — 크레딧 앞 할멈의 되감기 장면(dark_rewind)과 크레딧 문구로 안내 */ }
    else if (!e.startsWith('p2_')) { s.lastEnding = e; if (s.ch < 7) { s.ch = 7; s.liseP2Base = s.lise; this.time.delayedCall(1200, () => { UI.toast(this, '2부 「부서진 하늘」이 열렸어요', '#c8d8ff', 260); SFX.jingle && SFX.jingle('jgl_part2'); }); } }   // ✏️ 2026-11-24 2부 신뢰 기준값
    const ne = Object.keys(s.endings).length;
    // 🆕 직업별 엔딩 기록: 처음 보는 (직업, 엔딩) 조합이면 보상
    const ck = `end_${s.hero}_${e}`;
    if (!globalUnlocks()[ck]) { addGlobalUnlock(ck); s.gold += 1000; s.mats.abyss = (s.mats.abyss || 0) + 2; this.time.delayedCall(400, () => UI.toast(this, tf('{0}의 엔딩 기록! 금화 +1000 · 심연 마석 +2', DB.heroes[s.hero].name), '#ffe27a', 300)); }
    if (ne >= 1) addGlobalUnlock('diff2');
    if (ne >= 2) addGlobalUnlock('diff3');
    if (e === 'end_dark') { s.unlocked.hexblade = true; addGlobalUnlock('hexblade'); }
    Save.write();
    const toCredits = () => this.scene.start('credits', { e });
    // 🆕 어둠 엔딩(2부가 아직 안 열렸을 때): 천막의 할멈이 실을 되감아 준다 → 6장으로 돌아가는 이유
    const afterEp = (e === 'end_dark' && s.ch < 7) ? () => runTalk(this, 'dark_rewind', toCredits, { dim: 0.85 }) : toCredits;
    // ✏️ 2026-11-23 어둠 엔딩은 후일담 없음 / ✏️ 2026-11-24 (검토 A1) 직업 후일담은 1부 엔딩 뒤에만 (2부 엔딩 뒤에 1부 후일담이 다시 나오던 문제)
    const withEp = e !== 'end_dark' && !e.startsWith('p2_');
    runTalk(this, e, () => (withEp ? runTalk(this, 'ep_' + s.hero, afterEp, { dim: 0.85 }) : afterEp()), { dim: 0.85 });
  }
}

// ---------------------------------------------------------------------------
// 캠프
// ---------------------------------------------------------------------------
class Camp extends Phaser.Scene {
  constructor() { super('camp'); }
  preload() { Assets.preloadFor(this, Assets.forCamp(Save.data || Save.load())); }
  create() {
    const s = Save.data || Save.load();
    if (!s) { this.scene.start('title'); return; }
    if (s.spNotice) this.time.delayedCall(700, () => UI.toast(this, '스킬 포인트 기준이 바뀌었어요 — 마법 천막에서 스킬을 다시 배워 주세요', '#9ae0ff', 170));   // 🆕 2026-11-22
    const bg = UI.img(this, W / 2, -60, 'bg/camp_far') || this.add.image(W / 2, -40, 'bg/far');
    bg.setOrigin(0.5, 0).setScale(W / bg.width);
    const shade = this.add.graphics();
    shade.fillGradientStyle(0, 0, 0, 0, 0, 0, 0.55, 0.55).fillRect(0, 420, W, 300);
    // 모닥불 빛
    const glow = this.add.circle(535, 400, 130, 0xff9a3a, 0.12).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: glow, alpha: 0.2, scale: 1.08, yoyo: true, repeat: -1, duration: 700 });
    // 🆕 2026-11-26 캠프 놀이 장소를 캠프 안에 세운다 (그림: npc/chest_stall · npc/training). 그림이 없으면 위 줄 버튼으로
    this.spots = 0;
    if (typeof LuckChest !== 'undefined') {
      for (const [key, x, y, hgt, label, f] of [['npc/chest_stall', 300, 470, 168, '상자 노점', () => LuckChest.open(this)], ['npc/training', 790, 468, 160, '훈련장', () => Drill.start(this)]]) {
        const im = UI.img(this, x, y, key);
        if (!im) continue;
        this.spots++;
        const s0 = hgt / im.height;
        im.setOrigin(0.5, 1).setScale(s0).setTint(0xd8cce0).setInteractive({ useHandCursor: true });
        im.on('pointerover', () => { im.clearTint(); im.setScale(s0 * 1.04); });
        im.on('pointerout', () => { im.setTint(0xd8cce0); im.setScale(s0); });
        im.on('pointerup', () => { SFX.resume(); SFX.go(); f(); });
        const tag = UI.text(this, x, y - hgt - 14, label, 20, '#ffe7a8', { bold: true, st: 5 }).setOrigin(0.5);
        this.tweens.add({ targets: tag, y: tag.y - 6, yoyo: true, repeat: -1, duration: 1000 });
      }
    }
    // NPC
    const npcs = [
      ['tabel', 200, '대장간', 'smithy'], ['merchant', 430, '상점', 'shop'],
      ['lise', 900, '리세', 'lise'], ['fortune', 1110, '마법 천막', 'skills'],
    ];
    for (const [k, x, label, menu] of npcs) {
      const im = UI.img(this, x, 660, 'npc/' + k);
      if (!im) continue;
      im.setOrigin(0.5, 1).setScale(270 / im.height).setInteractive({ useHandCursor: true, pixelPerfect: false });
      if (k === 'fortune' || k === 'lise') im.setFlipX(true);
      const stone = k === 'lise' && liseInStone(s.ch);   // 🆕 2026-11-23 희생 엔딩 뒤 2부: 리세는 공명석 속
      if (stone) { im.setTint(0x9ad8ff).setAlpha(0.62); this.tweens.add({ targets: im, alpha: 0.42, yoyo: true, repeat: -1, duration: 1600 }); }
      this.tweens.add({ targets: im, scaleY: im.scaleY * 1.012, yoyo: true, repeat: -1, duration: 1400 + Math.random() * 400 });
      im.on('pointerover', () => im.setTint(0xfff0c0)); im.on('pointerout', () => (stone ? im.setTint(0x9ad8ff) : im.clearTint()));
      im.on('pointerup', () => { SFX.resume(); SFX.go(); openMenu(this, menu); });
      const tag = UI.text(this, x, 380, label, 24, '#ffe7a8', { bold: true, st: 6 }).setOrigin(0.5);
      this.tweens.add({ targets: tag, y: 372, yoyo: true, repeat: -1, duration: 900 });
    }
    // 주인공
    const r = new Rig(this, RIGS[s.hero]());
    r.measure(P.stand);
    r.c.setPosition(660, 668 - r.foot * r.def.scale).setScale(r.def.scale);
    this.rig = r; this.t = 0;
    this.ar = null;
    if (false) {   // ✏️ 2026-12-04 캠프에서 동료를 고르지 않는다 (출발 때 운명의 수레바퀴) → 캠프에 동료를 세워 두지 않음
      const a = new Rig(this, RIGS[s.ally]()); a.measure(P.stand);
      a.c.setPosition(760, 690 - a.foot * a.def.scale).setScale(a.def.scale);
      this.ar = a;
    }
    // ✏️ 2026-11-26 위 줄: 왼쪽 = 지도 메달 · 상태 띠, 오른쪽 = 메뉴 메달 5개 (uiset/icon_*). 그림이 없으면 같은 크기 버튼
    const top = this.add.graphics();
    top.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0.66, 0.66, 0, 0).fillRect(0, 0, W, 170);
    const medals = !UI.oldUi() && this.textures.exists('uiset/icon_bag');
    if (medals) UI.medal(this, 62, 50, 'uiset/icon_map', '지도로', () => this.scene.start('map'));
    else UI.button(this, 20 + 95, 44, '◀ 지도로', () => this.scene.start('map'), { w: 190, h: 56, size: 24 });
    const nav = [['icon_codex', '도감', () => openMenu(this, 'codex')], ['icon_class', '직업', () => this.pickClass()], ['icon_bag', '가방', () => openMenu(this, 'bag')], ['icon_menu', '메뉴', () => this.sysMenu()]];
    const NW = medals ? 92 : 124, NG = medals ? 0 : 8;
    nav.forEach(([ic, t, f], i) => {
      const x = W - 20 - NW / 2 - (nav.length - 1 - i) * (NW + NG);
      if (medals) UI.medal(this, x, 50, 'uiset/' + ic, t, f);
      else UI.button(this, x, 44, t, f, { w: NW, h: 56, size: 23, col: 0x3a2a1a });
    });
    this.hudX = medals ? 118 : 20; this.hudY = medals ? 28 : 90;
    this.drawHud();
    // 🆕 2026-11-25 캠프 미니게임 (js/camp-games.js) — 캠프에 세운 그림이 없을 때만 버튼
    if (typeof LuckChest !== 'undefined' && !this.spots) {
      UI.button(this, W - 20 - 75 - 158, 112, '상자 노점', () => { SFX.go(); LuckChest.open(this); }, { w: 150, h: 46, size: 20, col: 0x8a5a1a });
      UI.button(this, W - 20 - 75, 112, '훈련장', () => { SFX.go(); Drill.start(this); }, { w: 150, h: 46, size: 20, col: 0x2a4a5a });
    }
    SFX.music('bgm_camp');
    SFX.ambience('camp');
    this.input.keyboard.on('keydown-ESC', () => this.scene.start('map'));
    runTalk(this, 'camp_tabel', null, { once: true });
  }
  // ✏️ 2026-11-26 상태 띠: 어두운 판 위에 이름·레벨·난이도 | 금화 | SP | 월석 을 칸으로 나눠
  drawHud() {
    const s = Save.data;
    if (this.hud) this.hud.destroy();
    const c = this.hud = this.add.container(this.hudX ?? 20, this.hudY ?? 90);
    const art = !UI.oldUi() && this.textures.exists('uiset/statusbar');
    const items = [[`${DB.heroes[s.hero].name} Lv.${s.lv}`, '#ffe7a8'], [diffName(DIFFS[s.diff ?? 1]), '#ffb08a'], [tf('금화 {0}', s.gold.toLocaleString()), '#ffd84a'], ['SP ' + s.sp, s.sp ? '#7ae0ff' : '#d8c8b0'], [tf('월석 {0}/6', Object.keys(s.moons).length), '#dfe8ff']];
    let x = art ? 36 : 18;
    const extra = [];
    const parts = items.map(([t, col], i) => {
      // 🆕 난이도 글자 앞에 작은 난이도 문장
      if (i === 1 && art && this.textures.exists('uiset/diff_' + (s.diff ?? 1))) { const em = this.add.image(x + 14, 23, 'uiset/diff_' + (s.diff ?? 1)); em.setScale(32 / em.height); extra.push(em); x += 32; }
      const tx = UI.text(this, x, 23, t, 20, col, { bold: true, st: 4 }).setOrigin(0, 0.5);
      x += tx.width + (i < items.length - 1 ? 30 : art ? 36 : 18);
      return tx;
    });
    const g = this.add.graphics();
    let bg = null;
    if (art) bg = this.add.nineslice(0, 0, 'uiset/statusbar', undefined, Math.max(x, 80), 46, 34, 34, 0, 0).setOrigin(0, 0);
    else { g.fillStyle(0x120a06, 0.78).fillRoundedRect(0, 0, x, 44, 12); g.lineStyle(2, 0xc99a3c, 0.9).strokeRoundedRect(0, 0, x, 44, 12); }
    for (let i = 1; i < parts.length; i++) g.fillStyle(0xc99a3c, 0.45).fillRect(parts[i].x - 15 - (i === 1 && extra.length ? 32 : 0), 12, 2, 22);
    c.add([bg, g, ...extra, ...parts].filter(Boolean));
  }
  // 창 제목 리본 (그림 없으면 글자만)
  ribbon(c, x, y, title, w = 380) {
    const r = UI.img(this, x, y, 'uiset/ribbon');
    if (r) { r.setScale(w / r.width); c.add(r); }
    c.add(UI.text(this, x, y - (r ? 6 : 0), title, 30, '#fff6e0', { serif: true, bold: true, st: 6 }).setOrigin(0.5));
  }
  closeX(c, x, y, f) {
    const b = UI.img(this, x, y, 'uiset/close');
    if (!b) { c.add(UI.button(this, x, y, '✕', f, { w: 52, h: 46, size: 22, col: 0x3a2a1a })); return; }
    b.setScale(56 / b.width).setInteractive({ useHandCursor: true });
    b.on('pointerover', () => b.setScale(60 / b.width)); b.on('pointerout', () => b.setScale(56 / b.width));
    b.on('pointerup', () => { SFX.go(); f(); });
    c.add(b);
  }
  // ✏️ 2026-11-26 난이도: 네 칸을 나란히 두고 무엇이 다른지 줄마다 보여 준다
  pickDiff() {
    const s = Save.data;
    const c = this.add.container(0, 0).setDepth(200);
    c.add(UI.blocker(this, 0.82));
    c.add(UI.panel(this, 40, 70, W - 80, 610, { alpha: 0.96 }));
    this.ribbon(c, W / 2, 76, '난이도');
    this.closeX(c, W - 62, 92, () => c.destroy());
    c.add(UI.text(this, W / 2, 140, '언제든 캠프에서 바꿀 수 있어요. 적이 강할수록 보상이 좋아요.', 17, '#d8c8b0').setOrigin(0.5));
    const CW = 284, G = 12, x0 = W / 2 - (CW * 4 + G * 3) / 2;
    DIFFS.forEach((d, i) => {
      const x = x0 + i * (CW + G), open = diffOpen(s, i), cur = (s.diff ?? 1) === i;
      const lc = cur ? 0xffd27a : open ? 0x8a6a3a : 0x4a3a30;
      c.add(UI.panel(this, x, 168, CW, 430, { fill: cur ? 0x2a160c : 0x160d08, alpha: 0.95, line: lc, lw: cur ? 4 : 2 }));
      // 🆕 2026-11-26 난이도 문장 (uiset/diff_0~3)이 있으면 이름 위에
      const em = !UI.oldUi() && UI.img(this, x + CW / 2, 214, 'uiset/diff_' + i);
      if (em) { em.setScale(76 / em.height); if (!open) em.setTint(0x404040); c.add(em); }
      const ty = em ? 274 : 204, ry = em ? 330 : 278, rs = em ? 31 : 34;
      c.add(UI.text(this, x + CW / 2, ty, diffName(d), 28, open ? (cur ? '#ffe27a' : '#ffe7a8') : '#8a7a68', { serif: true, bold: true, st: 5 }).setOrigin(0.5));
      c.add(UI.fit(UI.text(this, x + CW / 2, ty + 30, d.desc, 16, open ? '#e8d8c0' : '#8a7a68', { align: 'center' }).setOrigin(0.5), CW - 24));   // ✏️ 2026-11-26 다국어: 한 줄에 맞춰 줄임
      d.rows.forEach((t, j) => {
        const y = ry + j * rs, up = /×(1\.[1-9]|2)|\+|최소|2개|3개|업적/.test(t), down = /×0|절반|덜/.test(t);
        if (j % 2 === 0) { const g = this.add.graphics(); g.fillStyle(0xffffff, 0.04).fillRect(x + 10, y - 15, CW - 20, 30); c.add(g); }
        c.add(UI.fit(UI.text(this, x + 18, y, t, 16, !open ? '#7a6a58' : up ? '#ffc890' : down ? '#9ad8ff' : '#f4e4c0', { st: 3 }).setOrigin(0, 0.5), CW - 30));
      });
      if (cur) c.add(UI.text(this, x + CW / 2, 560, '✔ 지금 난이도', 21, '#ffe27a', { bold: true, st: 4 }).setOrigin(0.5));
      else if (open) c.add(UI.button(this, x + CW / 2, 560, '이걸로 하기', () => { s.diff = i; Save.write(); c.destroy(); this.drawHud(); UI.toast(this, tf('난이도: {0}', diffName(d))); }, { w: 200, h: 50, size: 21, col: i >= 2 ? 0x8a2a10 : 0x3a2a1a }));
      else c.add(UI.text(this, x + CW / 2, 560, '🔒 ' + (i === 2 ? '엔딩을 하나 보면 열려요' : '엔딩을 두 개 보면 열려요'), 16, '#8a7a68', { align: 'center' }).setOrigin(0.5));
    });
    c.add(UI.text(this, W / 2, 630, '정예 = 체력 1.8배에 특수 능력(분열·화염·방패막·흡혈·순간이동)이 붙은 적  ·  좋은 등급 = 장비가 한 등급 높게 나올 확률', 15, '#bfae98', { align: 'center', wrap: W - 140 }).setOrigin(0.5));
  }
  pickAlly() {
    const s = Save.data;
    const c = this.add.container(0, 0).setDepth(200);
    c.add(UI.blocker(this, 0.82));
    c.add(UI.text(this, W / 2, 64, '동료 고르기', 40, '#ffe7a8', { serif: true, st: 7 }).setOrigin(0.5));
    c.add(UI.text(this, W / 2, 110, '지금 직업이 아닌 한 명이 함께 싸워요. 전투 중 왼쪽 위 동료 칸을 누르면 명령이 바뀌어요: 엄호 · 돌격 · 회복 우선', 17, '#d8c8b0', { align: 'center', wrap: 1100 }).setOrigin(0.5));
    HERO_KEYS.forEach((k, i) => {
      const x = 130 + i * 204, y = 360, open = heroOpen(k, s) && k !== s.hero;
      const sel = s.ally === k;
      c.add(UI.panel(this, x - 92, y - 190, 184, 380, { line: sel ? 0x7ae0ff : open ? 0xc99a3c : 0x4a3a30, alpha: 0.95 }));
      const p = UI.img(this, x, y + 30, 'portrait/' + k);
      if (p) { p.setOrigin(0.5, 1).setScale(Math.min(200 / p.height, 176 / p.width)); if (!open) p.setTint(k === s.hero ? 0x707070 : 0x101010); c.add(p); }
      c.add(UI.text(this, x, y + 54, heroOpen(k, s) ? DB.heroes[k].name : '???', 24, open ? '#ffe7a8' : '#8a7a68', { bold: true }).setOrigin(0.5));
      const combo = open ? allyCombo(s.hero, k) : null;
      c.add(UI.text(this, x, y + 86, k === s.hero ? '지금 직업' : combo ? tf('조합 「{0}」\n피해 +15%', combo) : heroOpen(k, s) ? heroClass(k) : HERO_HINT[k], 15, combo ? '#7ae0ff' : '#d8c8b0', { align: 'center', wrap: 150 }).setOrigin(0.5, 0));
      UI.fitBox(c.list[c.list.length - 1], 54);   // ✏️ 2026-11-26 다국어: 아래 「데려가기」 버튼에 안 닿게
      if (sel) c.add(UI.text(this, x, y + 150, '함께하는 중', 18, '#7ae0ff').setOrigin(0.5));
      else if (open) c.add(UI.button(this, x, y + 150, '데려가기', () => { s.ally = k; Save.write(); c.destroy(); this.scene.restart(); }, { w: 150, h: 50, size: 21, col: 0x2a4a3a }));
    });
    if (s.ally) c.add(UI.button(this, W / 2 - 130, 650, '혼자 가기', () => { s.ally = null; Save.write(); c.destroy(); this.scene.restart(); }, { w: 220, h: 52, size: 21, col: 0x4a2a14 }));
    c.add(UI.button(this, W / 2 + (s.ally ? 130 : 0), 650, '닫기', () => c.destroy(), { w: 200, h: 52, size: 22, col: 0x3a2a1a }));
  }
  pickClass() {
    const s = Save.data;
    const c = this.add.container(0, 0).setDepth(200);
    c.add(UI.blocker(this, 0.8));
    // ✏️ 2026-11-28 직업은 새 게임에서 고르면 끝까지 고정 → 여기서는 소개·조작법만 (바꾸기 없음)
    c.add(UI.text(this, W / 2, 70, '직업', 40, '#ffe7a8', { serif: true, st: 7 }).setOrigin(0.5));
    c.add(UI.fit(UI.text(this, W / 2, 118, '직업은 새 게임을 시작할 때 골라요 · 다른 직업은 동료로 함께할 수 있어요', 18, '#d8c8b0').setOrigin(0.5), 1100));
    HERO_KEYS.forEach((k, i) => {
      const x = 130 + i * 204, y = 380, open = heroOpen(k, s);
      c.add(UI.panel(this, x - 92, y - 200, 184, 360, { line: k === s.hero ? 0xffe27a : open ? 0xc99a3c : 0x5a4a38, alpha: 0.95 }));
      const p = UI.img(this, x, y + 30, 'portrait/' + k);
      if (p) { p.setOrigin(0.5, 1).setScale(Math.min(200 / p.height, 176 / p.width)); if (!open) p.setTint(0x101010); c.add(p); }
      c.add(UI.text(this, x, y + 54, open ? DB.heroes[k].name : '???', 24, open ? '#ffe7a8' : '#8a7a68', { bold: true }).setOrigin(0.5));
      c.add(open ? UI.fit(UI.text(this, x, y + 84, heroClass(k), 15, '#d8c8b0', { align: 'center' }).setOrigin(0.5), 160, 0.42) : UI.fitBox(UI.text(this, x, y + 84, HERO_HINT[k], 15, '#d8c8b0', { align: 'center', wrap: 160 }).setOrigin(0.5), 34, 0.42));   // ✏️ 2026-11-28 다국어
      if (k === s.hero) c.add(UI.text(this, x, y + 128, '지금 직업', 18, '#ffe27a').setOrigin(0.5));
      if (open) c.add(UI.button(this, x, y + 190, '조작법', () => MoveList.open(this, k, { depth: 300 }), { w: 150, h: 42, size: 18, col: 0x2a3a5a }));   // 🆕 직업별 기술표
    });
    // 🆕 2026-11-28 아주 초반(1장 스테이지 2개까지, 첫 회차)에만: 직업을 다시 골라 처음부터
    const early = s.ch === 1 && (s.runs || 1) <= 1 && !Object.keys(s.endings || {}).length && ((s.cleared && s.cleared.c1) || []).length <= 2;
    if (early) c.add(UI.button(this, W / 2 - 220, 650, '직업 다시 고르기', () => this.restartPick(), { w: 300, h: 52, size: 20, col: 0x8a2a10 }));
    c.add(UI.button(this, W / 2 + (early ? 180 : 0), 650, '닫기', () => c.destroy(), { w: 200, h: 52, size: 22, col: 0x3a2a1a }));
  }
  restartPick() {
    const c = this.add.container(0, 0).setDepth(300);
    c.add(UI.blocker(this, 0.75));
    c.add(UI.panel(this, W / 2 - 360, 214, 720, 296));
    c.add(UI.fit(UI.text(this, W / 2, 300, '지금까지의 모험이 지워지고\n직업을 다시 골라 처음부터 시작해요', 28, '#fff', { align: 'center' }).setOrigin(0.5), 640));
    c.add(UI.button(this, W / 2 - 140, 430, '다시 고르기', () => { SFX.go(); this.scene.start('title', { pick: true }); }, { w: 240, col: 0x8a2a10 }));
    c.add(UI.button(this, W / 2 + 140, 430, '취소', () => c.destroy(), { w: 240, col: 0x3a2a1a }));
  }
  sysMenu() {
    const s = Save.data;
    const c = this.add.container(0, 0).setDepth(200);
    // ✏️ 2026-11-26 정리: 게임(설정·난이도) / 저장(백업 복사·불러오기) / 아래 줄(타이틀로·닫기). 같은 폭 두 칸씩, 겹침 없음
    c.add(UI.blocker(this, 0.72));
    // ✏️ 2026-11-26 「저장하기」 한 줄 추가 (마지막 저장 시각도)
    const PW = 600, px = W / 2 - PW / 2, py = 92, BW = 262, L = W / 2 - BW / 2 - 8, R = W / 2 + BW / 2 + 8;
    c.add(UI.panel(this, px, py, PW, 544, { alpha: 0.96 }));
    this.ribbon(c, W / 2, py + 6, '메뉴', 340);
    this.closeX(c, px + PW - 22, py + 22, () => c.destroy());
    const head = (y, t) => {
      c.add(UI.text(this, px + 40, y, t, 18, '#c9a46a', { bold: true, st: 3 }).setOrigin(0, 0.5));
      const g = this.add.graphics(); g.fillStyle(0xc99a3c, 0.35).fillRect(px + 40 + t.length * 19 + 12, y, PW - 92 - t.length * 19, 2); c.add(g);
    };
    head(py + 80, '게임');
    c.add(UI.button(this, L, py + 128, '설정', () => openSettings(this), { w: BW, h: 56, size: 22, col: 0x2a3a5a, icon: 'uiset/icon_menu' }));
    c.add(UI.button(this, R, py + 128, tf('난이도 · {0}', diffName(DIFFS[s.diff ?? 1])), () => { c.destroy(); this.pickDiff(); }, { w: BW, h: 56, size: 22, col: 0x8a2a10, icon: 'uiset/diff_' + (s.diff ?? 1) }));
    head(py + 194, '저장');
    const ago = UI.text(this, W / 2, py + 288, '', 16, '#bfe8b0').setOrigin(0.5);
    const showAgo = () => ago.setText(tr('싸움을 끝낼 때마다 자동으로도 저장돼요') + (s.savedAt ? '  ·  ' + UI.savedAgo(s) : ''));
    c.add(UI.button(this, W / 2, py + 244, '💾  저장하기', () => { UI.saveNow(this); showAgo(); }, { w: BW * 2 + 16, h: 56, size: 23, col: 0x2a6a3a }));
    showAgo(); c.add(ago);
    c.add(UI.button(this, L, py + 340, '백업 코드 복사', () => {
      const code = Save.exportCode();
      try { navigator.clipboard.writeText(code); UI.toast(this, '백업 코드를 복사했어요'); } catch (e) { UI.toast(this, '복사하지 못했어요'); }
    }, { w: BW, h: 56, size: 21, col: 0x3a2a1a }));
    c.add(UI.button(this, R, py + 340, '백업 코드로 불러오기', () => {
      const code = window.prompt('백업 코드를 붙여 넣으세요');
      if (!code) return;
      try { Save.importCode(code); this.scene.restart(); } catch (e) { UI.toast(this, '코드가 올바르지 않아요', '#ff9a8a'); }
    }, { w: BW, h: 56, size: 20, col: 0x3a2a1a }));
    c.add(UI.text(this, W / 2, py + 386, '기기를 바꿀 때 백업 코드로 진행을 옮길 수 있어요', 16, '#a8987e').setOrigin(0.5));
    const g = this.add.graphics(); g.fillStyle(0xc99a3c, 0.3).fillRect(px + 40, py + 418, PW - 80, 2); c.add(g);
    c.add(UI.button(this, L, py + 474, '타이틀로', () => { Save.write(); this.scene.start('title'); }, { w: BW, h: 56, size: 22, col: 0x3a2a1a }));
    c.add(UI.button(this, R, py + 474, '닫기', () => c.destroy(), { w: BW, h: 56, size: 22 }));
  }
  update(t, dt) { this.t += dt; if (this.rig) this.rig.apply(CLIPS.idle.at(this.t)); if (this.ar) this.ar.apply(CLIPS.idle.at(this.t + 700)); }
}

// 🆕 2026-11-28 마석 바꾸기 창 (대장간)
const MatEx = {
  open(scene) {
    const s = Save.data, c = scene.add.container(0, 0).setDepth(9000);   // 가방 인형(1500)·미리보기보다 위
    const redraw = () => { c.destroy(); this.open(scene); };
    c.add(UI.blocker(scene, 0.75));
    c.add(UI.panel(scene, W / 2 - 340, 150, 680, 420, { alpha: 0.97 }));
    c.add(UI.text(scene, W / 2, 196, '마석 바꾸기', 32, '#ffe7a8', { serif: true, st: 6 }).setOrigin(0.5));
    c.add(UI.fit(UI.text(scene, W / 2, 236, '낮은 마석을 모아 한 단계 높은 마석으로 바꿔요', 16, '#c8b8a0').setOrigin(0.5), 600));
    MAT_EXCHANGE.forEach((X, i) => {
      const y = 300 + i * 74, ok = (s.mats[X.from] || 0) >= X.n;
      c.add(UI.panel(scene, W / 2 - 310, y - 30, 620, 62, { alpha: 0.6, line: 0x7a5a30, inner: false }));
      c.add(UI.fit(UI.text(scene, W / 2 - 290, y - 10, tf('{0} {1}개 → {2} 1개', MATS[X.from], X.n, MATS[X.to]), 19, '#fff', { bold: true }).setOrigin(0, 0.5), 330));
      c.add(UI.fit(UI.text(scene, W / 2 - 290, y + 14, `${MATS[X.from]} ${s.mats[X.from] || 0}   ·   ${MATS[X.to]} ${s.mats[X.to] || 0}`, 14, '#c8b8ff').setOrigin(0, 0.5), 330, 0.5));
      const go = all => { const k = exchangeMats(s, i, all); if (!k) return UI.toast(scene, lackMsg(s, 0, [[X.from, X.n]]), '#ff9a8a'); SFX.coin(); Save.write(); UI.toast(scene, `${tr(MATS[X.to])} +${k}`, '#d8c8ff'); redraw(); };
      c.add(UI.button(scene, W / 2 + 118, y, '한 번 바꾸기', () => go(false), { w: 120, h: 46, size: 17, col: ok ? 0x4a3a6a : 0x3a3a3a }));
      c.add(UI.button(scene, W / 2 + 248, y, '모두 바꾸기', () => go(true), { w: 130, h: 46, size: 16, col: ok ? 0x6a3a8a : 0x3a3a3a }));
    });
    c.add(UI.button(scene, W / 2, 528, '닫기', () => { c.destroy(); scene.draw(); }, { w: 200, h: 50, size: 21, col: 0x3a2a1a }));
  },
};
// 🆕 2026-11-28 벨트 바꾸기 창 (가방): 칸을 고르고 → 소모품을 누르면 그 칸에. 이미 벨트에 있으면 두 칸을 맞바꾼다
const BeltEdit = {
  open(scene) {
    const s = Save.data, c = scene.add.container(0, 0).setDepth(9000);   // 가방 인형(1500)·미리보기보다 위
    const redraw = () => { c.destroy(); this.open(scene); };
    const slots = [...beltSlots(s)], sel = (s.beltNext || 0) % 4;
    c.add(UI.blocker(scene, 0.75));
    c.add(UI.panel(scene, W / 2 - 400, 70, 800, 590, { alpha: 0.97 }));
    c.add(UI.text(scene, W / 2, 112, '벨트', 32, '#ffe7a8', { serif: true, st: 6 }).setOrigin(0.5));
    c.add(UI.fit(UI.text(scene, W / 2, 150, '칸을 고르고 → 아이콘을 누르세요', 16, '#c8b8a0').setOrigin(0.5), 700));
    slots.forEach((k, i) => {
      const x = W / 2 - 165 + i * 110, y = 214;
      c.add(UI.panel(scene, x - 42, y - 42, 84, 84, { alpha: 0.8, line: i === sel ? 0xffd34d : 0x7a5a30, inner: false }));
      const ic = UI.img(scene, x, y, 'icon/' + (BELT[k] ? BELT[k].icon : k)); if (ic) { ic.setScale(64 / ic.height); c.add(ic); }
      c.add(UI.text(scene, x - 36, y - 36, String(i + 1), 16, i === sel ? '#ffd34d' : '#a89880', { bold: true }));
      c.add(UI.text(scene, x + 36, y + 36, `×${s.belt[k] || 0}`, 15, '#fff', { bold: true, st: 4 }).setOrigin(1));
      c.add(scene.add.zone(x, y, 84, 84).setInteractive({ useHandCursor: true }).on('pointerdown', () => { s.beltNext = i; redraw(); }));
    });
    Object.entries(BELT).filter(([k]) => k !== 'feather').forEach(([k, b], i) => {
      const col = i % 4, row = Math.floor(i / 4), x = W / 2 - 300 + col * 200, y = 318 + row * 72;
      const inBelt = slots.includes(k);
      c.add(UI.panel(scene, x - 92, y - 32, 184, 64, { alpha: 0.6, line: inBelt ? 0xffd34d : 0x7a5a30, inner: false }));
      const ic = UI.img(scene, x - 60, y, 'icon/' + b.icon) || UI.img(scene, x - 60, y, 'icon/' + k); if (ic) { ic.setScale(48 / ic.height); c.add(ic); }
      c.add(UI.fit(UI.text(scene, x - 28, y - 12, b.ko, 15, '#fff', { bold: true }).setOrigin(0, 0.5), 112));
      c.add(UI.text(scene, x - 28, y + 13, `×${s.belt[k] || 0}`, 14, '#c8b8a0').setOrigin(0, 0.5));
      c.add(scene.add.zone(x, y, 184, 64).setInteractive({ useHandCursor: true }).on('pointerdown', () => {
        if (slots[sel] === k) return UI.toast(scene, '이미 벨트에 있어요');
        const old = slots.indexOf(k); if (old >= 0) slots[old] = slots[sel];
        slots[sel] = k; s.beltSlots = slots; s.beltNext = (sel + 1) % 4;
        SFX.ui && SFX.ui('ui_equip'); Save.write(); UI.toast(scene, tf('벨트 {0}번 칸에 「{1}」', sel + 1, b.ko)); redraw();
      }));
    });
    c.add(UI.button(scene, W / 2, 618, '닫기', () => { c.destroy(); scene.draw(); }, { w: 200, h: 50, size: 21, col: 0x3a2a1a }));
  },
};
// 🆕 2026-11-28 직업 체험: 고르기 전에 1장 첫 스테이지를 90초 동안 해 본다.
//   체험용 새 저장을 메모리에만 만들고 Save.write를 막는다 → 진짜 저장은 그대로. 끝나면 타이틀의 직업 선택으로 돌아간다.
const Trial = {
  SEC: 90,
  start(scene, hero) {
    SFX.resume();
    Save.trial = { hero }; Save.data = newSave(hero);
    SFX.music(null, { fade: 0.4 });
    scene.scene.start('game', { stage: 'c1_s1', ch: 1, node: 's1', trial: true });
  },
  // 진짜 저장을 다시 읽는다
  stop() { if (!Save.trial) return; Save.trial = null; Save.data = null; Save.load(); },
  // Game.create 끝에서
  setup(sc) {
    if (!sc.cfg.trial) return;
    if (!Save.trial) Save.trial = { hero: sc.save.hero };
    sc.trialLeft = this.SEC;
    // 오른쪽 위 (가운데는 튜토리얼 안내 자리)
    const t = sc.add.text(W - 30, 104, '', { fontFamily: 'sans-serif', fontSize: 20, color: '#bff0b0', stroke: '#000', strokeThickness: 5, fontStyle: 'bold' }).setOrigin(1, 0.5).setScrollFactor(0).setDepth(6900);
    const show = () => { t.setScale(1).setText(tf('직업 체험 · 남은 시간 {0}초', Math.max(0, Math.ceil(sc.trialLeft)))); UI.fit(t, 330); };
    show();
    const b = UI.button(sc, W - 130, 148, '체험 끝내기', () => this.end(sc), { w: 210, h: 44, size: 18, col: 0x2a5a3a });
    b.setScrollFactor(0).setDepth(6900); if (b.each) b.each(o => o.setScrollFactor && o.setScrollFactor(0));
    sc.time.addEvent({ delay: 250, loop: true, callback: () => {
      if (sc.paused || sc.won || sc.lost || sc.trialDone) return;
      sc.trialLeft -= 0.25; show();
      if (sc.trialLeft <= 0) this.end(sc);
    } });
  },
  end(sc) {
    if (sc.trialDone) return; sc.trialDone = true;
    SFX.heartbeat(false);
    this.stop();
    sc.cameras.main.fadeOut(300);
    sc.time.delayedCall(320, () => sc.scene.start('title', { pick: true }));
  },
};

// 메뉴 창을 띄운다 (부른 장면 위에 겹친다)
function openMenu(scene, key) {
  if (scene.scene.isActive(key)) return;
  Assets.ensure(scene, Assets.portraits(['lise']), () => {
    scene.scene.launch(key, { from: scene.scene.key });
    scene.scene.bringToTop(key);
  });
}

// 메뉴 창 공통 바탕
class MenuBase extends Phaser.Scene {
  init(d) { this.from = d && d.from; this.sel = null; this.page = 0; }
  frame(title) {
    for (const o of [...this.children.list]) if (!o.keep) o.destroy();   // ✏️ 2026-11-28 알림(UI.toast)은 남긴다
    UI.blocker(this, 0.7);
    UI.panel(this, 30, 24, W - 60, H - 48, { alpha: 0.97 });
    UI.fit(UI.text(this, 70, 44, title, 34, '#ffe7a8', { serif: true, st: 6 }), 250, 0.4);   // ✏️ 2026-11-28 다국어: 탭(330~)과 안 겹치게   // ✏️ 2026-11-26 다국어: 탭과 안 겹치게
    UI.button(this, W - 90, 66, '닫기', () => this.close(), { w: 120, h: 52, size: 22, col: 0x3a2a1a });
    const s = Save.data;
    UI.text(this, W - 180, 66, tf('금화 {0}', s.gold), 22, '#ffd34d', { bold: true }).setOrigin(1, 0.5);
    if (!this.escBound) { this.escBound = true; this.input.keyboard.on('keydown-ESC', () => this.close()); }
  }
  close() {
    Save.write();
    this.scene.stop();
    const f = this.from && this.scene.get(this.from);
    if (f && f.drawHud) f.drawHud();
  }
  statsText(st) {
    return [
      tf('전투력 {0}', st.power),
      tf('공격력 {0}', st.atk), tf('방어력 {0}  (받는 피해 -{1}%)', st.def, Math.round(st.red * 100)), tf('최대 체력 {0}', st.hp),
      tf('치명타 {0}% · 피해 +{1}%', st.crit + st.critDmg * 0, st.critDmg),
      ...Object.entries({ vsBoss: '보스 피해', vsDown: '다운 피해', vsAir: '띄운 적 피해', leech: '처치 회복', goldPct: '금화', expPct: '경험치', awkPct: '각성 충전', spd: '이동 속도' })
        .filter(([k]) => st[k]).map(([k, n]) => `${n} +${st[k]}%`),
      ...Object.entries(st.sets).map(([n, c]) => tf('세트 「{0}」 {1}조각', n, c)),
    ].join('\n');
  }
  itemDetail(it, x, y, w) { return UI.itemDetail(this, it, x, y, w); }   // ✏️ 2026-11-23 UI로 옮김 (대화 장면 획득 카드도 같이 쓴다)
}

// ---------------- 가방 (장비) ----------------
class Bag extends MenuBase {
  constructor() { super('bag'); }
  create() { this.draw(); }
  list() {
    const s = Save.data, eq = Object.values(s.eq);
    return s.bag.filter(i => !eq.includes(i.id) && (this.all || i.cls === s.hero || i.cls === 'acc'))
      .sort((a, b) => b.rar - a.rar || b.tier - a.tier || b.id - a.id);
  }
  draw() {
    const s = Save.data;
    this.frame('가방 · 장비');
    // ✏️ 2026-11-26 장착 칸을 주인공 몸 둘레에 (머리는 머리 옆, 무기는 손 옆…) + 고른 장비를 입혀 보는 미리보기
    const pv = this.previewSave(s);
    this.drawDoll(s, pv);
    this.drawStats(s, pv);
    // 가방 칸
    const items = this.list(), per = 24, pages = Math.max(1, Math.ceil(items.length / per));
    this.page = Math.min(this.page, pages - 1);
    UI.fit(UI.text(this, 420, 100, tf('가방 {0}칸', s.bag.length - Object.keys(s.eq).length), 20, '#c8b8a0'), 100);
    UI.button(this, 568, 100, '벨트', () => BeltEdit.open(this), { w: 96, h: 40, size: 17, col: 0x2a5a3a, icon: 'icon/potion' });   // 🆕 2026-11-28 벨트 4칸 바꾸기
    UI.button(this, 690, 100, this.all ? '모든 직업' : '이 직업만', () => { this.all = !this.all; this.draw(); }, { w: 150, h: 40, size: 17, col: 0x3a2a1a });
    items.slice(this.page * per, this.page * per + per).forEach((it, i) => {
      const x = 460 + (i % 6) * 92, y = 175 + Math.floor(i / 6) * 96;
      const c = UI.itemSlot(this, x, y, it, 80, () => { this.sel = it; this.pvOff = null; this.draw(); });
      if (this.sel === it) c.add(this.add.rectangle(0, 0, 86, 86).setStrokeStyle(3, 0xffffff));
    });
    if (!items.length) UI.text(this, 600, 300, '가방이 비었어요', 22, '#8a7a68').setOrigin(0.5);
    if (pages > 1) {
      UI.button(this, 560, 560, '◀', () => { this.page = (this.page + pages - 1) % pages; this.draw(); }, { w: 70, h: 46, size: 22, col: 0x3a2a1a });
      UI.text(this, 640, 560, `${this.page + 1}/${pages}`, 20, '#fff').setOrigin(0.5);
      UI.button(this, 720, 560, '▶', () => { this.page = (this.page + 1) % pages; this.draw(); }, { w: 70, h: 46, size: 22, col: 0x3a2a1a });
    }
    // 🆕 등급 색 안내 (낮음 → 높음, 세트는 따로)
    UI.text(this, 420, 612, '등급 색 · 왼쪽일수록 낮고 오른쪽일수록 좋아요', 15, '#a89880');
    // ✏️ 2026-11-25 신화(6)는 전설 다음 줄 끝에, 세트는 따로 (가방 오른쪽 안내창과 겹치지 않게 간격 80)
    const order = RARITY.map((_, i) => i).filter(i => i !== 5).concat(RARITY[5] ? [5] : []), chainN = order.length - 1;
    // ✏️ 2026-11-26 다국어: 글 길이에 맞춰 차례로 놓고, 538px 안에 안 들어가면 글자를 줄인다
    const ly = 652, labels = order.map(i => UI.text(this, 0, ly, RARITY[i].ko, 17, RARITY[i].col, { bold: true }).setOrigin(0, 0.5));
    const fixed = order.length * 22 + (chainN - 1) * 18 + 30, lk = Math.min(1, Math.max(0.42, (538 - fixed) / labels.reduce((a, t) => a + t.width, 0)));
    let lx = 428;
    order.forEach((i, j) => {
      if (i === 5) { lx += 10; this.add.rectangle(lx, ly, 2, 26, 0x7a5a30); lx += 18; }
      this.add.circle(lx + 8, ly, 8, RARITY[i].hex).setStrokeStyle(2, 0x1a110c);
      labels[j].setScale(lk).setPosition(lx + 22, ly); lx += 22 + labels[j].width * lk;
      if (j < chainN - 1) { UI.text(this, lx + 9, ly, '›', 18, '#6a5a48').setOrigin(0.5); lx += 18; } else lx += 6;
    });
    // 고른 아이템
    UI.panel(this, 976, 110, 254, 560, { alpha: 0.6, line: 0x7a5a30 });
    if (this.sel && s.bag.includes(this.sel)) {
      const it = this.sel;
      let { y, objs } = this.itemDetail(it, 998, 130, 210);   // ✏️ 2026-11-26 그림 칸 테두리 안쪽으로
      const eqSlot = Object.keys(s.eq).find(k => s.eq[k] === it.id);
      const canEq = it.cls === 'acc' || it.cls === s.hero;
      // ✏️ 2026-11-25 설명이 길어 아래 비교 줄·버튼에 닿으면 상세 글을 통째로 줄인다 (옵션이 두 줄씩 되는 전설·신화 무기 등)
      const curIt0 = !eqSlot && canEq && s.eq[this.targetSlot(it)] && itemById(s, s.eq[this.targetSlot(it)]);
      const lim = curIt0 ? 462 : eqSlot ? 506 : 482;
      if (y > lim) { const k = (lim - 130) / (y - 130); for (const o of objs) { o.setScale(k); o.y = 130 + (o.y - 130) * k; } y = lim; }
      UI.button(this, 1103, 540, it.lock ? '잠금 해제' : '잠그기', () => { it.lock = !it.lock; Save.write(); UI.toast(this, it.lock ? '잠갔어요 · 분해·조합 재료로 쓰이지 않아요' : '잠금을 풀었어요'); this.draw(); }, { w: 190, h: 44, size: 18, col: 0x3a2a1a });   // 🆕
      if (eqSlot) UI.button(this, 1103, 600, '해제', () => { delete s.eq[eqSlot]; this.pvOff = it; Save.write(); this.draw(); }, { w: 190, h: 54, size: 22, col: 0x3a2a1a });   // ✏️ 2026-12-02 해제 직후엔 미리보기로 다시 입혀 보이지 않게
      else if (canEq) {
        const cur = this.targetSlot(it), curIt = s.eq[cur] && itemById(s, s.eq[cur]);
        if (curIt) UI.fitBox(UI.text(this, 998, Math.min(y + 6, 470), tf('지금: {0}\n전투력 {1}', itemLabel(curIt), this.powerDiff(it, cur)), 16, '#c8b8a0', { wrap: 210 }), 44, 0.55);   // ✏️ 2026-11-28 다국어: 「잠그기」 버튼(518~)에 안 닿게
        UI.button(this, 1103, 600, '장착', () => { s.eq[cur] = it.id; Save.write(); SFX.ui('ui_equip'); this.draw(); }, { w: 190, h: 54, size: 22 });
      } else UI.text(this, 998, 492, tf('{0} 전용', DB.heroes[it.cls].name), 18, '#ff9a8a');
    } else UI.text(this, 1103, 380, '아이템을\n누르면\n자세히 보여요', 20, '#8a7a68', { align: 'center' }).setOrigin(0.5);
  }
  // 🆕 2026-11-26 미리보기: 가방에서 고른(장착 안 한) 이 직업 장비를 끼운 가짜 저장본
  previewSave(s) {
    const it = this.sel;
    if (!it || it === this.pvOff || !s.bag.includes(it) || Object.values(s.eq).includes(it.id) || !(it.cls === 'acc' || it.cls === s.hero)) return null;
    return { ...s, eq: { ...s.eq, [this.targetSlot(it)]: it.id } };
  }
  // 몸 위치별 장착 칸: 왼쪽 = 머리·몸·보조, 오른쪽 = 장신구 둘·무기. 칸에서 그 부위까지 금빛 선
  drawDoll(s, pv) {
    const sv = pv || s, X0 = 44, Y0 = 96, PW = 352, PH = 356, cx = X0 + PW / 2 - 6, foot = Y0 + PH - 30;
    UI.panel(this, X0, Y0, PW, PH, { alpha: 0.6, line: pv ? 0x7ae0ff : 0x7a5a30 });
    const g0 = this.add.graphics(); g0.fillStyle(0xffd27a, 0.08).fillEllipse(cx, foot, 230, 46); g0.fillStyle(0xffd27a, 0.06).fillCircle(cx, foot - 140, 120);
    // 이 직업 그림이 아직 안 불러와졌으면(지도에서 연 경우·처음 보는 갑옷) 불러온 뒤 다시 그린다
    const need = [...Assets.heroKeys(sv)].filter(k => MAN[k] && !this.textures.exists(k));
    if (need.length) {
      UI.text(this, cx, foot - 140, '불러오는 중…', 20, '#c8b8a0').setOrigin(0.5);
      if (!this.loadingDoll) { this.loadingDoll = true; Assets.ensure(this, need, () => { this.loadingDoll = false; if (this.sys.isActive()) this.draw(); }); }
    } else {
      this.save = sv;
      try {
        const h = new Hero(this, cx, foot);
        h.rig.def.scale *= 1.32; h.face = 1; h.draw(0, false);
        this.doll = h;
      } catch (e) { this.doll = null; console.warn('bag doll', e); }
      delete this.save;
    }
    if (pv) {
      UI.text(this, X0 + PW / 2, Y0 + 20, '👁 미리보기', 17, '#7ae0ff', { bold: true, st: 4 }).setOrigin(0.5).setDepth(1600);
    }
    const M = HeroGear.MAP[s.hero] || [], wb = (M.find(m => m[1] === 'weapon') || [])[0], ob = (M.find(m => m[1] === 'offhand') || [])[0];
    const POS = { head: [0, 0, 'head'], body: [0, 1, 'torso'], offhand: [0, 2, ob || 'torso'], acc1: [1, 0, 'torso'], acc2: [1, 1, 'torso'], weapon: [1, 2, wb || 'torso'] };
    const lines = this.add.graphics().setDepth(900);
    const changed = pv && Object.keys(pv.eq).find(k => pv.eq[k] !== s.eq[k]);
    for (const slot of SLOTS) {
      const [side, row] = POS[slot], x = side ? X0 + PW - 44 : X0 + 44, y = Y0 + 62 + row * 104;
      const it = sv.eq[slot] && itemById(s, sv.eq[slot]);
      const c = UI.itemSlot(this, x, y, it, 66, () => { if (s.eq[slot]) { this.sel = itemById(s, s.eq[slot]); this.draw(); } }).setDepth(1500);
      if (slot === changed) { const r = this.add.rectangle(0, 0, 74, 74).setStrokeStyle(3, 0x7ae0ff); c.add(r); this.tweens.add({ targets: r, alpha: 0.3, yoyo: true, repeat: -1, duration: 500 }); }
      UI.fit(UI.text(this, x, y + 38, SLOT_KO[slot], 14, slot === changed ? '#7ae0ff' : '#c8b8a0', { st: 3 }).setOrigin(0.5, 0).setDepth(1500), 56);
      // 그 부위 쪽으로 선
      const b = this.doll && this.doll.rig.map && this.doll.rig.map[POS[slot][2]];
      if (b && b.spr && b.spr.visible) {
        const r = b.spr.getBounds(), tx = slot.startsWith('acc') ? r.centerX : r.centerX, ty = slot === 'acc1' ? r.top + r.height * 0.22 : slot === 'acc2' ? r.top + r.height * 0.6 : r.centerY;
        const sx = side ? x - 36 : x + 36;
        lines.lineStyle(2, slot === changed ? 0x7ae0ff : 0xe0b45a, slot === changed ? 0.9 : 0.55).beginPath().moveTo(sx, y).lineTo(sx + (side ? -14 : 14), y).lineTo(tx, ty).strokePath();
        lines.fillStyle(slot === changed ? 0x7ae0ff : 0xffd27a, 0.95).fillCircle(tx, ty, 3.5);
      }
    }
  }
  // 능력치: 미리보기 중이면 지금 → 바뀐 값 (오르면 초록 ▲, 내리면 빨강 ▼)
  drawStats(s, pv) {
    const st = heroStats(s);
    if (!pv) { UI.text(this, 58, 466, this.statsText(st), 17, '#f4e4c0', { ls: 5 }); return; }
    const nt = heroStats(pv);
    const rows = [['전투력', 'power'], ['공격력', 'atk'], ['방어력', 'def'], ['최대 체력', 'hp'], ['치명타 %', 'crit'], ['치명타 피해 %', 'critDmg']];
    UI.text(this, 58, 466, '장착하면', 16, '#7ae0ff', { bold: true, st: 3 });
    rows.forEach(([ko, k], i) => {
      const y = 496 + i * 28, a = st[k] || 0, b = nt[k] || 0, d = Math.round((b - a) * 10) / 10;
      UI.fit(UI.text(this, 58, y, ko, 17, '#d8c8b0', { st: 3 }).setOrigin(0, 0.5), 108);
      UI.text(this, 210, y, `${a}`, 17, '#f4e4c0', { st: 3 }).setOrigin(1, 0.5);
      UI.text(this, 222, y, '→', 16, '#a89880', { st: 3 }).setOrigin(0, 0.5);
      UI.text(this, 300, y, `${b}`, 17, d > 0 ? '#9af07a' : d < 0 ? '#ff9a8a' : '#f4e4c0', { bold: true, st: 3 }).setOrigin(1, 0.5);
      if (d) UI.text(this, 310, y, `${d > 0 ? '▲' : '▼'}${Math.abs(d)}`, 15, d > 0 ? '#9af07a' : '#ff9a8a', { bold: true, st: 3 }).setOrigin(0, 0.5);
    });
  }
  update(t, dt) { if (this.doll && this.doll.rig && this.doll.rig.c && this.doll.rig.c.active) this.doll.draw(dt, false); }
  targetSlot(it) {
    const s = Save.data;
    if (it.cls !== 'acc') return it.slot;
    if (!s.eq.acc1) return 'acc1';
    if (!s.eq.acc2) return 'acc2';
    const a = itemById(s, s.eq.acc1), b = itemById(s, s.eq.acc2);
    return (a.rar + a.plus * 0.1) <= (b.rar + b.plus * 0.1) ? 'acc1' : 'acc2';
  }
  powerDiff(it, slot) {
    const s = Save.data, before = heroStats(s).power, keep = s.eq[slot];
    s.eq[slot] = it.id; const after = heroStats(s).power;
    if (keep) s.eq[slot] = keep; else delete s.eq[slot];
    const d = after - before;
    return (d >= 0 ? '+' : '') + d;
  }
}

// ---------------- 대장간 (타벨) ----------------
class Smithy extends MenuBase {
  constructor() { super('smithy'); }
  create() { this.draw(); }
  draw() {
    const s = Save.data;
    this.frame('대장간 · 타벨');
    // 🆕 탭: 장비 손질 / 보스 전리품
    const tab = this.tab || 'gear';
    // ✏️ 2026-11-26 탭 그림 (UI.tab)
    UI.tab(this, 430, 66, '장비 손질', tab === 'gear', () => { this.tab = 'gear'; this.draw(); }, { w: 150 });
    UI.tab(this, 590, 66, '보스 전리품', tab === 'trophy', () => { this.tab = 'trophy'; this.sel = null; this.draw(); }, { w: 160 });
    UI.tab(this, 735, 66, '조합', tab === 'fuse', () => { this.tab = 'fuse'; this.sel = null; this.draw(); }, { w: 120 });
    UI.tab(this, 870, 66, '달의 무기', tab === 'moon', () => { this.tab = 'moon'; this.sel = null; this.draw(); }, { w: 140 });   // 🆕 2026-11-25
    if (tab === 'moon' && typeof MoonW !== 'undefined') return MoonW.drawForge(this);
    if (tab === 'trophy') return this.drawTrophy();
    if (tab === 'fuse') return this.drawFuse();
    const mats = Object.entries(MATS).map(([k, n]) => `${n} ${s.mats[k] || 0}`).join('   ');
    UI.fit(UI.text(this, 70, 96, mats, 19, '#d8c8ff'), 470, 0.35);
    UI.button(this, 620, 106, '마석 바꾸기', () => MatEx.open(this), { w: 140, h: 34, size: 15, col: 0x4a3a6a });   // 🆕 2026-11-28
    const eqIds = [...wornIds(s)];   // ✏️ 2026-11-28 다른 직업이 낀 장비도 「E」·분해 막기
    const items = [...s.bag].sort((a, b) => (eqIds.includes(b.id) - eqIds.includes(a.id)) || b.rar - a.rar || b.id - a.id);
    const per = 30, pages = Math.max(1, Math.ceil(items.length / per));
    this.page = Math.min(this.page, pages - 1);
    items.slice(this.page * per, this.page * per + per).forEach((it, i) => {
      const x = 100 + (i % 6) * 96, y = 180 + Math.floor(i / 6) * 96;
      const c = UI.itemSlot(this, x, y, it, 82, () => { this.sel = it; this.draw(); });
      if (eqIds.includes(it.id)) c.add(UI.text(this, -36, 26, 'E', 16, '#ffe27a', { bold: true }));
      if (this.sel === it) c.add(this.add.rectangle(0, 0, 88, 88).setStrokeStyle(3, 0xffffff));
    });
    if (pages > 1) {
      UI.button(this, 240, 660, '◀', () => { this.page = (this.page + pages - 1) % pages; this.draw(); }, { w: 70, h: 44, size: 22, col: 0x3a2a1a });
      UI.text(this, 330, 660, `${this.page + 1}/${pages}`, 20, '#fff').setOrigin(0.5);
      UI.button(this, 420, 660, '▶', () => { this.page = (this.page + 1) % pages; this.draw(); }, { w: 70, h: 44, size: 22, col: 0x3a2a1a });
    }
    UI.button(this, 575, 660, '일반 모두 분해', () => {   // ✏️ 고급은 조합 재료라 남긴다 · 잠근 장비 제외   // ✏️ 2026-12-05 판매 버튼 자리 (300 → 210)
      let n = 0;
      for (const it of [...s.bag]) if (it.rar === 0 && !eqIds.includes(it.id) && !it.lock && !it.story && dismantle(s, it)) n++;
      UI.toast(this, n ? tf('{0}개를 분해했어요', n) : '분해할 장비가 없어요'); this.sel = null; Save.write(); this.draw();
    }, { w: 210, h: 50, size: 20, col: 0x4a2a14 });
    // 🆕 2026-12-05 일반 모두 판매 (상점 값의 1/5)
    UI.button(this, 800, 660, '일반 모두 판매', () => {
      let n = 0, g = 0;
      for (const it of [...s.bag]) if (it.rar === 0 && !eqIds.includes(it.id) && !it.lock && !it.story) { const r = sellItem(s, it); if (r) { n++; g += r; } }
      if (n) SFX.coin();
      UI.toast(this, n ? tf('{0}개를 팔았어요 · 금화 +{1}', n, g) : '팔 장비가 없어요', n ? '#ffd34d' : undefined); this.sel = null; Save.write(); this.draw();
    }, { w: 210, h: 50, size: 20, col: 0x4a3a14 });
    UI.panel(this, 700, 110, 520, 520, { alpha: 0.6, line: 0x7a5a30 });
    const it = this.sel && s.bag.includes(this.sel) ? this.sel : null;
    if (!it) { UI.fit(UI.text(this, 960, 360, '손볼 장비를 고르게.\n강화는 실패해도 부서지지 않아.', 22, '#c8b8a0', { align: 'center' }).setOrigin(0.5), 470, 0.5); return; }   // ✏️ 2026-11-28 다국어
    let { y, objs } = this.itemDetail(it, 728, 130, 462);   // ✏️ 2026-11-26 그림 칸 테두리 안쪽으로
    // ✏️ 2026-11-26 옵션 3개짜리(신화 등)는 재설정 줄이 칸 아래로 나갔다 → 아래 줄 자리를 먼저 잡고, 모자라면 위 설명을 줄인다
    const rowsH = it.aff.length ? 96 + (it.aff.length - 1) * 42 + 24 : 70, lim = Math.min(612 - rowsH - 10, 450);   // ✏️ 2026-12-05 오른쪽 아래 판매·분해 두 버튼 자리 (강화 버튼이 내려와 겹치지 않게)
    if (y > lim) { const k = (lim - 130) / (y - 130); for (const o of objs) { o.setScale(k); o.y = 130 + (o.y - 130) * k; } y = lim; }
    // 강화
    const c = enhanceCost(it, Save.data), rate = enhanceRate(it);
    const yy = Math.min(Math.max(y + 10, 380), lim + 10);
    if (it.plus < 10) {
      UI.text(this, 720, yy, tf('강화 +{0} → +{1}   성공 {2}%\n비용: 금화 {3}, {4} {5}', it.plus, it.plus + 1, rate, c.gold, MATS[c.mat], c.cnt), 19, '#fff');
      UI.button(this, 1110, yy + 26, '강화', () => {
        const lack = lackMsg(s, c.gold, [[c.mat, c.cnt]]);   // ✏️ 2026-11-28 무엇이 모자란지 정확히
        if (lack && it.plus < 10) return UI.toast(this, lack, '#ff9a8a');
        const r = tryEnhance(s, it);
        UI.toast(this, { ok: tf('강화 성공! +{0}', it.plus), fail: '강화 실패… (장비는 무사해요)', cost: '재료가 모자라요', max: '최대 강화' }[r], r === 'ok' ? '#ffe27a' : '#ff9a8a');
        if (r === 'ok') this.cameras.main.flash(160, 255, 230, 160); else if (r === 'fail') this.cameras.main.shake(160, 0.004);
        if (r === 'ok') SFX.parry(); else SFX.guard();
        if (r === 'ok' && it.plus >= 10) { Codex.init(s); s.stats.enh10++; Codex.check(s).forEach(x => UI.toast(this, tf('업적 달성! 「{0}」', x.ko), '#ffe27a', 600)); }
        Save.write(); this.draw();
      }, { w: 150, h: 52, size: 22 });
    } else UI.text(this, 720, yy, '최대 강화 (+10)', 20, '#ffe27a');
    // 옵션 재설정
    const rc = rerollCost(it, Save.data);
    it.aff.forEach((a, k) => {
      UI.button(this, 790, yy + 106 + k * 42, '재설정', () => {
        if (reroll(s, it, k)) { UI.toast(this, tf('새 옵션: {0}', affText(it.aff[k])), '#9ae0ff'); SFX.coin(); } else UI.toast(this, lackMsg(s, rc.gold, [[rc.mat, rc.cnt]]) || '재료가 모자라요', '#ff9a8a');
        Save.write(); this.draw();
      }, { w: 120, h: 40, size: 17, col: 0x2a3a5a });
      UI.fitBox(UI.text(this, 860, yy + 106 + k * 42, affText(a), 16, '#9ae0ff', { wrap: 170, ls: 2 }).setOrigin(0, 0.5), 40, 0.5);   // ✏️ 2026-11-28 다국어: 두 줄까지   // ✏️ 2026-11-22 안내 줄과 겹치지 않게 아래로
    });
    if (it.aff.length) UI.fit(UI.text(this, 720, yy + 62, tf('옵션 하나 재설정: 금화 {0}, {1} {2}', rc.gold, MATS[rc.mat], rc.cnt), 16, '#c8b8a0'), 476, 0.45);   // ✏️ 2026-11-28 다국어
    // 분해 · 🆕 2026-12-05 판매 (분해 위)
    if (it.story) UI.text(this, 1110, 570, '이야기 장비는\n팔거나 분해할 수 없어요', 15, '#c8b8a0', { align: 'center' }).setOrigin(0.5);
    else if (!eqIds.includes(it.id) && !it.lock) UI.button(this, 1110, 538, tf('판매 · 금화 {0}', sellPrice(it, s)), () => {
      const g = sellItem(s, it);
      if (g) { UI.toast(this, tf('금화 +{0}', g), '#ffd34d'); SFX.coin(); }
      this.sel = null; Save.write(); this.draw();
    }, { w: 150, h: 44, size: 17, col: 0x4a3a14 });
    if (!it.story && !eqIds.includes(it.id) && !it.lock) UI.button(this, 1110, 590, '분해', () => {
      const r = dismantle(s, it);
      if (r) { UI.toast(this, `${MATS[r.m]} +${r.n}`, '#d8c8ff'); SFX.brk(640); }
      this.sel = null; Save.write(); this.draw();
    }, { w: 150, h: 50, size: 22, col: 0x5a2a2a });
  }
  // 🆕 조합: 같은 등급 2개 → 한 단계 위
  drawFuse() {
    const s = Save.data, F = this.fuse = this.fuse || { a: null, b: null };
    if (F.a && !s.bag.includes(F.a)) F.a = null; if (F.b && !s.bag.includes(F.b)) F.b = null;
    // ✏️ 2026-11-28 마석을 넣어 확률을 올리므로 마석 네 가지를 모두 보여 준다 (금화는 위 오른쪽)
    UI.fit(UI.text(this, 70, 96, Object.entries(MATS).map(([k, n]) => `${n} ${s.mats[k] || 0}`).join('   '), 19, '#d8c8ff'), 470, 0.35);
    UI.button(this, 620, 106, '마석 바꾸기', () => MatEx.open(this), { w: 140, h: 34, size: 15, col: 0x4a3a6a });
    UI.text(this, 70, 124, '같은 등급 장비 2개를 고르게. 장착 중·잠근 장비·보스 장신구는 못 써.', 15, '#8f8070');
    const items = s.bag.filter(it => canFuse(s, it)).sort((x, y) => y.rar - x.rar || y.tier - x.tier || y.id - x.id);
    const per = 30, pages = Math.max(1, Math.ceil(items.length / per));
    this.fpage = Math.min(this.fpage || 0, pages - 1);
    items.slice(this.fpage * per, this.fpage * per + per).forEach((it, i) => {
      const x = 100 + (i % 6) * 96, y = 196 + Math.floor(i / 6) * 96;
      const c = UI.itemSlot(this, x, y, it, 82, () => {
        if (F.a === it) { F.a = F.b; F.b = null; } else if (F.b === it) F.b = null;
        else if (!F.a) F.a = it;
        else if (it.rar !== F.a.rar) return UI.toast(this, '같은 등급끼리만 조합할 수 있어요', '#ff9a8a');
        else if (it.story && F.a.story) return UI.toast(this, '이야기 장비끼리는 조합할 수 없어요', '#ff9a8a');
        else F.b = it;
        F.boost = 0; this.draw();
      });
      if (it === F.a || it === F.b) c.add(this.add.rectangle(0, 0, 88, 88).setStrokeStyle(3, 0xffffff));
      if (F.a && !F.b && it !== F.a && it.rar !== F.a.rar) c.setAlpha(0.35);
    });
    if (!items.length) UI.text(this, 330, 360, '조합할 수 있는 장비가 없어요', 20, '#8a7a68').setOrigin(0.5);
    if (pages > 1) {
      UI.button(this, 240, 660, '◀', () => { this.fpage = (this.fpage + pages - 1) % pages; this.draw(); }, { w: 70, h: 44, size: 22, col: 0x3a2a1a });
      UI.text(this, 330, 660, `${this.fpage + 1}/${pages}`, 20, '#fff').setOrigin(0.5);
      UI.button(this, 420, 660, '▶', () => { this.fpage = (this.fpage + 1) % pages; this.draw(); }, { w: 70, h: 44, size: 22, col: 0x3a2a1a });
    }
    // 오른쪽: 재료 두 칸 → 결과
    UI.panel(this, 700, 110, 520, 560, { alpha: 0.6, line: 0x7a5a30 });
    UI.itemSlot(this, 790, 220, F.a, 96); UI.text(this, 862, 220, '+', 40, '#ffe7a8', { bold: true }).setOrigin(0.5);
    UI.itemSlot(this, 934, 220, F.b, 96); UI.text(this, 1012, 220, '→', 40, '#ffe7a8', { bold: true }).setOrigin(0.5);
    const rar = F.a ? F.a.rar : null, next = rar != null ? rar + 1 : null;
    const g = this.add.graphics(); g.fillStyle(0x0e0805, 0.9).fillRoundedRect(1092 - 48, 172, 96, 96, 10); g.lineStyle(3, next != null ? RARITY[next].hex : 0x5a4030).strokeRoundedRect(1092 - 48, 172, 96, 96, 10);
    // ✏️ 2026-11-22 결과 칸에 '나올 부위'를 미리 보여 준다: 같은 부위면 그 부위, 다르면 둘 중 하나
    const outs = F.b ? fuseOutcomes(F.a, F.b) : [];
    outs.forEach((o, i) => {
      const ix = 1092 + (outs.length > 1 ? (i ? 20 : -20) : 0), im = UI.img(this, ix, 220 + (outs.length > 1 ? (i ? 14 : -14) : 0), UI.itemIcon(o.it));
      if (im) im.setScale((outs.length > 1 ? 56 : 80) / Math.max(im.width, im.height)).setAlpha(0.42);
    });
    UI.text(this, 1092, 220, next != null ? '?' : '', 40, next != null ? RARITY[next].col : '#8a7a68', { bold: true, st: 6 }).setOrigin(0.5);
    UI.text(this, 790, 280, '재료 1', 14, '#c8b8a0').setOrigin(0.5, 0); UI.text(this, 934, 280, '재료 2', 14, '#c8b8a0').setOrigin(0.5, 0);
    if (next != null) UI.text(this, 1092, 280, RARITY[next].ko + (outs.length ? ' ' + outs.map(o => o.ko).join('/') : ''), 16, RARITY[next].col, { bold: true }).setOrigin(0.5, 0);
    if (rar != null) {
      const f = fuseInfo(s, rar, F.boost || 0); F.boost = f.steps;
      const extra = [f.pity ? tf('실패 보정 +{0}%p', f.pity) : '', f.boostAdd ? tf('마석 +{0}%p', f.boostAdd) : ''].filter(Boolean).join(' · ');
      UI.fit(UI.text(this, 724, 320, tf('{0} + {1} → {2}   성공 {3}%', RARITY[rar].ko, RARITY[rar].ko, RARITY[next].ko, f.rate), 22, '#fff', { bold: true }), 476, 0.5);   // ✏️ 2026-11-28 다국어
      if (extra) UI.text(this, 724, 352, extra, 16, '#9ae07a');
      const risk = fuseStoryRisk(F.a, F.b);
      let loseTxt = { none: '실패해도 잃는 것이 없어요', one: '실패하면 재료 2가 사라져요 (재료 1은 남아요)', both: '실패하면 재료 둘 다 사라져요 (마석 조금 돌려받음)' }[f.lose];
      if (risk && f.lose !== 'none') loseTxt = risk.drop ? tf('실패하면 다른 재료는 사라지고 「{0}」은 {1}(으)로 내려가요 (처음 받은 등급 아래로는 안 내려가요)', risk.item.name, RARITY[risk.item.rar - 1].ko) : tf('실패하면 다른 재료만 사라지고 「{0}」은 그대로예요', risk.item.name);
      const lt = UI.text(this, 724, 380, loseTxt, 16, f.lose === 'none' ? '#c8b8a0' : '#ff9a8a', { wrap: 480 });
      const cy = 380 + Math.round(lt.height) + 8;   // ✏️ 안내가 여러 줄이면 아래 줄을 민다
      UI.text(this, 724, cy, tf('비용: 금화 {0}{1}', f.gold, f.abyss ? ` · ${MATS.abyss} ${f.abyss}` : ''), 18, '#ffd34d');
      const partTxt = !F.b ? '재료 2를 고르면 나올 부위가 보여요' : outs.length === 1 ? tf('나오는 부위: {0}{1}', outs[0].ko, risk ? tf(' (「{0}」이 자라요)', risk.item.name) : '') : tf('나오는 부위: {0} 또는 {1} (반반)', outs[0].ko, outs[1].ko);
      UI.text(this, 724, cy + 28, partTxt, 17, '#ffe7a8', { bold: true });
      UI.fit(UI.text(this, 724, cy + 54, '단계는 높은 쪽 · 강화는 높은 쪽의 절반 · 옵션은 새로', 14, '#8f8070'), 476, 0.5);
      // 🆕 2026-11-28 마석 넣기 (− / +): 높은 등급일수록 많이 들고 조금 오른다 · 최대치 있음
      if (F.b && f.boost && f.base + f.pity < 100) {
        const B = f.boost, need = (f.steps + 1) * B.per;
        UI.button(this, 752, 540, '−', () => { F.boost = Math.max(0, f.steps - 1); this.draw(); }, { w: 52, h: 48, size: 26, col: 0x3a2a1a });
        UI.button(this, 968, 540, '+', () => {
          if (f.steps >= f.stepsMax) return UI.toast(this, tf('최대 +{0}%p까지 올릴 수 있어요', Math.min(B.max, f.stepsMax * B.add)), '#ff9a8a');
          if ((s.mats[B.mat] || 0) < need) return UI.toast(this, lackMsg(s, 0, [[B.mat, need]]), '#ff9a8a');
          F.boost = f.steps + 1; SFX.ui && SFX.ui('ui_equip'); this.draw();
        }, { w: 52, h: 48, size: 26, col: 0x4a3a6a });
        UI.fit(UI.text(this, 860, 528, tf('마석 넣기 +{0}%p', f.boostAdd), 18, f.boostAdd ? '#9ae07a' : '#fff', { bold: true }).setOrigin(0.5), 150);
        UI.fit(UI.text(this, 860, 554, tf('{0} {1}개 · 최대 +{2}%p', MATS[B.mat], f.boostCnt, B.max), 13, '#c8b8ff').setOrigin(0.5), 150, 0.5);
      }
      if (F.b) UI.button(this, 1110, 540, '조합', () => {
        const f2 = fuseInfo(s, rar, F.boost || 0), lack = lackMsg(s, f2.gold, [['abyss', f2.abyss], [f2.boost && f2.boost.mat, f2.boostCnt]]);
        if (lack) return UI.toast(this, lack, '#ff9a8a');
        const r = tryFuse(s, F.a, F.b, F.boost || 0); F.boost = 0;
        if (r.r === 'cost') return UI.toast(this, '금화나 마석이 모자라요', '#ff9a8a');
        if (r.r === 'bad') return UI.toast(this, '조합할 수 없는 장비예요', '#ff9a8a');
        if (r.r === 'twoStory') return UI.toast(this, '이야기 장비끼리는 조합할 수 없어요', '#ff9a8a');
        if (r.r === 'ok') { SFX.parry(); this.cameras.main.flash(200, 255, 230, 160); } else SFX.guard();
        // ✏️ 2026-11-22 결과를 한눈에: 토스트 대신 결과 카드 (닫을 때까지 남는다)
        this.fuseRes = { ...r, mats: [F.a, F.b] };
        this.fuse = { a: null, b: null }; Save.write(); this.draw();
      }, { w: 150, h: 56, size: 24 });
    } else UI.fit(UI.text(this, 960, 400, '왼쪽에서 장비를 골라 주게.\n같은 등급 두 개면 한 단계 위를 노려 보지.', 19, '#c8b8a0', { align: 'center' }).setOrigin(0.5), 440);
    // 확률표 (늘 공개)
    UI.text(this, 728, 578, '조합 확률', 16, '#ffe7a8', { bold: true });
    UI.fit(UI.text(this, 728, 602, FUSE_RULE.map((R, i) => `${tr(RARITY[i].ko)}→${tr(RARITY[i + 1].ko)} ${R.rate}%`).join(' · '), 14, '#c8b8a0'), 462, 0.5);   // ✏️ 2026-11-26 칸 안쪽으로
    UI.fit(UI.text(this, 728, 622, '실패할 때마다 다음 확률이 조금씩 오르고, 성공하면 처음으로 돌아가요.', 13, '#8f8070'), 462, 0.5);
    if (this.fuseRes) this.drawFuseResult(this.fuseRes);
  }
  // 🆕 2026-11-22 조합 결과 카드: 성공이면 새 장비 전체 정보, 실패면 무엇을 잃고 무엇이 남았는지
  drawFuseResult(r) {
    const close = () => { this.fuseRes = null; this.draw(); };
    UI.blocker(this, 0.72).on('pointerup', close);
    const x0 = W / 2 - 330, y0 = 120, w = 660, h = 480, ok = r.r === 'ok';
    UI.panel(this, x0, y0, w, h, { alpha: 0.98, line: ok ? RARITY[r.it.rar].hex : 0x8a3a3a });
    this.add.zone(x0, y0, w, h).setOrigin(0).setInteractive();   // 카드 안을 눌러도 닫히지 않게
    UI.text(this, W / 2, y0 + 36, ok ? '조합 성공!' : '조합 실패…', 34, ok ? '#ffe27a' : '#ff9a8a', { bold: true, serif: true, st: 6 }).setOrigin(0.5);
    if (ok) {
      const it = r.it, cx = x0 + 120, cy = y0 + 170;
      const glow = this.add.circle(cx, cy, 86, RARITY[it.rar].hex, 0.28).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: glow, scale: 1.15, alpha: 0.12, yoyo: true, repeat: -1, duration: 700 });
      UI.itemSlot(this, cx, cy, it, 132);
      UI.text(this, cx, cy + 82, '재료', 14, '#8f8070').setOrigin(0.5, 0);
      r.mats.forEach((m, i) => { const sl = UI.itemSlot(this, cx - 30 + i * 60, cy + 132, m, 52); sl.setAlpha(0.6); });
      this.itemDetail(it, x0 + 230, y0 + 84, 400);
    } else {
      let y = y0 + 90;
      const row = (it, label, col) => {
        UI.itemSlot(this, x0 + 90, y + 44, it, 80);
        UI.text(this, x0 + 150, y + 16, itemLabel(it), 21, RARITY[it.rar].col, { bold: true, wrap: 460 });
        UI.text(this, x0 + 150, y + 50, label, 17, col, { wrap: 460 });
        y += 100;
      };
      const kept = r.mats.filter(m => !r.lost.includes(m));
      for (const m of r.lost) {
        row(m, '사라졌어요', '#ff9a8a');
        const g = this.add.graphics().lineStyle(5, 0xff5a4a, 0.9); g.lineBetween(x0 + 58, y - 88, x0 + 122, y - 24).lineBetween(x0 + 122, y - 88, x0 + 58, y - 24);
      }
      for (const m of kept) row(m, m === r.down ? tf('▼ {0}(으)로 내려갔어요 (처음 받은 등급 아래로는 안 내려가요)', RARITY[m.rar].ko) : '그대로 남았어요', m === r.down ? '#ffb060' : '#9ae07a');
      const ref = Object.entries(r.refund || {}).map(([m, n]) => `${MATS[m]} +${n}`).join(', ');
      if (ref) UI.text(this, W / 2, y + 6, tf('돌려받은 재료: {0}', ref), 18, '#d8c8ff').setOrigin(0.5, 0);
      UI.text(this, W / 2, y0 + h - 104, '다음 조합 확률이 조금 올랐어요', 16, '#9ae07a').setOrigin(0.5);
    }
    UI.button(this, W / 2, y0 + h - 48, '확인', close, { w: 200, h: 56, size: 24 });
  }
  // 🆕 보스 전리품 → 그 보스만의 장신구
  drawTrophy() {
    const s = Save.data; s.trophies = s.trophies || {}; s.crafted = s.crafted || {};
    UI.text(this, 70, 96, Object.entries(MATS).map(([k, n]) => `${n} ${s.mats[k] || 0}`).join('   '), 19, '#d8c8ff');
    // 🆕 1부 13명 / 2부 12명을 나눠 보여 준다
    const all = Object.keys(BOSS_GEAR), p1 = all.filter(id => !(MONDEF[id] || {}).like), p2 = all.filter(id => (MONDEF[id] || {}).like);
    const showP2 = s.ch >= 7 || p2.some(id => id in s.trophies);
    const page = showP2 ? (this.tpage || 0) : 0;
    if (showP2) {
      // ✏️ 2026-11-26 위 탭 줄(조합·달의 무기)과 겹쳐서 둘째 줄로
      UI.tab(this, 650, 104, '1부', page === 0, () => { this.tpage = 0; this.draw(); }, { w: 86, h: 38, size: 17 });
      UI.tab(this, 742, 104, '2부', page === 1, () => { this.tpage = 1; this.draw(); }, { w: 86, h: 38, size: 17 });
    }
    (page ? p2 : p1).forEach((id, i) => {
      const g = BOSS_GEAR[id], gd = BOSS_GIMMICK_DEF[id] || {}, c = bossGearCost(id);
      const col = i % 2, row = Math.floor(i / 2);
      const x0 = 50 + col * 600, y = 158 + row * 78;
      const met = id in s.trophies || s.crafted[id], n = s.trophies[id] || 0;
      const ready = n >= c.trophy && s.gold >= c.gold && (s.mats[c.mat] || 0) >= c.cnt;
      UI.panel(this, x0, y - 36, 585, 73, { alpha: 0.6, line: ready ? 0xffd34d : 0x7a5a30, inner: false });
      const ic = UI.img(this, x0 + 34, y + 1, 'icon/trophy_' + id) || UI.img(this, x0 + 34, y + 1, 'icon/trophy');
      if (ic) { ic.setScale(46 / ic.height); if (!met) ic.setTint(0x202020); }
      if (!met) { UI.text(this, x0 + 66, y - 12, '??? — 아직 쓰러뜨리지 않은 보스', 17, '#8f8070'); return; }
      UI.text(this, x0 + 66, y - 31, `${MONDEF[id].ko} · ${gd.trophy || '전리품'} ×${n}`, 17, n >= c.trophy ? '#ffe7a8' : '#fff', { bold: true });
      UI.text(this, x0 + 66, y - 7, tf('{0}{1} — {2}', g.name, s.crafted[id] ? tf(' ({0}개 만듦)', s.crafted[id]) : '', g.fx), 13, '#ff9ad8', { wrap: 340 });
      UI.text(this, x0 + 478, y, tf('전리품 {0}\n금화 {1}\n{2} {3}', c.trophy, c.gold, MATS[c.mat], c.cnt), 12, '#c8b8a0', { align: 'right' }).setOrigin(1, 0.5);
      UI.button(this, x0 + 532, y + 1, '제작', () => {
        const r = craftBossGear(s, id);
        if (r === 'trophy') return UI.toast(this, tf('전리품이 {0}개 필요해요 — 보스를 한 번 더!', c.trophy), '#ff9a8a');
        if (r === 'cost') return UI.toast(this, lackMsg(s, c.gold, [[c.mat, c.cnt]]) || '금화나 마석이 모자라요', '#ff9a8a');
        SFX.parry(); Save.write();
        UI.toast(this, tf('「{0}」 완성! 가방에서 장착하세요', r.name), '#ffb0ff');
        this.draw();
      }, { w: 92, h: 46, size: 19, col: ready ? 0x8a3a1a : 0x4a2a14 });
    });
    // ✏️ 2026-11-26 무엇을 하는 곳인지 설명: 한 줄 안내 + 「? 도움말」 (처음 들어오면 한 번 저절로 열림)
    UI.text(this, W - 238, 104, '전리품 2개 → 그 보스만의 장신구', 15, '#c8b8a0').setOrigin(1, 0.5);
    UI.button(this, W - 152, 104, '? 도움말', () => this.trophyHelp(), { w: 150, h: 38, size: 17, col: 0x2a3a5a });
    if (!(s.seen && s.seen.trophyHelp)) { s.seen = s.seen || {}; s.seen.trophyHelp = true; Save.write(); this.trophyHelp(); }
  }
  // 🆕 2026-11-26 보스 전리품 도움말 창
  trophyHelp() {
    const c = this.add.container(0, 0).setDepth(500);
    c.add(UI.blocker(this, 0.7));
    const PW = 640, PH = 460, px = W / 2 - PW / 2, py = H / 2 - PH / 2;
    c.add(UI.panel(this, px, py, PW, PH, { alpha: 0.97 }));
    c.add(UI.text(this, W / 2, py + 50, '보스 전리품 · 보스 장신구', 28, '#ffe7a8', { serif: true, bold: true, st: 6 }).setOrigin(0.5));
    const rows = [
      ['⚔', '보스를 쓰러뜨리면 그 보스의 전리품이 여기에 쌓여요', '한 번에 1개 · 영웅 난이도 2개 · 전설 난이도 3개'],
      ['🔨', '전리품 2개 + 금화 + 마석으로 「제작」', '그 보스만의 전설 반지·목걸이가 가방에 들어와요'],
      ['✦', '일반 장비에는 없는 특수 능력이 붙어요', '같은 장신구를 여러 개 만들 수도 있어요 (조합 재료로는 못 써요)'],
      ['▣', '재료가 다 모인 줄은 금색 테두리로 빛나요', '필요한 재료는 줄 오른쪽에 적혀 있어요 · 1부 13명 · 2부 12명'],
    ];
    rows.forEach(([ic, a, b], i) => {
      const y = py + 118 + i * 72;
      c.add(UI.text(this, px + 56, y + 6, ic, 26, '#ffd27a', { st: 4 }).setOrigin(0.5));
      c.add(UI.fit(UI.text(this, px + 88, y - 6, a, 19, '#fff4d8', { bold: true, st: 4 }).setOrigin(0, 0.5), PW - 120));
      c.add(UI.fit(UI.text(this, px + 88, y + 20, b, 15, '#c8b8a0', { st: 3 }).setOrigin(0, 0.5), PW - 120));
    });
    c.add(UI.button(this, W / 2, py + PH - 52, '알겠어요', () => c.destroy(), { w: 200, h: 52, size: 22 }));
  }
}

// ---------------- 상점 (행상인) ----------------
class Shop extends MenuBase {
  constructor() { super('shop'); }
  create() {
    const s = Save.data;
    // 장마다 장비 4개를 새로 들여온다
    // ✏️ 2026-11-22 4개 중 3개는 지금 직업 장비(부위가 겹치지 않게), 1개만 자유 (✏️ 2026-11-28 직업 고정 → 지금 직업 장비나 장신구)
    //   직업마다 진열대가 따로 (직업을 바꿔 다시 뽑는 일이 없게)
    if (!s.shop || s.shop.ch !== s.ch || s.shop.v !== 2) s.shop = { ch: s.ch, v: 2, by: {} };
    s.shop.by = s.shop.by || {};
    if (s.shop.by[s.hero]) s.shop.stock = s.shop.by[s.hero];
    else {
      s.shop.stock = s.shop.by[s.hero] = [];
      const parts = Phaser.Utils.Array.Shuffle(['weapon', 'offhand', 'head', 'body', 'acc']);
      for (let i = 0; i < 4; i++) {
        const it = i < 3 ? rollDrop(s, s.ch, 1, false, 0, false, { cls: s.hero, slot: parts[i] }) : rollDrop(s, s.ch, 1);
        s.bag = s.bag.filter(x => x !== it);
        s.shop.stock.push(it);
      }
      Save.write();
    }
    this.draw();
  }
  // ✏️ 2026-11-22 가격 = 그 장 스테이지 한 판 수입(대략 350 × 장 보정) × 등급 배율. 일반 ≈ 1판, 고급 ≈ 3.5판
  stageIncome() { return stageIncome(Save.data.ch); }   // ✏️ 2026-11-22 2부는 실제 수입 표
  price(it) { return shopPrice(it, Save.data); }   // ✏️ 2026-12-05 판매 값(1/5)과 같은 식을 쓰려고 save.js shopPrice로 옮김
  shopTier() { return Math.min(3, Math.floor((Save.data.ch - 1) / 2)); }
  // 늘 파는 장비 미리보기 (가방에 넣지 않는 가짜 아이템)
  preview(slot, rar) {
    const s = Save.data, tier = this.shopTier();
    if (slot === 'ring' || slot === 'amulet') return { cls: 'acc', slot: 'acc', kind: slot, tier, rar, plus: 0, name: DB.accessory[slot][tier], aff: [] };
    return { cls: s.hero, slot, tier, rar, plus: 0, name: DB.gear[s.hero].tiers[slot][tier], aff: [] };
  }
  // 🆕 장비 탭: 늘 파는 일반·고급 + 오늘의 장비
  drawGear() {
    const s = Save.data, cols = ['weapon', 'offhand', 'head', 'body', 'ring', 'amulet'];
    const colKo = { weapon: '무기', offhand: '보조', head: '머리', body: '몸', ring: '반지', amulet: '목걸이' };
    UI.text(this, 70, 100, tf('늘 파는 장비 · {0} T{1}', DB.heroes[s.hero].name, this.shopTier() + 1), 24, '#ffe7a8', { bold: true });
    UI.text(this, 70, 134, '옵션은 살 때 정해져요. 희귀 이상은 드롭과 조합으로만 얻어요.', 15, '#8f8070');
    [0, 1].forEach((rar, r) => {
      const y = 236 + r * 196;
      UI.text(this, 70, y - 14, RARITY[rar].ko, 20, RARITY[rar].col, { bold: true }).setOrigin(0, 0.5);
      cols.forEach((slot, i) => {
        const x = 160 + i * 88, pv = this.preview(slot, rar), p = this.price(pv);
        UI.itemSlot(this, x, y - 14, pv, 72);
        UI.text(this, x, y + 30, colKo[slot], 14, '#c8b8a0').setOrigin(0.5, 0);
        UI.button(this, x, y + 72, `${p}`, () => {
          if (s.gold < p) return UI.toast(this, '금화가 모자라요', '#ff9a8a');
          s.gold -= p;
          const acc = slot === 'ring' || slot === 'amulet';
          const it = makeItem(s, { cls: s.hero, slot: acc ? 'acc' : slot, kind: acc ? slot : undefined, tier: this.shopTier(), rar });
          SFX.coin(); Save.write(); UI.toast(this, tf('「{0}」을 샀어요 · 가방에서 확인', it.name)); this.draw();
        }, { w: 80, h: 40, size: 17 });
      });
    });
    const tdH = UI.fit(UI.text(this, 680, 100, '오늘의 장비', 24, '#ffe7a8', { bold: true }), 220);
    UI.fit(UI.text(this, 692 + tdH.displayWidth, 106, '장마다 새로 들어와요', 15, '#8f8070'), 1210 - 692 - tdH.displayWidth);
    this.drawStock(150);
  }
  draw() {
    const s = Save.data;
    this.frame('포포 상회');
    // ✏️ 2026-11-28 탭: 소모품 / 장비 (완전 유료 → 광고·결제 「특별 상품」 탭은 코드째 뺌)
    if (this.tab === 'special') this.tab = 'goods';
    const tab = this.tab || 'goods';
    UI.tab(this, 420, 66, '소모품', tab === 'goods', () => { this.tab = 'goods'; this.draw(); }, { w: 180 });   // ✏️ 2026-11-28 다국어: 넓게 (제목 ~320 뒤)
    UI.tab(this, 590, 66, '장비', tab === 'gear', () => { this.tab = 'gear'; this.draw(); }, { w: 140 });
    if (tab === 'gear') return this.drawGear();
    // ✏️ 소모품 14종을 2열로. 아이콘을 누르면 벨트 4칸 중 하나로 넣는다 (부활 깃털은 벨트 없이 자동)
    UI.fit(UI.text(this, 70, 96, '소모품', 24, '#ffe7a8', { bold: true }), 112, 0.3);
    const slots = [...beltSlots(s)];
    UI.fit(UI.text(this, 190, 102, '벨트', 17, '#c8b8a0'), 64);
    slots.forEach((k, i) => {
      const x = 260 + i * 62, y = 108;
      UI.panel(this, x - 26, y - 26, 52, 52, { alpha: 0.75, line: i === (s.beltNext || 0) % 4 ? 0xffd34d : 0x7a5a30, inner: false });
      const ic = UI.img(this, x, y, 'icon/' + (BELT[k] ? BELT[k].icon : k)); if (ic) ic.setScale(42 / ic.height);
      // ✏️ 2026-11-28 칸을 눌러 바꿀 칸을 고른다 (전에는 1→2→3→4 차례로만 들어가 원하는 칸을 못 바꿨다)
      this.add.zone(x, y, 56, 56).setInteractive({ useHandCursor: true }).on('pointerdown', () => { s.beltNext = i; this.draw(); });
    });
    UI.fit(UI.text(this, 486, 106, '칸을 고르고 → 아이콘을 누르세요', 13, '#8f8070'), 170, 0.6);
    // ✏️ 2026-11-28 화면 전체를 쓰는 3열 큰 칸 (전에는 왼쪽 절반에 2열로 몰려 있었다). 칸 왼쪽(그림·이름)을 누르면 벨트에 넣는다
    Object.entries(BELT).forEach(([k, b], i) => {
      const col = i % 3, row = Math.floor(i / 3);
      const x0 = 60 + col * 386, y = 190 + row * 94;
      const inBelt = slots.includes(k);
      UI.panel(this, x0, y - 40, 372, 84, { alpha: 0.6, line: inBelt ? 0xffd34d : 0x7a5a30, inner: false });
      const ic = UI.img(this, x0 + 46, y + 2, 'icon/' + b.icon) || UI.img(this, x0 + 46, y + 2, 'icon/' + k);
      if (ic) ic.setScale(64 / ic.height);
      {
        if (k !== 'feather') this.add.zone(x0 + 130, y + 2, 256, 80).setInteractive({ useHandCursor: true }).on('pointerdown', () => {
          const n = (s.beltNext || 0) % 4;
          if (slots[n] === k) return UI.toast(this, '이미 벨트에 있어요');
          const old = slots.indexOf(k); if (old >= 0) slots[old] = slots[n];   // ✏️ 2026-11-28 이미 다른 칸에 있으면 두 칸을 맞바꾼다
          slots[n] = k; s.beltSlots = slots;
          SFX.ui && SFX.ui('ui_equip'); Save.write(); UI.toast(this, tf('벨트 {0}번 칸에 「{1}」', n + 1, b.ko)); this.draw();
        });
      }
      UI.fit(UI.text(this, x0 + 92, y - 16, `${b.ko} ×${s.belt[k] || 0}`, 20, '#fff', { bold: true }).setOrigin(0, 0.5), 168);
      UI.fit(UI.text(this, x0 + 92, y + 16, b.fx, 15, '#c8b8a0').setOrigin(0, 0.5), 168, 0.5);
      const bp = beltPrice(k, s);   // ✏️ 2026-11-22 장에 따라 오른다
      UI.button(this, x0 + 316, y + 2, `${bp}`, () => {
        if (s.gold < bp) return UI.toast(this, '금화가 모자라요', '#ff9a8a');
        if (k === 'feather' && (s.belt.feather || 0) >= 3) return UI.toast(this, '부활 깃털은 3개까지', '#ff9a8a');
        if ((s.belt[k] || 0) >= 9) return UI.toast(this, '9개까지 가질 수 있어요', '#ff9a8a');
        s.gold -= bp; s.belt[k] = (s.belt[k] || 0) + 1; SFX.coin(); Save.write(); this.draw();
      }, { w: 92, h: 54, size: 20 });
    });
  }
  drawStock(top) {
    const s = Save.data;
    s.shop.stock.forEach((it, i) => {
      const y = top + 50 + i * 118;
      UI.panel(this, 670, y - 50, 540, 104, { alpha: 0.6, line: 0x7a5a30, inner: false });
      // ✏️ 2026-11-22 다른 직업 장비는 흐리게 + 빨간 꼬리표 (지금 직업으로는 장착 못 함)
      const other = it.cls !== 'acc' && it.cls !== s.hero;
      const slotC = UI.itemSlot(this, 726, y + 2, it, 84); if (other) slotC.setAlpha(0.55);
      UI.fit(UI.text(this, 780, y - 40, itemLabel(it), 21, RARITY[it.rar].col, { bold: true }), 300, 0.45);   // ✏️ 2026-11-28 다국어
      const owner = it.cls === 'acc' ? '공용 장신구' : `${DB.heroes[it.cls].name} ${SLOT_KO[it.slot]}`;
      const ot = UI.text(this, 780, y - 10, `${owner} · ${it.slot === 'weapon' ? '공격' : '방어'} +${itemPower(it)}`, 17, other ? '#ff9a8a' : '#c8b8a0');
      if (other) {
        const tx = 780 + Math.round(ot.width) + 10, tag = this.add.graphics();
        tag.fillStyle(0x8a2a2a, 1).fillRoundedRect(tx, y - 21, 84, 22, 6);
        UI.text(this, tx + 42, y - 10, '다른 직업', 14, '#fff', { bold: true }).setOrigin(0.5);
      }
      UI.fit(UI.text(this, 780, y + 14, it.aff.map(affText).join(', '), 15, '#9ae0ff'), 270, 0.32);   // ✏️ 2026-11-26 한 줄로 맞춤
      const p = this.price(it);
      UI.button(this, 1140, y + 2, tf('{0}금', p), () => {
        if (s.gold < p) return UI.toast(this, '금화가 모자라요', '#ff9a8a');
        s.gold -= p; s.bag.push(it); s.shop.stock.splice(i, 1); SFX.coin(); Save.write(); UI.toast(this, tf('「{0}」을 샀어요', it.name)); this.draw();
      }, { w: 120, h: 48, size: 20 });
    });
    if (!s.shop.stock.length) UI.text(this, 940, top + 150, '다 팔렸소! 다음 장에서 또 보세.', 22, '#c8b8a0').setOrigin(0.5);
  }
}

// ---------------- 마법 천막 (스킬) ----------------
class Skills extends MenuBase {
  constructor() { super('skills'); }
  create() { this.draw(); }
  draw() {
    const s = Save.data, sk = DB.skills[s.hero];
    this.frame('마법 천막 · 스킬');
    UI.fit(UI.text(this, 400, 66, tf('스킬 포인트 {0}', s.sp), 24, '#9ae0ff', { bold: true }).setOrigin(0, 0.5), 170, 0.45);   // ✏️ 2026-11-28 다국어
    // ✏️ 2026-11-22 포인트가 드물다: 다음 포인트 레벨과 전체 개수를 보여 준다
    const nx = spNextLv(s.lv);
    UI.text(this, 580, 66, tf('{0} · 레벨로 최대 {1}개 + 스킬의 서 {2}권', nx ? tf('다음 포인트 Lv.{0}', nx) : '레벨 포인트를 모두 받았어요', spTotal(LV_CAP), Object.keys(SKILL_BOOK_STAGES).length), 16, '#c8b8a0').setOrigin(0, 0.5);
    UI.fit(this.children.list[this.children.list.length - 1], 380);   // ✏️ 2026-11-28 다국어: 금화 글자와 안 겹치게
    if (s.spNotice) { delete s.spNotice; Save.write(); this.time.delayedCall(200, () => UI.toast(this, '스킬 포인트 기준이 바뀌어 스킬을 초기화했어요. 포인트를 다시 나눠 주세요', '#9ae0ff', 600)); }
    sk.branches.forEach((b, bi) => {
      const x = 130 + bi * 210;
      UI.fit(UI.text(this, x, 110, b, 24, '#ffe7a8', { bold: true }).setOrigin(0.5), 150, 0.4);
      for (let r = 0; r < 5; r++) {
        const i = bi * 5 + r, info = sk.list[i];
        const learned = !!s.skills[i], avail = r === 0 || s.skills[i - 1];
        const y = 170 + r * 100;
        const c = this.add.container(x, y);
        const g = this.add.graphics();
        g.fillStyle(learned ? 0x3a2a10 : 0x140c08, 1).fillRoundedRect(-40, -40, 80, 80, 12);
        g.lineStyle(learned ? 4 : 2, learned ? 0xffd34d : avail ? 0x8a7a68 : 0x3a3028).strokeRoundedRect(-40, -40, 80, 80, 12);
        c.add(g);
        const ic = UI.img(this, 0, 0, `icon/skill_${s.hero}_${i}`);
        if (ic) { ic.setScale(70 / ic.height); if (!learned) ic.setTint(avail ? 0x9a9a9a : 0x404040); c.add(ic); }
        c.add(UI.fit(UI.text(this, 0, 44, info.name, 15, learned ? '#ffe7a8' : '#a89a88', { align: 'center' }).setOrigin(0.5, 0), 150, 0.4));
        if (this.sel === i) c.add(this.add.rectangle(0, 0, 88, 88).setStrokeStyle(3, 0xffffff));
        if (r < 4) { const ln = this.add.rectangle(x, y + 60, 4, 16, s.skills[i] ? 0xffd34d : 0x3a3028); ln.setDepth(-1); }
        c.setSize(80, 80).setInteractive({ useHandCursor: true }).on('pointerup', () => { this.sel = i; SFX.go(); this.draw(); });
      }
    });
    // 각성기
    const aw = sk.list[15];
    UI.text(this, 740, 110, '각성기', 24, '#ffe7a8', { bold: true }).setOrigin(0.5);
    const ai = UI.img(this, 740, 180, `icon/skill_${s.hero}_15`); if (ai) ai.setScale(80 / ai.height);
    UI.fit(UI.text(this, 740, 232, aw.name, 18, '#ffd34d').setOrigin(0.5, 0), 200, 0.45);
    // 장착한 액티브
    UI.text(this, 740, 300, '스킬 버튼 2칸', 20, '#ffe7a8', { bold: true }).setOrigin(0.5);
    s.active.forEach((a, k) => {
      const x = 690 + k * 100;
      UI.panel(this, x - 40, 330, 80, 80, { alpha: 0.8, inner: false, r: 10 });
      if (a !== null && a !== undefined) { const im = UI.img(this, x, 370, `icon/skill_${s.hero}_${a}`); if (im) im.setScale(70 / im.height); }
      UI.text(this, x, 418, tf('스킬 {0}', k + 1), 16, '#c8b8a0').setOrigin(0.5, 0);
    });
    // 고른 스킬 설명
    UI.panel(this, 850, 110, 380, 440, { alpha: 0.6, line: 0x7a5a30 });
    if (this.sel !== null && this.sel !== undefined) {
      const i = this.sel, info = sk.list[i], learned = !!s.skills[i];
      const r = i % 5, avail = r === 0 || s.skills[i - 1];
      UI.fit(UI.text(this, 870, 128, info.name, 26, '#ffe7a8', { bold: true }), 316, 0.42);
      UI.text(this, 870, 166, `${sk.branches[Math.floor(i / 5)]} · ${info.kind}`, 17, '#c8b8a0');
      const fxT = UI.text(this, 870, 200, info.fx, 20, '#fff', { wrap: 340 });
      const num = info.kind === '액티브' ? skillNumbers(info.name) : '';   // 🆕 2026-11-22 재사용·피해 숫자
      if (num) UI.text(this, 870, 200 + Math.round(fxT.height) + 14, num, 17, '#9ae0ff', { wrap: 340 });
      if (!learned) UI.button(this, 1040, 470, avail ? '배우기 (SP 1)' : '앞 단계 먼저', () => {
        if (!avail || s.sp < 1) return UI.toast(this, s.sp < 1 ? '스킬 포인트가 없어요' : '앞 단계를 먼저 배워요', '#ff9a8a');
        s.sp--; s.skills[i] = true; SFX.heal(); Save.write(); this.draw();
      }, { w: 260, h: 56, size: 22, disabled: !avail || s.sp < 1 });
      else if (info.kind === '액티브') {
        [0, 1].forEach(k => UI.button(this, 960 + k * 150, 470, tf('{0}번에 장착', k + 1), () => {
          // 🆕 2026-12-05 빠른 기술은 두 칸 중 한 칸만 (둘 다 끼우면 쉬지 않고 쓸 수 있었다)
          const o = s.active[1 - k];
          if (skillTier(info.name) === 'q' && o !== null && o !== undefined && o !== i && sk.list[o] && skillTier(sk.list[o].name) === 'q') return UI.toast(this, '빠른 기술은 두 칸 중 한 칸에만 끼울 수 있어요', '#ff9a8a');
          s.active = s.active.map(a => (a === i ? null : a)); s.active[k] = i; Save.write(); this.draw();
        }, { w: 140, h: 52, size: 19 }));
      } else UI.text(this, 870, 460, '배운 패시브는 바로 적용돼요', 18, '#9ae07a');
      // 🆕 2026-11-22 갈래 맨 끝에 배운 스킬 하나만 되돌리기 (반값)
      const tail = learned && (r === 4 || !s.skills[i + 1]);
      if (tail) {
        const oc = refundOneCost(s);
        UI.button(this, 1040, 520, tf('이것만 되돌리기 {0}금', oc), () => {
          if (s.gold < oc) return UI.toast(this, '금화가 모자라요', '#ff9a8a');
          s.gold -= oc; delete s.skills[i]; s.sp++; s.active = s.active.map(a => (a === i ? null : a)); SFX.go(); Save.write(); this.draw();
        }, { w: 260, h: 40, size: 17, col: 0x3a2a1a });
      }
    } else UI.text(this, 1040, 330, '스킬을 누르면\n설명이 보여요', 22, '#8a7a68', { align: 'center' }).setOrigin(0.5);
    // 초기화
    // ✏️ 2026-11-22 포인트는 전부 돌려준다. 직업마다 첫 1번 무료, 그 뒤로는 그 장 한 판 값
    const cost = respecCost(s);
    UI.button(this, 1040, 610, cost ? tf('전체 초기화 {0}금', cost) : '전체 초기화 (첫 1번 무료)', () => {
      const n = Object.keys(s.skills).length;
      if (!n) return UI.toast(this, '배운 스킬이 없어요', '#c8b8a0');
      if (s.gold < cost) return UI.toast(this, '금화가 모자라요', '#ff9a8a');
      s.gold -= cost; s.respecUsed = s.respecUsed || {}; s.respecUsed[s.hero] = true;
      s.sp += n; s.skills = {}; s.active = [null, null]; Save.write(); this.draw();
    }, { w: 300, h: 50, size: 20, col: 0x4a2a14 });
    // 🆕 스킬의 서
    if (s.books > 0) UI.button(this, 740, 600, tf('📖 스킬의 서 쓰기 ({0})', s.books), () => {
      if (useSkillBook(s)) { SFX.heal(); Save.write(); UI.toast(this, tf('{0}의 스킬 포인트 +1', DB.heroes[s.hero].name), '#9ae0ff'); this.draw(); }
    }, { w: 240, h: 50, size: 18, col: 0x2a3a5a });
    UI.button(this, 740, 520, '할멈과 이야기', () => runTalk(this, 'camp_fortune'), { w: 200, h: 50, size: 19, col: 0x3a2a1a });
  }
}

// ---------------- 리세 (월석, 이야기) ----------------
class LiseMenu extends MenuBase {
  constructor() { super('lise'); }
  create() { this.draw(); }
  draw() {
    const s = Save.data;
    this.frame('리세 · 월석');
    const p = UI.img(this, 230, 640, 'portrait/lise');
    if (p) p.setOrigin(0.5, 1).setScale(500 / p.height);
    const keys = ['red', 'white', 'yellow', 'blue', 'silver', 'green'];
    UI.text(this, 520, 120, '여섯 달의 월석', 28, '#ffe7a8', { bold: true });
    keys.forEach((k, i) => {
      const x = 560 + (i % 3) * 200, y = 230 + Math.floor(i / 3) * 170;
      const has = !!s.moons[k];
      this.add.circle(x, y, 58, 0x0e0805).setStrokeStyle(3, has ? MOONS[k].col : 0x3a3028);
      const im = UI.img(this, x, y, 'icon/moon_' + k);
      if (im) { im.setScale(96 / im.height); if (!has) im.setTint(0x202020).setAlpha(0.6); }
      UI.text(this, x, y + 66, has ? MOONS[k].ko : '???', 20, has ? '#fff' : '#6a5a48', { bold: true }).setOrigin(0.5, 0);
    });
    // ✏️ 2026-11-24 (검토 B1) 2부에서는 2부에 쌓은 신뢰를 따로 보여 준다 (2부 진 엔딩 기준 5)
    if (s.ch >= 7 && typeof liseP2 === 'function') { const t = liseP2(s); UI.text(this, 520, 548, tf('2부 리세와의 신뢰 {0}{1}{2}', '♥'.repeat(Math.min(5, t)), '♡'.repeat(Math.max(0, 5 - t)), t > 5 ? ' +' + (t - 5) : ''), 22, '#ff9ab0'); }
    else UI.text(this, 520, 548, tf('리세와의 신뢰 {0}{1}{2}', '♥'.repeat(Math.min(4, s.lise)), '♡'.repeat(Math.max(0, 4 - s.lise)), s.lise > 4 ? ' +' + (s.lise - 4) : ''), 22, '#ff9ab0');
    // 🆕 2부: 흑월 씨앗 줄
    if (s.ch >= 7 && typeof SEEDS !== 'undefined') {
      const got = Object.keys(s.seeds || {});
      UI.text(this, 520, 512, (got.length >= 6 ? tf('흑월 씨앗 {0}/6', got.length) : tf('흑월 씨앗 {0}/6  — 지도의 「얻는 것」에서 씨앗이 있는 길을 확인', got.length)), 18, '#c8d8ff');
      UI.fit(this.children.list[this.children.list.length - 1], 690);   // ✏️ 2026-11-28 다국어
      Object.keys(SEEDS).forEach((k, i) => { const ic = UI.img(this, 720 + i * 40, 520, 'icon/seed_' + k); if (ic) { ic.setScale(34 / ic.height); if (!got.includes(k)) ic.setTint(0x303038).setAlpha(0.6); } });
    }
    // 🆕 엔딩 단서: 무엇이 끝을 가르는지 넌지시
    const nm = Object.keys(s.moons).length, hint = [];
    if (s.flags.accepted) hint.push('오르벡스의 손을 잡았다. 흑월이 당신을 부른다…');
    else {
      hint.push(nm >= 6 ? '여섯 달이 모두 모였다. 흑월을 비출 수 있을지도.' : tf('월석 {0}/6 — 장마다 월석이 잠든 길이 다르다. 지난 장은 다른 길로 다시 갈 수 있다.', nm));
      const deep = s.ch >= 7 && typeof liseP2 === 'function' ? liseP2(s) >= 5 : s.lise >= 4;
      hint.push(deep ? '리세는 당신을 깊이 믿는다.' : '리세의 마음을 얻으려면 — 갈림길의 선택, 갇힌 사람 구출.');
    }
    UI.fitBox(UI.text(this, 520, 586, hint.join(String.fromCharCode(10)), 16, '#c8b8a0', { wrap: 400 }), 84, 0.42);
    UI.button(this, 1040, 600, '이야기하기', () => runTalk(this, `camp_lise_${Math.min(12, s.ch)}`), { w: 240, h: 60, size: 24 });
  }
}

// ---------------- 엔딩 크레딧 ----------------
class Credits extends Phaser.Scene {
  constructor() { super('credits'); }
  init(d) { this.e = d.e; }
  // 🆕 2026-11-22 엔딩 그림을 뒤에 깔고 천천히 움직인다 (마지막 컷이 있으면 그것)
  preload() { const k = this.endBg(); if (k) Assets.queue(this, [k]); }
  endBg() { return [`story/${this.e}_3`, `story/${this.e}`].find(k => typeof MAN !== 'undefined' && MAN[k]); }
  create() {
    const s = Save.data;
    this.cameras.main.setBackgroundColor('#0a0610');
    const bk = this.endBg();
    if (bk && this.textures.exists(bk)) {
      const im = this.add.image(W / 2, H / 2 - 40, bk); im.base = Math.max(W / im.width, (H + 40) / im.height); im.setScale(im.base);
      Talk.prototype.kenBurns.call(this, im, 'out');
      this.add.rectangle(0, 0, W, H, 0x0a0610, 0.7).setOrigin(0);
      const em = Talk.prototype.mood.call(this, Talk.prototype.autoFx(bk)); if (em) em.setDepth(0);   // 글자 아래
    }
    this.cameras.main.fadeIn(1200, 0, 0, 0);
    const name = { end_seal: '봉인 엔딩', end_true: '진 엔딩', end_dark: '다크 엔딩', end_sacrifice: '희생 엔딩', p2_true: '2부 · 일곱 달의 하늘', p2_dark: '2부 · 달의 왕', p2_dawn: '2부 · 새벽의 바다'   /* ✏️ 2026-11-28 「새벽의 바다」로 이야기와 맞춤 */ }[this.e];
    UI.text(this, W / 2, 180, name, 64, '#ffe7a8', { serif: true, st: 8 }).setOrigin(0.5);
    const seen = ['end_seal', 'end_true', 'end_dark', 'end_sacrifice'].filter(k => s.endings[k]).length;
    const p2 = this.e.startsWith('p2_'), seen2 = ['p2_true', 'p2_dark', 'p2_dawn'].filter(k => s.endings[k]).length;
    UI.text(this, W / 2, 300, p2 ? tf('{0} Lv.{1} · 흑월 씨앗 {2}/6 · 2부 엔딩 {3}/3', DB.heroes[s.hero].name, s.lv, Object.keys(s.seeds || {}).length, seen2) : tf('{0} Lv.{1} · 월석 {2}/6 · 본 엔딩 {3}/4', DB.heroes[s.hero].name, s.lv, Object.keys(s.moons).length, seen), 26, '#f4e4c0').setOrigin(0.5);
    UI.text(this, W / 2, 380, tf('{0} — 끝까지 함께해 주셔서 고마워요\n다른 선택, 다른 길, 다른 직업으로 또 다른 결말을 찾아보세요', gameTitle(I18N.titleLang()).main), 22, '#c8b8a0', { align: 'center' }).setOrigin(0.5);
    if (this.e === 'end_dark' && s.ch < 7) UI.text(this, W / 2, 462, '다른 결말을 보면 2부 「부서진 하늘」이 열려요 — 6장 보스를 다시 깨 보세요', 22, '#c8b8ff', { bold: true }).setOrigin(0.5);   // 🆕
    // ✏️ 2026-11-29 1부 엔딩(봉인·희생·진)으로 2부가 열렸으면 크레딧에서 바로 7장으로 (예전: 「타이틀로」만 있어 게임이 끝난 줄 알았다)
    if (!p2 && this.e !== 'end_dark' && s.ch >= 7) {
      UI.text(this, W / 2, 462, '2부 「부서진 하늘」이 열렸어요', 26, '#c8d8ff', { bold: true, st: 5 }).setOrigin(0.5);
      UI.button(this, W / 2 + 170, 545, '2부 · 부서진 하늘', () => this.scene.start('map'), { w: 320, h: 70, size: 26, col: 0x3a4a8a });
      UI.button(this, W / 2 - 170, 545, '타이틀로', () => this.scene.start('title'), { w: 240, h: 60, size: 24, col: 0x3a2a1a });
    } else
    UI.button(this, W / 2, 540, '타이틀로', () => this.scene.start('title'), { w: 280, h: 64, size: 26 });
    if (this.e.startsWith('p2_')) {
      // 2부 회차: 12장을 다시 열고, 11장 보스를 다시 깨면 두 번째 제안을 다시 고른다
      s.cleared.c12 = []; s.route.c12 = null; s.flags.p2_accepted = false; s.flags.p2_refused = false; delete s.seen.c11_choice; delete s.seen.c11_end;
    } else {
    // 회차: 6장을 다시 열어 다른 엔딩을 볼 수 있게 한다
    s.cleared.c6 = []; s.route.c6 = null; s.flags.void_done = false; s.runs = (s.runs || 1) + 1;
    // 5장 보스를 다시 깨면 오르벡스의 제안을 다시 고를 수 있다
    s.flags.accepted = false; s.flags.refused = false; delete s.seen.c5_choice; delete s.seen.c5_end;
    }
    Save.write();
    SFX.music('bgm_title');
  }
}

// ---------------------------------------------------------------------------
// 심연의 탑 입구
// ---------------------------------------------------------------------------
function towerOpen(s) { return !(typeof Demo !== 'undefined' && Demo.on) && s && (s.ch > 1 || (s.cleared.c1 || []).includes('boss')); }   // ✏️ 2026-12-04 공개 체험판에선 닫힘
class TowerGate extends Phaser.Scene {
  constructor() { super('towergate'); }
  preload() { Assets.preloadFor(this, ['bg/abyss_far', 'bg/far', ...Assets.icons(), ...HERO_KEYS.map(k => 'portrait/' + k)]); }   // ✏️ 2026-12-03 명예의 전당 얼굴
  create() {
    const s = Save.data || Save.load();
    if (!s) { this.scene.start('title'); return; }
    s.tower = s.tower || { best: 0 };
    const bg = UI.img(this, W / 2, H / 2, 'bg/abyss_far') || this.add.image(W / 2, H / 2, 'bg/far');
    bg.setDisplaySize(W, W * bg.height / bg.width);
    this.add.rectangle(0, 0, W, H, 0x0a0614, 0.55).setOrigin(0);
    const ic = UI.img(this, W / 2 - 330, 300, 'icon/tower'); if (ic) ic.setScale(220 / ic.height);
    UI.text(this, W / 2 + 80, 90, '심연의 탑', 72, '#e0c8ff', { serif: true, st: 10 }).setOrigin(0.5);
    UI.text(this, W / 2 + 80, 160, '끝없이 오르는 탑. 10층마다 강화 보스, 25층마다 보스 군단이 기다린다.\n100층을 넘으면 정복 · 그 뒤로는 끝없는 기록 도전.', 20, '#e8dcf8', { align: 'center', ls: 8 }).setOrigin(0.5, 0);
    // ✏️ 2026-12-03 칭호 · 이번 주 / 지난주 기록
    const ttl = towerTitle(s.tower.best), wk0 = weekKey(), wkNow = s.tower.wk === wk0 ? (s.tower.weekBest || 0) : 0, wkLast = s.tower.wk === wk0 ? (s.tower.lastWeek || 0) : s.tower.wk === wk0 - 1 ? (s.tower.weekBest || 0) : 0;
    UI.text(this, W / 2 + 80, 254, tf('최고 기록  {0}층', s.tower.best) + (ttl ? '  「' + tr(ttl) + '」' : ''), 34, '#ffe27a', { bold: true, st: 6 }).setOrigin(0.5);
    if (wkNow || wkLast) UI.text(this, W / 2 + 80, 287, tf('이번 주 {0}층  ·  지난주 {1}층', wkNow, wkLast), 17, '#c8b8e0').setOrigin(0.5);
    const ally = '동료는 출발할 때 운명의 수레바퀴로';   // ✏️ 2026-12-04
    UI.text(this, W / 2 + 80, 314, `${DB.heroes[s.hero].name} Lv.${s.lv} · ${ally}`, 20, '#c8b8e0').setOrigin(0.5);
    const cps = towerCheckpoints(s.tower.best);
    UI.text(this, W / 2 + 80, 350, '시작할 층', 22, '#d8c8ff').setOrigin(0.5);
    cps.slice(-5).forEach((f, i, arr) => {
      const x = W / 2 + 80 + (i - (arr.length - 1) / 2) * 170;
      const fl = towerFloor(f, s.tower.seed || 7);
      UI.button(this, x, 410, tf('{0}층', f), () => this.start(f), { w: 150, h: 60, size: 26, col: 0x4a2a7a });
      UI.text(this, x, 450, fl.rule ? towerRuleShort(fl.rule) : '규칙 없음', 13, '#b8a8d0', { align: 'center', wrap: 160 }).setOrigin(0.5, 0);
    });
    // 다른 도전
    const dd = dailyDef(s), today = s.daily && s.daily.date === dayKey() && s.daily.done;
    UI.button(this, W / 2 - 120, 545, '오늘의 도전', () => FateSlot.go(this, { stage: 'daily', ch: dd.chScale, node: 'daily', def: dailyDef(s) }, cfg => { SFX.music(null, { fade: 0.3 }); this.scene.start('game', cfg); }), { w: 240, h: 58, size: 22, col: 0x6a4a14 });
    UI.text(this, W / 2 - 120, 580, today ? '오늘 보상 받음' : (dd.rule ? towerRuleShort(dd.rule) : ''), 13, today ? '#9ae07a' : '#e0c890', { align: 'center', wrap: 240 }).setOrigin(0.5, 0);
    const wk = s.rush && s.rush.week === weekKey() ? s.rush : null;
    UI.button(this, W / 2 + 280, 545, '주간 보스 러시', () => { const d = rushDef(s); FateSlot.go(this, { stage: 'rush', ch: d.chScale, node: 'rush', def: d }, cfg => { SFX.music(null, { fade: 0.3 }); this.scene.start('game', cfg); }); }, { w: 260, h: 58, size: 22, col: 0x6a1a1a });
    UI.text(this, W / 2 + 280, 580, wk && wk.best ? tf('이번 주 기록 {0}', fmtTime(wk.best)) : '이번 주 첫 완주 시 전설 장비', 13, '#e0c890').setOrigin(0.5, 0);
    UI.button(this, W / 2 - 150, 660, '◀ 지도로', () => this.scene.start('map'), { w: 220, h: 50, size: 22, col: 0x3a2a1a });
    UI.button(this, W / 2 + 110, 660, '캠프', () => this.scene.start('camp'), { w: 180, h: 50, size: 22, col: 0x4a2a14 });
    UI.button(this, W / 2 + 330, 660, '명예의 전당', () => this.hall(), { w: 220, h: 50, size: 21, col: 0x5a3a8a });   // 🆕 2026-12-03
    SFX.music('bgm_tower_a'); SFX.ambience('abyss');
    this.input.keyboard.on('keydown-ESC', () => this.scene.start('map'));
  }
  // 🆕 2026-12-03 명예의 전당: 직업별 역대 최고 층과 칭호 (저장 슬롯을 지워도 남는다)
  hall() {
    const c = this.add.container(0, 0).setDepth(200), h = Hall.get();
    c.add(UI.blocker(this, 0.82));
    c.add(UI.panel(this, W / 2 - 420, 70, 840, 580, { alpha: 0.97 }));
    c.add(UI.text(this, W / 2, 118, '명예의 전당', 40, '#e0c8ff', { serif: true, st: 8 }).setOrigin(0.5));
    c.add(UI.text(this, W / 2, 162, '직업마다 역대 최고 기록 · 새로 시작해도 남아요', 18, '#c8b8e0').setOrigin(0.5));
    const keys = HERO_KEYS.filter(k => DB.heroes[k] && (h[k] || heroOpen(k, null)));
    const top = Math.max(0, ...keys.map(k => (h[k] || {}).best || 0));
    keys.forEach((k, i) => {
      const y = 214 + i * 66, o = h[k], best = (o && o.best) || 0, crown = best && best === top;
      const row = this.add.graphics(); row.fillStyle(crown ? 0x4a3070 : 0x24183a, 0.9).fillRoundedRect(W / 2 - 380, y - 28, 760, 56, 10); c.add(row);
      const p = UI.img(this, W / 2 - 340, y + 26, 'portrait/' + k); if (p) { p.setOrigin(0.5, 1).setScale(Math.min(54 / p.height, 54 / p.width)); c.add(p); }
      c.add(UI.text(this, W / 2 - 296, y, DB.heroes[k].name, 24, '#ffe7a8', { bold: true }).setOrigin(0, 0.5));
      c.add(UI.text(this, W / 2 + 40, y, best ? tf('{0}층', best) : '—', 28, best ? '#ffe27a' : '#6a5a78', { bold: true, st: 4 }).setOrigin(0.5));
      const tt = best ? towerTitle(best) : null;
      c.add(UI.text(this, W / 2 + 350, y, (crown ? '♛ ' : '') + (tt ? '「' + tr(tt) + '」' : ''), 20, '#e0c8ff').setOrigin(1, 0.5));
    });
    c.add(UI.button(this, W / 2, 612, '닫기', () => c.destroy(), { w: 200, h: 50, size: 22, col: 0x3a2a1a }));
  }
  start(f) {
    const s = Save.data, def = towerFloor(f, s.tower.seed || 7);
    FateSlot.go(this, { stage: 'tower', ch: def.chScale, node: 'tower', def, seed: s.tower.seed || 7 }, cfg => { SFX.music(null, { fade: 0.3 }); this.scene.start('game', cfg); });   // ✏️ 2026-12-04 수레바퀴 (탑을 내려갈 때까지 같은 동료)
  }
}
