// 은하 방역대 - 랭킹
// 앱: Google Play 게임즈(안드로이드) / Game Center(iOS) 리더보드 — 공식 순위 화면을 띄운다.
// 웹 체험판: 랭킹 꺼짐 (가짜 플레이어 순위는 보여 주지 않는다)
// 리더보드 ID: 안드로이드는 Play Console → Play 게임즈 서비스 → 리더보드, iOS 는 App Store Connect → Game Center 에서 만든 값
const LEADERBOARD_IDS = {
  android: { easy: 'CgkIk46xioYVEAIQAg', normal: 'CgkIk46xioYVEAIQAw', hard: 'CgkIk46xioYVEAIQBA' },
  ios: { easy: 'galaxypest.easy', normal: 'galaxypest.normal', hard: 'galaxypest.hard' },
};
// 앱에서 리더보드 ID 가 있으면 Ranking.init() 이 켠다
let RANKING_ENABLED = false;

// 난이도마다 리더보드가 따로 있다 (쉬움 / 보통 / 어려움). 오늘·이번 주·전체 기간은 각 플랫폼의 순위 화면이 탭으로 보여 준다.
// 랭킹 화면: 난이도별 내 최고 기록 + 누르면 공식 순위 화면. 로그인 안 됐으면 안내 문구와 로그인 버튼만 (게임은 그대로)
const Ranking = {
  native: null, ids: null, signedIn: false, diff: null,
  // 랭킹 참여는 원하는 사람만: 랭킹 화면에서 로그인하거나 순위를 연 뒤부터 점수를 올린다 (자동 로그인만으로는 안 올림)
  get joined() { try { return localStorage.getItem('bugbuster.rankJoined') === '1'; } catch (e) { return false; } },
  join() { try { localStorage.setItem('bugbuster.rankJoined', '1'); } catch (e) {} },
  // 앱에서만: 게임 서비스 연결 + 조용히 로그인 (광고 동의·앱 추적 허용 창이 끝난 뒤 불러야 함 — iOS 에서 창이 겹치면 추적 허용 창이 안 뜸)
  async init() {
    const C = window.Capacitor, P = C && C.isNativePlatform && C.isNativePlatform() && C.Plugins && C.Plugins.PlayGames;
    const ids = LEADERBOARD_IDS[IS_IOS ? 'ios' : 'android'];
    if (!P || !ids.easy || !ids.normal || !ids.hard) return;
    this.native = P; this.ids = ids; RANKING_ENABLED = true;
    if (G.state === 'title') $('rankBtn').hidden = false;
    try { await P.initialize(); this.signedIn = !!(await P.signIn()).signedIn; } catch (e) { this.signedIn = false; }
    if (this.signedIn && this.joined) this.submitBests();
  },
  // 기기에 저장된 난이도별 최고 기록을 올린다 (로그인 전에 낸 기록도 반영. 리더보드는 가장 높은 점수만 남김)
  // 리더보드가 있는 난이도만 (악몽 리더보드는 아직 없음 — 콘솔에서 만들면 LEADERBOARD_IDS 에 nightmare 만 추가)
  get diffs() { return Object.keys(this.ids || {}); },
  submitBests() { for (const d of this.diffs) { const b = Best.get(d); if (b > 0) this.native.submitScore({ leaderboardId: this.ids[d], score: b }).catch(() => {}); } },
  submit(score, diff) {
    if (score > 0 && this.native && this.signedIn && this.joined && this.ids[diff]) this.native.submitScore({ leaderboardId: this.ids[diff], score }).catch(() => {});
  },
  service: () => IS_IOS ? 'Game Center' : 'Google Play Games',
  open(diff) {
    if (!this.native) return;
    this.diff = diff || DIFF;
    if (!this.ids[this.diff]) this.diff = 'hard';
    $('rankRows').innerHTML = this.diffs.map(d => { const b = Best.get(d);
      return `<button class="rankrow ${d === this.diff ? 'cur' : ''}" data-d="${d}"><span>${t('diff_' + d)}</span><em>${b > 0 ? fmt(b) : '-'}</em></button>`; }).join('');
    $('rankRows').querySelectorAll('button').forEach(b => { b.onclick = () => this.show(b.dataset.d); });
    this.render();
    $('rank').hidden = false;
  },
  render() {
    $('rankMsg').textContent = t(this.signedIn ? 'rankHint' : 'rankNeedSignIn', { svc: this.service() });
    $('rankSignIn').hidden = this.signedIn;
  },
  // 로그인 버튼: 직접 누른 때만 로그인 창을 띄운다
  async signIn() {
    try { this.signedIn = !!(await this.native.signIn({ silent: false })).signedIn; } catch (e) { this.signedIn = false; }
    this.render();
    if (!this.signedIn) { toast(t('rankSignInFail')); return false; }
    this.join(); this.submitBests();
    return true;
  },
  // 공식 순위 화면 (오늘·이번 주·전체 탭은 그 화면 안에 있다)
  async show(diff) {
    if (!this.signedIn && !(await this.signIn())) return;
    if (!this.joined) { this.join(); this.submitBests(); }
    try { await this.native.showLeaderboard({ leaderboardId: this.ids[diff] }); } catch (e) { toast(t('rankError')); }
  },
};
