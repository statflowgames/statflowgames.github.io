// 끝없는 이사 화면: 힘·채움 막대, 보내기, 도구 고르기, 결과. 규칙은 endless.js
import * as E from './endless.js?v=1224100335';
import { icon } from './icons.js?v=1224100335';

const DAYGIFT = 3; // 오늘의 도전을 처음 끝내면 받는 별
export function makeRun(app) {
  const { $, t, game, save, store, modal, toast, Sound, Buzz } = app;
  let run = null, busy = false, arm = 0, shown = 0;
  const best = () => save.run ||= { best: 0, sent: 0, plays: 0, perfect: 0, total: 0 };
  const num = n => n.toLocaleString('en-US');

  function menu() { // 마음대로 이사 / 오늘의 도전
    if (!save.seen.run) { start(); return; }
    const d = app.dayNo(), m = E.modOf(d), D = save.dayRun?.d === d ? save.dayRun : null;
    const w = who(), lk = ownable(), F = save.flash?.best;
    modal(`<h2>${t('run')}</h2><div class="tools"><button data-r="crew" class="crewrow${lk ? ' new' : ''}"><canvas width="130" height="130"></canvas><span><i>${t('crew')}</i><b>${t('C_' + w)}</b><small>${t('c_' + w)}</small></span></button><button data-r="free">${icon('truck', 50)}<span><b>${t('freeRun')}</b><small>${best().best ? `${t('bestN')} ${num(best().best)}` : t('runTag')}</small></span></button><button data-r="flash" class="fl">${icon('early', 50)}<span><b>${t('flash')}</b><small>${F ? `${t('bestN')} ${num(F)}` : t('flashTag')}</small></span></button>
      <button data-r="day" class="today">${app.portrait(E.MODS[m].who)}<span><i>${t('modToday')}</i><b>${t('M_' + m)}</b><small>${t('m_' + m)}</small><small class="tb">${D ? `${icon('trophy', 16)} ${t('todayBest')} ${num(D.best)}` : `★ +${DAYGIFT}`}</small></span></button></div><div class="btns"><button class="btn" data-a="close">${t('later')}</button></div>`);
    app.$$('#layer [data-r]').forEach(b => { b.onclick = () => { if (b.dataset.r === 'crew') { Sound.play('click'); crews(); return; } $('#layer').classList.add('off'); b.dataset.r === 'flash' ? flash() : app.beginRun(b.dataset.r === 'day'); }; });
    app.drawHam($('#layer .crewrow canvas'), 'idle');
  }
  // ---------- 일꾼 ----------
  const who = () => E.CREW[save.crew] ? save.crew : 'ham', owns = k => !E.CREW[k].cost || save.crews?.[k];
  const ownable = () => Object.keys(E.CREW).some(k => !owns(k) && E.CREW[k].cost <= app.wallet());
  const medals = k => E.MEDAL.filter(n => (save.crewBest?.[k] || 0) >= n).length;
  function crews(sel = who()) {
    const own = owns(sel), c = E.CREW[sel].cost, m = medals(sel);
    modal(`<h2>${t('crew')} <small class="wal">★ ${app.wallet()}</small></h2><canvas class="ham" width="260" height="280"></canvas><b class="cname">${t('C_' + sel)}</b><p class="cdesc">${t('c_' + sel)}</p>
      <p class="medals">${E.MEDAL.map((n, i) => `<span class="${i < m ? 'on' : ''}">${icon('trophy', 26)}<small>${n}</small></span>`).join('')}<br><small>${t('medalTip')}</small></p>
      <div class="hats crew">${Object.keys(E.CREW).map(k => `<button data-c="${k}" class="${k === sel ? 'on' : ''}${owns(k) ? '' : ' no'}" aria-label="${t('C_' + k)}"><canvas width="120" height="120"></canvas>${owns(k) ? '' : `<small class="${E.CREW[k].cost <= app.wallet() ? 'can' : ''}">★${E.CREW[k].cost}</small>`}</button>`).join('')}</div>
      <div class="btns"><button class="btn main" id="crewOk">${own ? t('crewGo') : `${t('crewHire')} ★${c}`}</button></div>`);
    app.drawHam($('#layer .ham'), own ? 'cheer' : 'idle', sel);
    app.$$('#layer [data-c]').forEach(b => { app.drawHam(b.querySelector('canvas'), 'idle', b.dataset.c); b.onclick = () => { Sound.play('rot'); crews(b.dataset.c); }; });
    $('#crewOk').onclick = () => {
      if (!own) {
        if (c > app.wallet()) { Sound.play('bad'); toast(t('need', { n: c - app.wallet() })); return; }
        (save.crews ||= {})[sel] = 1; save.spent += c; Sound.play('buy'); app.Buzz.go(20);
      } else Sound.play('click');
      save.crew = sel; app.setCrew(sel); store(); own ? menu() : crews(sel);
    };
  }
  // ---------- 60초 포장 ----------
  function flash() {
    app.clearMode(); const go = () => { run = E.newRun(newSeed(), null, null, true); busy = false; shown = 0; tickN = 99; enter(); keep(); game.pop(t('flash') + '!', game.W / 2, game.H * 0.3, '#fff3c4', 30); };
    if (save.seen.flash) { go(); return; }
    save.seen.flash = 1; store();
    modal(`<h2>${t('flash')}</h2><div class="how"><p>${icon('early', 34)}<span>${t('fl1')}</span></p><p>${icon('truck', 34)}<span>${t('fl2')}</span></p><p>${icon('trash', 34)}<span>${t('fl3', { n: E.FLASHLOSS })}</span></p></div><div class="btns"><button class="btn main" id="flGo">${t('duelGo')}</button></div>`);
    $('#flGo').onclick = () => { Sound.play('click'); $('#layer').classList.add('off'); go(); };
  }
  let tickN = 99, last = 0;
  setInterval(() => { // 창이 열려 있거나 화면을 떠나면 시간도 멈춘다
    const n = performance.now(), dt = Math.min(400, n - last) / 1000; last = n;
    if (!run?.flash || document.hidden || !$('#layer').classList.contains('off') || busy || $('#play').classList.contains('off')) return;
    run.left -= dt; const s = Math.ceil(run.left); if (s !== tickN) { if (s <= 5 && s > 0 && s < tickN) Sound.play('tick'); tickN = s; clock(); if (save.mid?.run?.flash) { save.mid.run.left = run.left; store(); } }
    if (run.left <= 0) { run.left = 0; timeUp(); }
  }, 100);
  function clock() { const s = Math.max(0, Math.ceil(run.left)); $('#pwNum').textContent = s; $('#runPw').classList.toggle('low', s <= 10); $('#pwBar').innerHTML = `<u style="width:${Math.min(100, run.left / E.FLASH * 100)}%"></u>`; }
  function timeUp() { // 땡! 보낼 수 있는 상자는 마지막으로 쳐 준다
    if (game.busy) { setTimeout(() => run?.flash && run.left <= 0 && !busy && timeUp(), 120); return; }
    busy = true; const st = game.st, ok = st.broken == null && E.fill(st) >= E.need(run); game.pop(t('timeUp'), game.W / 2, game.H * 0.36, '#ffd84d', 36); Buzz.go([40, 40, 40]);
    if (ok) { app.packed(st.placed); E.send(run, st); count(); } setTimeout(() => finish(), 900);
  }
  const newSeed = () => Math.floor(Math.random() * 4294967296);
  function duel(d) { app.setCrew(d.crew); start(false, d); } // 친구와 같은 씨앗·같은 일꾼으로
  function start(day, d) { run = day ? E.dayRun(app.dayNo()) : E.newRun(d ? d.seed : newSeed(), null, d ? d.crew : who()); if (d) run.duel = { ...d }; best().plays++; busy = false; shown = 0; enter(); if (!save.seen.run) guide(); else if (day) { const k = E.MODS[run.mod].t; if (k && !save.seen[k]) app.showKind(k); else game.pop(t('M_' + run.mod), game.W / 2, game.H * 0.3, '#fff3c4', 28); } if (E.CREW[run.crew]?.pick) { keep('pick'); pick(); } }
  function resume(m) { // 하던 이사 이어하기
    run = { base: 1, fuse: {}, boss: null, bosses: 0, bossAt: -1, ...m.run }; tickN = 99; run.R = run.s != null ? E.seeded(run) : Math.random; if (run.duel) app.setCrew(run.crew); busy = false; shown = run.score; enter(m.g); const w = run.wait; run.wait = false; if (w) w === 'fork' ? fork() : w === 'boss' ? meet() : pick(w === 'two' ? 2 : w === 'second' ? 1 : 0);
  }
  function enter(g) { game.speed = run.flash ? 1.5 : 1; $('#play').classList.toggle('flash', !!run.flash); app.openBox(run.lv, ''); if (g) game.restore(g); draw(); }
  const title = () => { $('#lvTitle b').innerHTML = `${icon('truck', 24)} ${run.sent}${run.boss ? ' ' + icon('boss', 24) : run.road ? ' ' + icon(run.road, 24) : ''}`; $('#lvTitle span').innerHTML = num(shown) + (run.duel ? ` <em class="${run.score > run.duel.p ? 'up' : ''}">/ ${num(run.duel.p)}</em>` : ''); };
  function draw() {
    if (!run || !game.st) return;
    if (!busy) E.feed(run, game.st.next);
    const pw = busy ? run.energy : E.power(run, game.st), f = busy ? 0 : E.fill(game.st), need = E.need(run), ok = !busy && f >= need, pf = ok && E.isPerfect(run, f);
    title();
    if (run.flash) clock(); else {
    $('#pwBar').innerHTML = Array.from({ length: run.max }, (_, i) => `<i class="${i < pw ? 'on' : ''}"></i>`).join('');
    $('#pwNum').textContent = pw; $('#runPw').classList.toggle('low', pw <= 3); }
    $('#fillIn').style.width = Math.round(f * 100) + '%'; $('#fillIn').className = pf ? 'pf' : ok ? 'ok' : ''; $('#fillMark').style.left = Math.round(need * 100) + '%';
    const s = $('#bSend'); s.className = 'send' + (pf ? ' pf' : ok ? ' ok' : ''); s.disabled = busy;
    s.innerHTML = ok ? `${icon('truck', 26)}<b>${t('send')}</b><small>${run.flash ? `+${E.flashGain(run, f)}${icon('early', 16)}` : `${sign(E.gain(run, f) - E.tired(run))}${icon('bolt', 15)}`}</small>` : `${icon('trash', 22)}<b>${t('dump')}</b><small>−${run.flash ? E.FLASHLOSS + icon('early', 16) : E.LOSS + icon('bolt', 15)}</small>`;
    $('#bUndo').innerHTML = `${icon('undo', 22)} ${run.flash ? '∞' : run.undo}`; $('#bUndo').disabled = busy || !run.undo || !game.hist.length;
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
    arm = 0; if (!busy && run && game.st && E.power(run, game.st) <= 0 && !game.busy && E.revive(run)) { clutch(); }
    draw(); if (busy) return;
    keep();
    if (!game.busy && E.isOver(run, game.st)) setTimeout(() => { if (run && !busy && !game.busy && E.isOver(run, game.st)) finish(); }, 500);
  }
  function keep(wait) { const { R, ...r } = run; save.mid = { k: 'run', run: { ...r, wait: wait || false }, g: wait ? null : game.dump() }; store(); }
  const sign = n => n >= 0 ? '+' + n : '−' + -n;
  const count = () => { // 점수가 또르르 올라감
    if (!run || shown >= run.score) return; shown = Math.min(run.score, shown + Math.max(3, Math.ceil((run.score - shown) / 8))); title(); setTimeout(count, 35); };

  const clutch = () => { toast(t('revived')); Sound.play('buy'); Buzz.go([20, 40, 20]); };
  function send() {
    if (busy || game.busy || !run) return;
    const st = game.st, f = E.fill(st);
    if (f < E.need(run)) { // 덜 찼으면 비우기: 두 번 눌러야 한다
      if (Date.now() - arm > 2500) { arm = Date.now(); Sound.play('bad'); toast(t(run.flash ? 'flDump' : 'dumpAsk', { n: run.flash ? E.FLASHLOSS : E.LOSS })); return; }
      loseBox(st, dead => swap(false, dead)); return;
    }
    app.packed(st.placed); const r = E.send(run, st), L = game.L || game.layout(); busy = true;
    app.goal('send'); if (r.perfect) app.goal('perfect');
    if (r.perfect) { game.party(); Sound.play('win'); Buzz.go([20, 40, 30]); game.pop(t('perfect'), L.cx, L.cy - L.c, '#ffd84d', 38); } else Sound.play('row', Math.min(8, r.combo + 2));
    game.pop('+' + num(r.pts), L.cx, L.cy + L.c * 0.2, '#fff3c4', 30);
    if (r.asked && r.who != null) app.befriend(r.who, 1);
    if (r.boss) { app.goal('boss'); app.befriend(E.BOSS[r.boss].who, 2); game.party(); game.pop(t('bossDone'), L.cx, L.cy - L.c * 2.3, '#ffd84d', 30); Sound.play('boss'); }
    if (r.asked) { game.pop(t('askDone'), L.cx, L.cy - L.c * 1.7, '#b8f09a', 26); Sound.play('buy'); app.goal('ask'); }
    if (r.gold) game.pop('★ +' + r.gold * 60, L.cx + L.c, L.cy + L.c * 0.7, '#ffd84d', 22);
    if (r.pals) { app.goal('pals', r.pals); game.pop(t('pals', { n: r.pals }), L.cx - L.c, L.cy + L.c * 1.6, '#ff8fa3', 22); }
    if (r.combo > 1) game.pop(t('combo', { n: r.combo }), L.cx, L.cy + L.c * 1.1, '#ff9db0', 22);
    draw(); count(); swap(true, false, r.pick ? (r.boss ? 'two' : 'pick') : r.fork ? 'fork' : false, true);
  }
  function swap(ok, dead, choose, sent) {
    busy = true; draw();
    if (dead) { game.swapBox(false, () => finish()); return; }
    if (!sent) Sound.play('bad');
    game.swapBox(ok, () => { busy = false; next(choose); if (choose) { keep(choose); choose === 'fork' ? fork() : pick(choose === 'two' ? 2 : 0); } });
  }
  function loseBox(st, then) { // 상자를 잃음: 보험이나 비상 간식이 있으면 알려 준다
    const safe = run.tool.safe, hp = run.tool.heart, dead = E.lose(run, st);
    if (hp && !run.tool.heart) clutch(); else if (safe) { toast(t('saved')); Sound.play('buy'); } then(dead);
  }
  function fork() { // 갈림길: 다음 상자를 어디로 배달할까
    const two = E.roads(run);
    modal(`<h2>${t('pickRoad')}</h2><div class="tools roads">${two.map(k => `<button data-w="${k}">${icon(k, 50)}<span><b>${t('R_' + k)}</b><small>${t('r_' + k)}</small></span></button>`).join('')}</div>`);
    app.$$('#layer [data-w]').forEach(b => { b.onclick = () => {
      E.takeRoad(run, b.dataset.w); Sound.play('truck'); $('#layer').classList.add('off'); app.setBox(run.lv); game.load(run.lv); keep(); app.season(run.road === 'ice' ? 'snow' : null); meet();
      game.pop(t('R_' + run.road), game.W / 2, game.H * 0.42, '#fff3c4', 26);
    }; });
  }
  function next(choose) { app.season(null);
    app.setBox(run.lv); game.load(run.lv); game.hamSide = -1; Sound.play('power');
    if (!choose) meet();
  }
  function meet() { // 새 짐 소개 (고를 게 있으면 고른 다음에)
    if (run?.boss && run.bossSeen !== run.no) { boss(); return; }
    if (run?.lv.bump && !save.seen.bump) { setTimeout(() => app.showKind('bump'), 350); return; }
    if (run?.boss === 'lock' && !save.seen.key) { setTimeout(() => app.showKind('key'), 350); return; }
    if (run?.fresh) { const k = run.fresh; if (!save.seen[k]) setTimeout(() => app.showKind(k), 350); else game.pop(t(k + '_n') + '!', game.W / 2, game.H * 0.3, '#fff3c4', 26); }
  }
  function boss() { // 특별 배달 손님이 온다
    const k = run.boss; keep('boss'); Sound.play('boss'); Buzz.go([30, 40, 30]);
    modal(`<p class="bosstag">${icon('boss', 26)} ${t('bossTitle')}</p><div class="who">${app.portrait(E.BOSS[k].who, 'ask')}</div><h2>${t('X_' + k)}</h2><p class="say">${t('x_' + k)}</p><p class="gift">${t('bossGift')}</p><div class="btns"><button class="btn main" id="bossGo">${t('bossGo')}</button></div>`);
    $('#layer .card').classList.add('bosscard');
    $('#bossGo').onclick = () => { Sound.play('click'); $('#layer').classList.add('off'); run.bossSeen = run.no; app.setBox(run.lv); game.load(run.lv); keep(); meet(); };
  }
  function broke() { // 유리가 깨짐 → 상자를 잃는다
    toast(run.flash ? t('flLost', { n: E.FLASHLOSS }) : t(run.tool.safe ? 'saved' : 'lost', { n: E.LOSS })); Buzz.go([70, 40, 90]);
    const st = game.st; busy = true; draw();
    setTimeout(() => { if (game.st !== st || !run) return; loseBox(st, dead => swap(false, dead, false, true)); }, 700);
  }
  function pick(two = 0) { // 도구 셋 중 하나. two: 2 = 두 개 중 첫째, 1 = 둘째
    const c = E.choices(run, two === 1); if (!c.length) { meet(); return; }
    modal(`<h2>${two ? `${t('pickTwo')} <small class="wal">${3 - two}/2</small>` : t('pickTool')}</h2><div class="tools">${c.map(k => { const fz = E.fuseWith(run, k); return `<button data-t="${k}" class="${fz ? 'fz' : ''}">${icon(k, 46)}<span>${fz ? `<i>${icon(E.FUSE[fz].find(x => x !== k), 20)} + ${icon(k, 20)} ${t('fuseBadge')}</i>` : ''}<b>${t('T_' + k)}</b><small>${t('t_' + k)}</small></span>${run.tool[k] ? `<em>×${run.tool[k] + 1}</em>` : ''}</button>`; }).join('')}</div>`);
    app.$$('#layer [data-t]').forEach(b => { b.onclick = () => {
      const fz = E.take(run, b.dataset.t); Sound.play('buy'); $('#layer').classList.add('off');
      game.load(run.lv); app.setBox(run.lv); const then = () => { if (two === 2) { keep('second'); pick(1); } else { keep(); meet(); } };
      if (fz) { keep(two === 2 ? 'second' : false); fused(fz, then); } else then();
    }; });
  }
  function fused(k, then) { // 도구 합체 축하
    const [a, b] = E.FUSE[k]; (save.fuse ||= {})[k] = 1; store(); Sound.play('fuse'); Buzz.go([20, 40, 60]);
    modal(`<h2>${t('fuseNew')}</h2><div class="fusing"><span>${icon(a, 64)}</span><span>${icon(b, 64)}</span><b>${icon('f_' + k, 104)}</b></div><b class="cname">${t('F_' + k)}</b><p class="cdesc">${t('f_' + k)}</p><p class="modname">${t('fuseN', { n: Object.keys(save.fuse).length, m: Object.keys(E.FUSE).length })}</p><div class="btns"><button class="btn main" id="fzOk">${t('ok')}</button></div>`);
    $('#fzOk').onclick = () => { Sound.play('click'); $('#layer').classList.add('off'); then(); };
  }
  function finish() {
    if (!run) return;
    const r = run, B = best(), today = r.mod && r.day === app.dayNo(); let st = E.starsFor(r), D = null, rec;
    run = null; busy = false; save.mid = null; game.speed = 1; $('#play').classList.remove('flash');
    if (r.mod) { // 도전은 그날의 최고 점수로 따로 센다
      if (today && save.dayRun?.d !== r.day) { save.dayRun = { d: r.day, best: 0 }; st += DAYGIFT; }
      D = today ? save.dayRun : { best: r.score }; rec = r.score > D.best; D.best = Math.max(D.best, r.score);
    } else if (r.flash) { D = save.flash ||= { best: 0, plays: 0 }; D.plays++; rec = r.score > D.best; D.best = Math.max(D.best, r.score); app.goal('flash');
    } else { rec = r.score > B.best; B.best = Math.max(B.best, r.score); } if (!r.flash) B.sent = Math.max(B.sent, r.sent); B.total += r.sent; B.perfect += r.perfect; let md = 0;
    const won = r.duel && r.score > r.duel.p, ds = r.duel && won && !(save.duels ||= []).includes(r.duel.seed) ? 3 : 0;
    if (ds) { save.duels = [...save.duels, r.duel.seed].slice(-60); app.goal('duel'); st += ds; } if (r.duel) app.setCrew(who());
    if (r.crew && owns(r.crew)) { const CB = save.crewBest ||= {}, had = medals(r.crew); CB[r.crew] = Math.max(CB[r.crew] || 0, r.sent); for (let i = had; i < medals(r.crew); i++) md += E.MEDALPAY[i]; }
    save.bonus += st + md; store(); if (!r.flash) app.goal('run');
    Sound.play(rec ? 'win' : 'over'); if (rec) game.party();
    modal(`<canvas class="ham" width="260" height="260"></canvas><h2>${r.duel ? t(won ? 'duelWin' : 'duelLose') : rec ? t('newBest') : t('runOver')}</h2>${r.duel ? `<p class="modname">${t('duelVs', { n: num(r.duel.p) })}</p>` : ''}${r.flash ? `<p class="modname">${t('flash')}</p>` : ''}${r.mod ? `<p class="modname">${t('modToday')} · ${t('M_' + r.mod)}</p>` : ''}<div class="bigscore">${num(r.score)}</div>
      <div class="facts"><span>${icon('truck', 26)}<b>${r.sent}</b><small>${t('sentN')}</small></span><span>${icon('gold', 26)}<b>${r.perfect}</b><small>${t('perfectN')}</small></span><span>${icon('trophy', 26)}<b>${num(D ? D.best : B.best)}</b><small>${t(D && r.mod ? 'todayBest' : 'bestN')}</small></span></div>
      ${Object.keys(r.tool).length ? `<div class="had">${Object.entries(r.tool).map(([k, n]) => icon(k, 26) + (n > 1 ? `<small>×${n}</small>` : '')).join('')}${Object.keys(r.fuse || {}).map(k => icon('f_' + k, 32)).join('')}</div>` : ''}
      ${md ? `<p class="gift">${icon('trophy', 22)} ${t('C_' + r.crew)} ★ +${md}</p>` : ''}${st ? `<p class="gift">★ ${t('gift', { n: st })}</p>` : ''}
      <div class="btns"><button class="btn" data-a="menu">${t('list')}</button><button class="btn" id="brag">${icon('share', 20)} ${t('brag')}</button><button class="btn main" id="reRun">${t('again')}</button></div>`);
    $('#reRun').onclick = () => { $('#layer').classList.add('off'); if (r.flash) flash(); else if (r.duel) duel(r.duel); else app.beginRun(!!today); }; $('#brag').onclick = () => brag(r);
    app.drawHam($('#layer .ham'), rec || won ? 'cheer' : 'carry');
  }
  async function brag(r) { // 점수 카드를 그림으로 보낸다. 그림을 못 보내는 기기는 글과 주소만
    const W = 900, c = Object.assign(document.createElement('canvas'), { width: W, height: W }), g = c.getContext('2d'), h = Object.assign(document.createElement('canvas'), { width: 470, height: 470 });
    const F = getComputedStyle(document.body).fontFamily, line = (s, y, px, col) => { g.fillStyle = col; do g.font = `${px}px ${F}`; while (g.measureText(s).width > W - 110 && (px -= 4) > 20); g.fillText(s, W / 2, y); };
    g.fillStyle = '#f8dcae'; g.fillRect(0, 0, W, W); g.fillStyle = '#fff8ea'; g.beginPath(); g.roundRect(34, 34, W - 68, W - 68, 56); g.fill();
    app.drawHam(h, 'cheer', r.crew || undefined, true); g.drawImage(h, (W - 470) / 2, 130); g.textAlign = 'center';
    line(t('title'), 112, 50, '#8d6a4a'); line(num(r.score), 716, 140, '#e07a3e'); line(`${t(r.flash ? 'flash' : r.mod ? 'M_' + r.mod : 'run')} · ${t('sentN')} ${r.sent}`, 796, 46, '#6b3f1f');
    const url = location.origin + location.pathname + (r.seed != null && !r.mod && !r.flash ? `?r=${r.seed.toString(36)}-${Object.keys(E.CREW).indexOf(r.crew)}-${r.score.toString(36)}` : ''), text = t(r.mod || r.flash ? 'bragMsg' : 'duelMsg', { x: t(r.flash ? 'flash' : r.mod ? 'M_' + r.mod : 'run'), n: r.sent, p: num(r.score) });
    app.sendPic(c, text, url);
  }
  function guide() {
    save.seen.run = 1; store();
    modal(`<h2>${t('run')}</h2><div class="how"><p>${icon('truck', 34)}<span>${t('how1')}</span></p><p>${icon('bolt', 34)}<span>${t('how2')}</span></p><p>${icon('gold', 34)}<span>${t('how3')}</span></p><p>${icon('stamp', 34)}<span>${t('how4')}</span></p><p>${icon('pal', 34)}<span>${t('how5')}</span></p></div><div class="btns"><button class="btn main" data-a="close">${t('ok')}</button></div>`);
  }
  function undo() { if (!run || busy || !run.undo) return; if (game.undo()) { if (!run.flash) run.undo--; draw(); keep(); } }
  function skip() { if (!run || busy || game.busy || !run.skip) return; run.skip--; run.lv.items.splice(game.st.next, 1); E.feed(run, game.st.next); game.rot = 0; game.px = null; game.fitPos(); Sound.play('rot'); game.changed(); }
  return { menu, flash, crews, duel, ownable, start, resume, change, broke, send, undo, skip, draw, guide, canTilt: () => !busy && E.power(run, game.st) > 0, get on() { return !!run; }, get run() { return run; }, leave() { if (run?.duel) app.setCrew(who()); if (run?.flash) save.mid = null; run = null; busy = false; game.speed = 1; $('#play').classList.remove('flash'); } };
}
