// 끝없는 이사 화면: 힘·채움 막대, 보내기, 도구 고르기, 결과. 규칙은 endless.js
import * as E from './endless.js?v=1223225309';
import { icon } from './icons.js?v=1223225309';

export function makeRun(app) {
  const { $, t, game, save, store, modal, toast, Sound, Buzz } = app;
  let run = null, busy = false, arm = 0, shown = 0;
  const best = () => save.run ||= { best: 0, sent: 0, plays: 0, perfect: 0, total: 0 };
  const num = n => n.toLocaleString('en-US');

  function start() { run = E.newRun(); best().plays++; busy = false; shown = 0; enter(); if (!save.seen.run) guide(); }
  function resume(m) { // 하던 이사 이어하기
    run = { ...m.run, R: Math.random }; busy = false; shown = run.score; enter(m.g); if (run.wait) { run.wait = false; pick(); }
  }
  function enter(g) { app.openBox(run.lv, ''); if (g) game.restore(g); draw(); }
  const title = () => { $('#lvTitle b').innerHTML = `${icon('truck', 24)} ${run.sent}`; $('#lvTitle span').textContent = `${num(shown)}`; };
  function draw() {
    if (!run || !game.st) return;
    if (!busy) E.feed(run, game.st.next);
    const pw = busy ? run.energy : E.power(run, game.st), f = busy ? 0 : E.fill(game.st), need = E.need(run), ok = !busy && f >= need, pf = ok && E.isPerfect(run, f);
    title();
    $('#pwBar').innerHTML = Array.from({ length: run.max }, (_, i) => `<i class="${i < pw ? 'on' : ''}"></i>`).join('');
    $('#pwNum').textContent = pw; $('#runPw').classList.toggle('low', pw <= 3);
    $('#fillIn').style.width = Math.round(f * 100) + '%'; $('#fillIn').className = pf ? 'pf' : ok ? 'ok' : ''; $('#fillMark').style.left = Math.round(need * 100) + '%';
    const s = $('#bSend'); s.className = 'send' + (pf ? ' pf' : ok ? ' ok' : ''); s.disabled = busy;
    s.innerHTML = ok ? `${icon('truck', 26)}<b>${t('send')}</b><small>+${E.gain(run, f)}${icon('bolt', 15)}</small>` : `${icon('trash', 22)}<b>${t('dump')}</b><small>−${E.LOSS}${icon('bolt', 15)}</small>`;
    $('#bUndo').innerHTML = `${icon('undo', 22)} ${run.undo}`; $('#bUndo').disabled = busy || !run.undo || !game.hist.length;
    const a = run.ask, A = $('#ask'); A.classList.toggle('off', !a || busy); if (!a || busy) A.dataset.k = '';
    if (a && !busy) {
      const [v, done] = E.askState(run, game.st), key = `${run.no}|${v}|${done}|${t('ask_' + a.k)}|${a.t}|${a.n}|${a.who}`;
      if (A.dataset.k !== key) { if (A.dataset.k?.split('|')[0] !== String(run.no)) { A.classList.remove('in'); void A.offsetWidth; A.classList.add('in'); }
        A.dataset.k = key; A.classList.toggle('done', done);
        A.innerHTML = `${app.portrait(a.who)}<span>${t('ask_' + a.k, { x: a.t ? t(a.t + '_n') : '', n: a.n })}<small>${a.k === 'type' ? `${v}/${a.n}` : a.k === 'full' ? v + '%' : `${v}/${a.n}`} · +${E.ASK}${icon('bolt', 13)}</small></span>`; }
    }
    $('#bSkip').innerHTML = `${icon('skip', 22)} ${run.skip}`; $('#bSkip').disabled = busy || !run.skip;
  }
  function change() { // 한 수 둘 때마다
    arm = 0; draw(); if (busy) return;
    keep();
    if (!game.busy && E.isOver(run, game.st)) setTimeout(() => { if (run && !busy && !game.busy && E.isOver(run, game.st)) finish(); }, 500);
  }
  function keep(wait) { const { R, ...r } = run; save.mid = { k: 'run', run: { ...r, wait: !!wait }, g: wait ? null : game.dump() }; store(); }
  const count = () => { // 점수가 또르르 올라감
    if (!run || shown >= run.score) return; shown = Math.min(run.score, shown + Math.max(3, Math.ceil((run.score - shown) / 8))); title(); setTimeout(count, 35); };

  function send() {
    if (busy || game.busy || !run) return;
    const st = game.st, f = E.fill(st);
    if (f < E.need(run)) { // 덜 찼으면 비우기: 두 번 눌러야 한다
      if (Date.now() - arm > 2500) { arm = Date.now(); Sound.play('bad'); toast(t('dumpAsk', { n: E.LOSS })); return; }
      swap(false, E.lose(run, st)); return;
    }
    const r = E.send(run, st), L = game.L || game.layout(); busy = true;
    app.goal('send'); if (r.perfect) app.goal('perfect');
    if (r.perfect) { game.party(); Sound.play('win'); Buzz.go([20, 40, 30]); game.pop(t('perfect'), L.cx, L.cy - L.c, '#ffd84d', 38); } else Sound.play('row', Math.min(8, r.combo + 2));
    game.pop('+' + num(r.pts), L.cx, L.cy + L.c * 0.2, '#fff3c4', 30);
    if (r.asked) { game.pop(t('askDone'), L.cx, L.cy - L.c * 1.7, '#b8f09a', 26); Sound.play('buy'); app.goal('ask'); }
    if (r.gold) game.pop('★ +' + r.gold * 60, L.cx + L.c, L.cy + L.c * 0.7, '#ffd84d', 22);
    if (r.combo > 1) game.pop(t('combo', { n: r.combo }), L.cx, L.cy + L.c * 1.1, '#ff9db0', 22);
    draw(); count(); swap(true, false, r.pick, true);
  }
  function swap(ok, dead, choose, sent) {
    busy = true; draw();
    if (dead) { game.swapBox(false, () => finish()); return; }
    if (!sent) Sound.play('bad');
    game.swapBox(ok, () => { busy = false; if (choose) keep(true); next(); if (choose) pick(); });
  }
  function next() {
    app.setBox(run.lv); game.load(run.lv); game.hamSide = -1; Sound.play('power');
    if (run.fresh) { const k = run.fresh; if (!save.seen[k]) setTimeout(() => app.showKind(k), 350); else game.pop(t(k + '_n') + '!', game.W / 2, game.H * 0.3, '#fff3c4', 26); }
  }
  function broke() { // 유리가 깨짐 → 상자를 잃는다
    const y = game.st.why || {}; toast(t('lost', { n: E.LOSS })); Buzz.go([70, 40, 90]); void y;
    const st = game.st; busy = true; draw();
    setTimeout(() => { if (game.st !== st || !run) return; const dead = E.lose(run, st); swap(false, dead, false, true); }, 700);
  }
  function pick() { // 도구 셋 중 하나
    const c = E.choices(run); if (!c.length) return;
    modal(`<h2>${t('pickTool')}</h2><div class="tools">${c.map(k => `<button data-t="${k}">${icon(k, 46)}<span><b>${t('T_' + k)}</b><small>${t('t_' + k)}</small></span>${run.tool[k] ? `<em>×${run.tool[k] + 1}</em>` : ''}</button>`).join('')}</div>`);
    app.$$('#layer [data-t]').forEach(b => { b.onclick = () => {
      E.take(run, b.dataset.t); Sound.play('buy'); $('#layer').classList.add('off');
      game.load(run.lv); app.setBox(run.lv); toolRow(); keep();
    }; });
  }
  const toolRow = () => {};
  function finish() {
    if (!run) return;
    const r = run, B = best(), rec = r.score > B.best, st = E.starsFor(r); run = null; busy = false; save.mid = null;
    B.best = Math.max(B.best, r.score); B.sent = Math.max(B.sent, r.sent); B.total += r.sent; B.perfect += r.perfect; save.bonus += st; store(); app.goal('run');
    Sound.play(rec ? 'win' : 'over'); if (rec) game.party();
    modal(`<canvas class="ham" width="260" height="260"></canvas><h2>${rec ? t('newBest') : t('runOver')}</h2><div class="bigscore">${num(r.score)}</div>
      <div class="facts"><span>${icon('truck', 26)}<b>${r.sent}</b><small>${t('sentN')}</small></span><span>${icon('gold', 26)}<b>${r.perfect}</b><small>${t('perfectN')}</small></span><span>${icon('trophy', 26)}<b>${num(B.best)}</b><small>${t('bestN')}</small></span></div>
      ${Object.keys(r.tool).length ? `<div class="had">${Object.entries(r.tool).map(([k, n]) => icon(k, 26) + (n > 1 ? `<small>×${n}</small>` : '')).join('')}</div>` : ''}
      ${st ? `<p class="gift">★ ${t('gift', { n: st })}</p>` : ''}
      <div class="btns"><button class="btn" data-a="menu">${t('list')}</button><button class="btn main" data-a="run">${t('again')}</button></div>`);
    app.drawHam($('#layer .ham'), rec ? 'cheer' : 'carry');
  }
  function guide() {
    save.seen.run = 1; store();
    modal(`<h2>${t('run')}</h2><div class="how"><p>${icon('truck', 34)}<span>${t('how1')}</span></p><p>${icon('bolt', 34)}<span>${t('how2')}</span></p><p>${icon('gold', 34)}<span>${t('how3')}</span></p><p>${icon('stamp', 34)}<span>${t('how4')}</span></p></div><div class="btns"><button class="btn main" data-a="close">${t('ok')}</button></div>`);
  }
  function undo() { if (!run || busy || !run.undo) return; if (game.undo()) { run.undo--; draw(); keep(); } }
  function skip() { if (!run || busy || game.busy || !run.skip) return; run.skip--; run.lv.items.splice(game.st.next, 1); E.feed(run, game.st.next); game.rot = 0; game.px = null; game.fitPos(); Sound.play('rot'); game.changed(); }
  return { start, resume, change, broke, send, undo, skip, draw, guide, canTilt: () => !busy && E.power(run, game.st) > 0, get on() { return !!run; }, get run() { return run; }, leave() { run = null; busy = false; } };
}
