// 은하 방역대 - 인앱 결제: 광고 제거 (비소모성 1개)
// 앱(Capacitor + @capgo/native-purchases)에서만 켜진다. 웹 체험판에는 버튼이 없다.
// 사면 전면 광고(월드 클리어·게임 오버 뒤)만 사라진다. 부활 보상형 광고는 원할 때만 보는 거라 그대로.
// 상품 ID: Play Console → 수익 창출 → 인앱 상품, App Store Connect → 앱 내 구입 에서 같은 ID 로 만든다
const IAP_REMOVE_ADS = 'remove_ads';
// 플랫폼마다 따로 켠다 (iOS 는 App Store 에 상품을 만들고 유료 앱 계약이 끝나면 true)
const IAP_ON = { android: true, ios: false };

const Purchase = {
  KEY: 'bugbuster.adFree',
  native: null,
  price: '',
  busy: false,
  // 기기에 기억해 둔 값 (앱을 켤 때 스토어 구매 내역으로 다시 맞춘다)
  adFree: (() => { try { return localStorage.getItem('bugbuster.adFree') === '1'; } catch (e) { return false; } })(),
  setAdFree(v) {
    // 기억해 둔 값은 '광고 제거'였는데 스토어엔 없으면(환불 등) 건너뛴 전면 광고를 지금 불러온다
    if (this.adFree && !v && Ads.impl.prepare) { this.adFree = v; Ads.impl.prepare(); }
    this.adFree = v;
    try { v ? localStorage.setItem(this.KEY, '1') : localStorage.removeItem(this.KEY); } catch (e) {}
    this.render();
  },
  async init() {
    const C = window.Capacitor, P = C && C.isNativePlatform && C.isNativePlatform() && C.Plugins && C.Plugins.NativePurchases;
    if (!P || !IAP_ON[IS_IOS ? 'ios' : 'android']) return;
    try { if (!(await P.isBillingSupported()).isBillingSupported) return; } catch (e) { return; }
    this.native = P;
    try { const r = await P.getProduct({ productIdentifier: IAP_REMOVE_ADS, productType: 'inapp' }); this.price = r.product.priceString || ''; } catch (e) {}
    await this.sync();
    this.render();
  },
  // 스토어에 남아 있는 구매 내역으로 권한을 맞춘다 (재설치·기기 변경·환불 반영)
  async sync() {
    try {
      const { purchases } = await this.native.getPurchases({ productType: 'inapp', onlyCurrentEntitlements: true });
      const mine = (purchases || []).filter(p => p.productIdentifier === IAP_REMOVE_ADS && !p.revocationDate && (IS_IOS || p.purchaseState === '1'));
      // 안드로이드: 3일 안에 확인(acknowledge)하지 않으면 자동 환불되니 혹시 빠진 건 여기서 마저 처리
      for (const p of mine) if (!IS_IOS && p.isAcknowledged === false && p.purchaseToken) await this.native.acknowledgePurchase({ purchaseToken: p.purchaseToken }).catch(() => {});
      this.setAdFree(mine.length > 0);
      return mine.length > 0;
    } catch (e) { return this.adFree; }
  },
  async buy() {
    if (!this.native || this.busy || this.adFree) return;
    this.busy = true;
    try {
      await this.native.purchaseProduct({ productIdentifier: IAP_REMOVE_ADS, productType: 'inapp', quantity: 1 });
      await this.sync();
      if (!this.adFree) this.setAdFree(true);
      toast(t('iapThanks'));
    } catch (e) {
      const m = String((e && (e.code || e.message)) || '');
      // 이미 산 사람(재설치 등)은 복원, 사용자가 취소하면 조용히 넘어간다
      if (/already_owned/i.test(m) && await this.sync()) toast(t('iapRestored'));
      else if (!/cancel/i.test(m)) toast(t('iapFail'));
    } finally { this.busy = false; }
  },
  async restore() {
    if (!this.native || this.busy) return;
    this.busy = true;
    try { await this.native.restorePurchases().catch(() => {}); toast(t((await this.sync()) ? 'iapRestored' : 'iapNothing')); }
    finally { this.busy = false; }
  },
  // 타이틀의 '광고 제거 (가격)' / '구매 복원' 버튼
  render() {
    const on = !!this.native;
    $('removeAdsBtn').hidden = !on || this.adFree;
    $('removeAdsBtn').textContent = t('removeAds') + (this.price ? ' · ' + this.price : '');
    $('restoreBtn').hidden = !on || this.adFree;
    $('adFreeMark').hidden = !on || !this.adFree;
  },
};
