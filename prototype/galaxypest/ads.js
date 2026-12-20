// 은하 방역대 - 광고 (젤리도쿠와 같은 구조: 언제 보여 줄지 정하는 규칙 + 웹 테스트용 / AdMob 구현)
const ADS_ENABLED = true;

// 전면 광고 규칙
// - 쉬는 지점에서만: 월드 클리어(보스 처치 → 다음 월드) 또는 게임 오버 뒤 "다시 출동 / 처음부터"
//   (게임 도중, 같은 월드 안의 스테이지 사이에는 안 나옴)
// - 마지막 광고(보상형 포함) 후 2분은 쉼. 게임을 켠 직후 2분도 쉼 (쉬는 지점까지 기다리니 실제 간격은 보통 2분 30초~3분)
// - 나올 차례가 되면 짧게(이미지) → 짧게 → 길게(영상 허용) 순서로 반복. 몇 번째인지는 기기에 저장해 앱을 다시 켜도 이어 센다
// - 긴 차례라도 부활 광고를 본 판의 게임 오버이거나 긴 광고가 준비 안 됐으면 짧은 광고로 바꾸고, 긴 차례는 다음으로 미룬다
const AdPolicy = {
  minInterval: 120,
  last: performance.now() / 1000,
  KEY: 'bugbuster.adSeq',
  // 0, 1 = 짧은 차례, 2 = 긴 차례
  seq: (() => { try { return Math.min(2, Math.max(0, parseInt(localStorage.getItem('bugbuster.adSeq'), 10) || 0)); } catch (e) { return 0; } })(),
  shouldShow() { return performance.now() / 1000 - this.last >= this.minInterval; },
  onShown() { this.last = performance.now() / 1000; },
  // 이번에 보여 줄 광고 종류
  pick(avoidLong) { return this.seq === 2 && !avoidLong ? 'long' : 'short'; },
  // 실제로 보여 준 종류로 순서를 넘긴다: 긴 걸 봤으면 처음(짧게)부터, 짧은 걸 봤으면 한 칸 (긴 차례에서 짧은 걸 봤으면 그대로 = 미룸)
  advance(kind) {
    this.seq = kind === 'long' ? 0 : Math.min(2, this.seq + 1);
    try { localStorage.setItem(this.KEY, String(this.seq)); } catch (e) {}
  },
};

// 웹(폰 브라우저) 테스트용: 실제 광고 대신 "테스트 광고 자리" 화면을 3초 보여 준다
const WebTestAds = {
  async init() {},
  rewardReady: () => true,
  isReady: () => true,
  lastKind: '', // 브라우저 테스트에서 어떤 종류가 나왔는지 확인용
  // 보상형도 같은 화면 (끝까지 보면 보상)
  showRewarded() { return this.show('adTestRewardDesc'); },
  show(descKey = 'adTestDesc') {
    if (descKey === 'short' || descKey === 'long') { this.lastKind = descKey; descKey = 'adTestDesc'; }
    return new Promise(resolve => {
      const box = $('ad'), btn = $('adClose');
      $('adDesc').textContent = t(descKey);
      let n = 3;
      const tick = () => {
        btn.disabled = n > 0;
        btn.textContent = n > 0 ? t('adWait', { n }) : t('adClose');
        if (n-- > 0) setTimeout(tick, 1000);
      };
      btn.onclick = () => { box.hidden = true; resolve(true); };
      box.hidden = false; tick();
    });
  },
};

// 앱(Capacitor + @capacitor-community/admob)용 AdMob 전면·보상형 광고.
// ADS_LIVE=false(개발 중)면 Google 공식 테스트 광고, true 면 실제 광고 (본인 광고를 누르면 계정 정지 위험).
// ⚠ 원본은 늘 false. 출시 빌드는 scripts/build-www.mjs --release 가 www/ 사본에서만 true 로 바꾼다.
// AdMob 앱 ID 는 안드로이드 AndroidManifest.xml (~9363013291), iOS Info.plist 의 GADApplicationIdentifier 에 넣는다.
const ADS_LIVE = false;
const IS_IOS = !!(window.Capacitor && window.Capacitor.getPlatform && window.Capacitor.getPlatform() === 'ios');
const AD_UNITS = {
  // Galaxy Pest Control (ca-app-pub-4276944921483964)
  // short = 짧은 전면(이미지만, 동영상 끔), inter = 긴 전면(영상 허용, 원래 쓰던 단위)
  android: { short: 'ca-app-pub-4276944921483964/6697927710', inter: 'ca-app-pub-4276944921483964/5262444199', reward: 'ca-app-pub-4276944921483964/1268900853' },
  ios: { short: 'ca-app-pub-4276944921483964/9132519367', inter: 'ca-app-pub-4276944921483964/8303077480', reward: 'ca-app-pub-4276944921483964/5206140850' }, // iOS 앱 ~3137099450
  // Google 공식 테스트 광고 단위 (짧은 것 = 일반 전면, 긴 것 = 동영상 전면)
  testAndroid: { short: 'ca-app-pub-3940256099942544/1033173712', inter: 'ca-app-pub-3940256099942544/8691691433', reward: 'ca-app-pub-3940256099942544/5224354917' },
  testIos: { short: 'ca-app-pub-3940256099942544/4411468910', inter: 'ca-app-pub-3940256099942544/5135589807', reward: 'ca-app-pub-3940256099942544/1712485313' },
};
const AD_UNIT = ADS_LIVE ? (IS_IOS ? AD_UNITS.ios : AD_UNITS.android) : (IS_IOS ? AD_UNITS.testIos : AD_UNITS.testAndroid);
const AdMobAds = {
  // 짧은/긴 전면 광고를 둘 다 미리 불러 둔다 (플러그인이 광고 ID 별로 따로 보관)
  ids: { short: AD_UNIT.short, long: AD_UNIT.inter },
  rewardId: AD_UNIT.reward,
  ready: { short: false, long: false },
  // 불러오는 중이거나 다시 시도하려고 기다리는 중이면 또 부르지 않는다
  // (인터넷이 끊겨 계속 실패해도 30초 재시도는 광고 종류마다 하나만 돈다)
  loading: { short: false, long: false, reward: false },
  rewardLoaded: false,
  plugin: () => window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.AdMob,
  async init() {
    const A = this.plugin(); if (!A) return;
    await A.initialize({});
    // 유럽 등 동의가 필요한 지역에서만 Google 동의 창(UMP)이 뜬다.
    // 그런 지역에서는 나중에 동의를 바꿀 수 있게 타이틀에 '개인정보 설정' 버튼을 보여 준다 (Google 정책)
    try {
      let info = await A.requestConsentInfo();
      if (info.isConsentFormAvailable && info.status === 'REQUIRED') info = await A.showConsentForm();
      if (info.privacyOptionsRequirementStatus === 'REQUIRED') {
        const b = $('privacyBtn'); b.hidden = false;
        b.onclick = () => A.showPrivacyOptionsForm().catch(() => {});
      }
    } catch (e) {}
    // iOS: 앱 추적 허용(ATT) 창. AdMob 'IDFA 설명 메시지'(UMP)가 이미 띄웠으면 건너뛴다
    if (IS_IOS) try { if ((await A.trackingAuthorizationStatus()).status === 'notDetermined') await A.requestTrackingAuthorization(); } catch (e) {}
    this.prepare();
    this.prepareReward();
  },
  rewardReady() { return this.rewardLoaded; },
  async prepareReward() {
    if (this.rewardLoaded || this.loading.reward) return;
    this.loading.reward = true;
    try { await this.plugin().prepareRewardVideoAd({ adId: this.rewardId, isTesting: !ADS_LIVE }); this.rewardLoaded = true; this.loading.reward = false; }
    catch (e) { this.rewardLoaded = false; setTimeout(() => { this.loading.reward = false; this.prepareReward(); }, 30000); }
  },
  // 끝까지 봐서 보상을 받았으면 true
  async showRewarded() {
    const A = this.plugin();
    if (!A || !this.rewardLoaded) { this.prepareReward(); return false; }
    this.rewardLoaded = false;
    let rewarded = false;
    try {
      const closed = new Promise(res => {
        A.addListener('onRewardedVideoAdReward', () => { rewarded = true; });
        A.addListener('onRewardedVideoAdDismissed', res);
        A.addListener('onRewardedVideoAdFailedToShow', res);
        setTimeout(res, 90000);
      });
      await A.showRewardVideoAd(); await closed;
    } catch (e) {}
    finally { A.removeAllListeners && A.removeAllListeners(); this.prepareReward(); }
    return rewarded;
  },
  isReady(kind) { return !!this.ready[kind]; },
  // kind 를 안 주면 둘 다 (광고 제거가 풀렸을 때 iap.js 가 부름)
  async prepare(kind) {
    if (!kind) { this.prepare('short'); this.prepare('long'); return; }
    if (Purchase.adFree || this.ready[kind] || this.loading[kind]) return;
    this.loading[kind] = true;
    try { await this.plugin().prepareInterstitial({ adId: this.ids[kind], isTesting: !ADS_LIVE }); this.ready[kind] = true; this.loading[kind] = false; }
    catch (e) { this.ready[kind] = false; setTimeout(() => { this.loading[kind] = false; this.prepare(kind); }, 30000); }
  },
  async show(kind = 'short') {
    const A = this.plugin();
    if (!A || !this.ready[kind]) { this.prepare(kind); return false; }
    this.ready[kind] = false;
    try {
      // 광고가 닫힐 때까지 기다린다 (안 닫히는 경우를 대비해 60초 뒤에는 그냥 진행)
      const closed = new Promise(res => { A.addListener('interstitialAdDismissed', res); setTimeout(res, 60000); });
      await A.showInterstitial({ adId: this.ids[kind] }); await closed; return true;
    } catch (e) { return false; }
    finally { A.removeAllListeners && A.removeAllListeners(); this.prepare(kind); }
  },
};

const Ads = {
  impl: window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform() ? AdMobAds : WebTestAds,
  // 광고 준비(동의 창·앱 추적 허용 창 포함). 끝나면 resolve — 랭킹(게임 서비스 로그인)은 그 뒤에 시작
  init() { return ADS_ENABLED ? this.impl.init().catch(() => {}) : Promise.resolve(); },
  busy: false,
  // 쉬는 지점(월드 클리어, 게임 오버 뒤 다시 시작): 광고 차례면 보여 주고 닫힌 뒤 done, 아니면 바로 done
  async atBreak(done) {
    if (this.busy) return; // 버튼 연타 방지
    // 광고 제거를 산 사람은 전면 광고 없음 (iap.js)
    if (!ADS_ENABLED || Purchase.adFree || !AdPolicy.shouldShow()) return done();
    this.busy = true;
    // 짧게 → 짧게 → 길게. 부활 광고를 본 판의 게임 오버에서는 긴 광고 대신 짧은 광고
    let kind = AdPolicy.pick(G.state === 'over' && G.revived);
    if (kind === 'long' && !this.impl.isReady('long')) kind = 'short'; // 긴 광고가 아직 준비 안 됐으면 짧은 광고 (긴 차례는 미룸)
    const prev = G.state; G.state = 'ad'; Sound.suspend();
    let shown = false;
    try { shown = await this.impl.show(kind); } catch (e) {}
    if (shown) { AdPolicy.onShown(); AdPolicy.advance(kind); }
    Sound.resume(); this.busy = false;
    if (G.state === 'ad') { G.state = prev; done(); }
  },
  canRevive() { return ADS_ENABLED && this.impl.rewardReady(); },
  // 보상형 광고(부활). 끝까지 봤으면 true
  async rewarded() {
    if (this.busy || !ADS_ENABLED) return false;
    this.busy = true; Sound.suspend();
    let ok = false;
    try { ok = await this.impl.showRewarded(); } catch (e) {}
    AdPolicy.onShown(); // 바로 뒤에 전면 광고가 또 나오지 않게
    Sound.resume(); this.busy = false;
    return ok;
  },
};
