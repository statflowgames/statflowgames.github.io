// 🆕 2026-12-04 공개 체험판 (itch.io) — 1장까지만
//   체험판 빌드(scripts/build-demo.mjs)만 index.html 에 window.BM_DEMO = true 를 넣는다. 앱·개발판에서는 아무 일도 안 한다.
//   - 1장 보스를 깨면 2장을 여는 대신 '체험판은 여기까지' 화면 (Google Play 안내)
//   - 심연의 탑은 정식판에서 (towerOpen)
//   - 개발용 주소 옵션(?stage ?ch ?god …)은 game.js 의 Q 에서 걸러진다
const Demo = {
  on: typeof window !== 'undefined' && !!window.BM_DEMO,
  lastCh: 1,
  PLAY_URL: 'https://play.google.com/store/apps/details?id=com.statflow.blackmoon',
  // scenes.js afterStage: 마지막 장 보스를 깼을 때 true → 다음 장을 열지 않고 지도에서 end() 안내 (MapScene demoEnd)
  stopAt(ch) { return this.on && ch >= this.lastCh; },
  end(sc) {
    const c = sc.add.container(0, 0).setDepth(300);
    c.add(UI.blocker(sc, 0.78));
    c.add(UI.panel(sc, W / 2 - 400, 150, 800, 420));
    c.add(UI.text(sc, W / 2, 210, '체험판은 여기까지예요', 40, '#ffe27a', { serif: true, st: 7 }).setOrigin(0.5));
    c.add(UI.text(sc, W / 2, 320, '1장을 끝까지 함께해 주셔서 고마워요!\n2장부터 12장까지의 이야기와 심연의 탑은\nGoogle Play 정식판에서 이어집니다.', 23, '#fff4d8', { align: 'center', ls: 10, wrap: 720 }).setOrigin(0.5));
    c.add(UI.text(sc, W / 2, 418, '체험판 기록은 정식판으로 옮겨지지 않아요.', 17, '#b8a890', { align: 'center', wrap: 720 }).setOrigin(0.5));
    c.add(UI.button(sc, W / 2 - 170, 500, 'Google Play에서 보기', () => { try { window.open(this.PLAY_URL, '_blank', 'noopener'); } catch (e) {} }, { w: 300, h: 60, size: 22, col: 0x2a6a3a }));
    c.add(UI.button(sc, W / 2 + 170, 500, '닫기', () => c.destroy(), { w: 220, h: 60, size: 22, col: 0x3a2a1a }));
    SFX.jingle && SFX.jingle('jgl_part2');
    return c;
  },
  // 표지 구석 표시
  badge(sc) {
    if (!this.on) return;
    UI.text(sc, W - 24, H - 22, '체험판 · 1장까지', 18, '#ffe27a', { st: 4 }).setOrigin(1, 1).setDepth(500);
  },
};
