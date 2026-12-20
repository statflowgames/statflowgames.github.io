// 은하 방역대 - 인앱 리뷰 요청 (Google Play In-App Review / iOS SKStoreReviewController)
// 앱(Capacitor + @capacitor-community/in-app-review)에서만 동작한다. 웹 체험판에서는 아무것도 하지 않는다.
// 규칙
// - 월드 클리어(보스 처치) 뒤 쉬는 지점에서만 부른다. 처음으로 월드 1을 깬 때부터. 게임 오버 뒤·플레이 중에는 부르지 않는다
// - 한 번 부르면 60일 동안 다시 부르지 않는다. 창을 실제로 보여 줄지는 Google/Apple 이 정한다
// - 리뷰를 부른 쉬는 지점에서는 전면 광고를 건너뛴다 (game.js)
// - 정책상 "별점 주세요" 같은 자체 질문·보상·유도 문구 없이 API 만 부른다
const Review = {
  KEY: 'bugbuster.reviewAsked',
  GAP_DAYS: 60,
  plugin() {
    const C = window.Capacitor;
    return C && C.isNativePlatform && C.isNativePlatform() && C.Plugins && C.Plugins.InAppReview;
  },
  // 지금 부를 차례인지 (앱이고, 마지막 요청 뒤 60일이 지났으면)
  due() {
    if (!this.plugin()) return false;
    let last = 0;
    try { last = Number(localStorage.getItem(this.KEY)) || 0; } catch (e) {}
    return Date.now() - last >= this.GAP_DAYS * 864e5;
  },
  // 리뷰 창을 부르고, 창이 닫힐 때까지 게임을 멈춰 둔 뒤 done (창이 안 떠도 바로 done)
  async ask(done) {
    try { localStorage.setItem(this.KEY, String(Date.now())); } catch (e) {}
    const prev = G.state; G.state = 'ad'; Sound.suspend();
    try {
      await Promise.race([this.plugin().requestReview(), new Promise(r => setTimeout(r, 120000))]);
    } catch (e) {}
    Sound.resume();
    if (G.state === 'ad') { G.state = prev; done(); }
  },
};
