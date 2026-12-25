// 은하 방역대 - SNS 공유 (젤리도쿠와 같은 방식)
// 자랑하기·추천하기에 붙는 주소: Google Play 스토어
// 공유 링크: iOS 앱은 App Store, 그 밖(안드로이드·웹)은 Google Play
const SHARE_URL = window.Capacitor && Capacitor.getPlatform && Capacitor.getPlatform() === 'ios'
  ? 'https://apps.apple.com/app/id6827798986'
  : 'https://play.google.com/store/apps/details?id=com.statflow.galaxypest';

const Share = {
  card: null, text: '',
  comma: n => fmt(n),
  scoreText(score, newBest, where, cleared) {
    const head = t(cleared ? 'shareClear' : newBest ? 'shareBest' : 'shareScore', { score: this.comma(score), diff: t('diff_' + G.diff) });
    return `${head}\n${t('shareWhere', { where })}\n${t('shareDare', { url: SHARE_URL })}`;
  },
  get inviteText() { return t('inviteText', { url: SHARE_URL }); },

  // 게임이 끝나면 자랑하기용 그림을 미리 만들어 둔다 (누르는 순간 바로 공유 창이 뜨도록)
  prepare(newBest, cleared) {
    const where = `${Run.label()} ${STAGES[G.stage].title}`;
    this.text = this.scoreText(G.score, newBest, where, cleared);
    this.card = null;
    try {
      const W = 540, H = 720, cv = document.createElement('canvas'); cv.width = W * 2; cv.height = H * 2;
      const c = cv.getContext('2d'); c.scale(2, 2);
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, STAGES[G.stage].sky[0]); g.addColorStop(1, STAGES[G.stage].sky[1]);
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 90; i++) { c.globalAlpha = Math.random() * 0.8 + 0.2; c.fillStyle = '#fff'; c.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
      c.globalAlpha = 1;
      const F = I18n.font(), tx = (s, y, size, color, font = F.display) => { c.font = `${size}px ${font}`; c.textAlign = 'center'; c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillText(s, W / 2 + 2, y + 3, W - 40); c.fillStyle = color; c.fillText(s, W / 2, y, W - 40); };
      tx(t('eyebrow'), 70, 18, '#c6ff4d', F.body);
      tx(t('title'), 130, 64, '#ffffff');
      const boss = WORLDS[STAGES[G.stage].world].boss;
      c.save(); c.translate(W / 2, 270); c.scale(2.2, 2.2); (BOSSES[boss] || ENEMIES[boss]).draw(c, 1.2, { phase: 0 }); c.restore();
      [['mosquito', 90, 400], ['ladybug', 450, 390], ['spider', 110, 220], ['firefly', 440, 230]].forEach(([k, x, y]) => { c.save(); c.translate(x, y); c.scale(2, 2); ENEMIES[k].draw(c, 0.5, {}); c.restore(); });
      c.save(); c.translate(W / 2, 430); c.scale(2.4, 2.4); Ships.cur.draw(c, 0.3); c.restore();
      if (newBest) { c.fillStyle = '#ffd23f'; c.beginPath(); c.roundRect(W / 2 - 70, 480, 140, 34, 17); c.fill(); tx(t('cardBest'), 505, 20, '#3a2a00', F.body); }
      tx(this.comma(G.score), 590, 72, '#ffffff');
      tx(where, 635, 22, '#c6ff4d', F.body);
      // 난이도 표시 (어려움은 빨강, 쉬움은 초록)
      const dc = { easy: '#2de2a6', normal: '#ffd23f', hard: '#ff2d55', nightmare: '#c77dff' }[G.diff];
      c.strokeStyle = dc; c.lineWidth = 2; c.beginPath(); c.roundRect(W / 2 - 60, 148, 120, 30, 15); c.stroke();
      tx(t('diff_' + G.diff), 170, 18, dc, F.body);
      tx('Google Play', 690, 15, 'rgba(255,255,255,0.6)', F.body);
      cv.toBlob(b => { this.card = b; }, 'image/png');
    } catch (e) { console.warn('자랑하기 그림 만들기 실패:', e); this.card = null; }
  },

  // 공유 창을 연다. 그림을 못 보내는 곳이면 글만, 그것도 안 되면 글을 복사해 둔다.
  async share(text, image) {
    // 앱: 안드로이드 웹뷰에는 navigator.share 가 없어서 Capacitor Share 플러그인을 쓴다.
    // 그림은 앱 캐시 폴더에 파일로 저장한 뒤 그 파일을 넘긴다 (Filesystem 플러그인)
    const P = window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform() && Capacitor.Plugins;
    if (P && P.Share) {
      let files;
      if (image && P.Filesystem) {
        try {
          const data = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(image); });
          files = [(await P.Filesystem.writeFile({ path: 'galaxy-pest-control.png', data, directory: 'CACHE' })).uri];
        } catch (e) { files = undefined; }
      }
      try { await P.Share.share({ text, files, dialogTitle: t('title') }); }
      catch (e) { if (!/cancel/i.test((e && e.message) || '')) toast(t('shareFail')); }
      return;
    }
    if (navigator.share) {
      if (image) {
        try {
          const files = [new File([image], 'bugbuster.png', { type: 'image/png' })];
          if (!navigator.canShare || navigator.canShare({ files })) { await navigator.share({ text, files }); return; }
        } catch (e) { if (e.name === 'AbortError') return; }
      }
      try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(text); toast(t('copied')); }
    catch (e) { toast(t('shareFail')); }
  },
  brag() { return this.share(this.text, this.card); },
  invite() { return this.share(this.inviteText, null); },
};

function toast(msg) {
  // 결과 화면을 가리지 않게: 닫힌 뒤에 하나씩 보여 준다
  if (typeof G !== 'undefined' && (G.state === 'over' || G.state === 'ending')) { (toast.q = toast.q || []).push(msg); toast.q.length = Math.min(3, toast.q.length); clearInterval(toast.w); toast.w = setInterval(() => { if (G.state === 'over' || G.state === 'ending') return; if (!toast.q.length) { clearInterval(toast.w); return; } toast(toast.q.shift()); }, 1300); return; }
  // 대장·보스와 싸우는 중에는 이름과 체력 막대를 가리지 않게 기다린다
  if (typeof G !== 'undefined' && G.state !== 'title' && G.phase === 'boss' && G.p) { (toast.b = toast.b || []).push(msg); if (!toast.bw) toast.bw = setInterval(() => { if (G.phase === 'boss' && G.p && G.state !== 'over' && G.state !== 'ending') return; const m = toast.b.shift(); if (!toast.b.length) { clearInterval(toast.bw); toast.bw = 0; } if (m) toast(m); }, 1500); return; }
  const el = $('toast'); el.textContent = msg; el.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => { el.hidden = true; }, 2600);
}
