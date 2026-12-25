// 은하 방역대 - 화면 전환 / UI / 메인 루프
const $ = id => document.getElementById(id);

const UI = {
  screens: ['title', 'dex', 'sel', 'rank', 'langSel', 'lv', 'pause', 'over', 'ending', 'lab', 'shipInfo', 'startSel', 'route', 'dailySel'],
  show(id) { this.screens.forEach(s => { $(s).hidden = s !== id; }); },
  hud(on) { $('pauseBtn').hidden = !on; $('bombBtn').hidden = !on; },
  showLevelUp(choices) {
    const box = $('cards'); box.innerHTML = '';
    // 출동 준비(연구소): 시작할 때 고르는 카드는 레벨업이 아니라 '출동 준비'
    // 처음 고르는 무기는 '출동 준비 · 무기 선택'
    $('lvNum').textContent = G.arm ? t('armEyebrow') : G.prep ? t('prepEyebrow') : `LEVEL ${G.p.level - G.pendingLv + 1}`;
    $('lvTitle').textContent = G.arm ? t('armTitle') : G.prep ? t('prepTitle') : 'LEVEL UP!';
    if (G.evoPick) $('lvTitle').textContent = t('evolved');
    const opened = performance.now();
    $('lvBuild').innerHTML = this.build(choices);
    choices.forEach(u => {
      const lv = G.p.lv[u.id] || 0, b = document.createElement('button');
      b.className = 'card' + (u.gold ? ' gold' : u.evo ? ' evo' : u.isNew ? ' new' : '');
      const tag = u.tag != null ? u.tag : u.max < 99 ? `Lv ${lv} → ${lv + 1}` : '';
      b.innerHTML = `<div class="ic">${Sprites.iconHtml(u.id, u.icon)}</div><div class="nm">${u.link && !u.evo ? '🔗 ' : ''}${u.name}${tag ? `<small>${tag}</small>` : ''}</div><div class="ds">${u.desc}</div>` +
        (u.hint ? `<div class="hint">${u.hint}</div>` : '');
      b.onclick = () => {
        if (performance.now() - opened < 300 || G.state !== 'levelup') return;
        applyUpgrade(u); $('lv').hidden = true;
      };
      box.appendChild(b);
    });
    // 카드 다시 뽑기(연구소): 판마다 정해진 횟수
    const rr = $('rerollBtn');
    rr.hidden = !(G.rerolls > 0) || !!G.evoPick || choices.length < 2;
    rr.textContent = t('reroll', { n: G.rerolls });
    rr.onclick = () => {
      if (performance.now() - opened < 300 || G.state !== 'levelup' || !(G.rerolls > 0)) return;
      G.rerolls--; Sound.play('select'); this.showLevelUp(upgradeChoices());
    };
    if (choices.some(u => u.gold)) Sound.play('chest');
    $('lv').hidden = false;
  },
  // 지금 가진 무기 4칸 + 장비 4칸. 진화 짝을 다 갖추면 반짝이고, 진화하면 금색
  build(choices) {
    const p = G.p, cur = new Set((choices || []).map(u => u.id));
    const cell = (kind, id) => {
      if (!id) return '<i class="slot empty"></i>';
      const w = kind === 'w', lv = w ? p.w[id] : p.ps[id], max = w ? W_MAX : P_MAX[id], evo = w && p.ev[id];
      const pair = w ? (p.ps[EVO[id]] || 0) > 0 && !evo : WEAPON_IDS.some(x => EVO[x] === id && p.w[x] && !p.ev[x]);
      const link = evo && Object.entries(SYN).some(([k, v]) => G.syn[k] && v.includes(id));
      return `<i class="slot${evo ? ' evo' : ''}${link ? ' link' : ''}${pair ? ' pair' : ''}${cur.has(kind + ':' + id) ? ' up' : ''}">${Sprites.iconHtml(kind + ':' + id, w ? W_ICON[id] : P_ICON[id])}<u style="width:${Math.min(100, lv / max * 100)}%"${lv >= max ? ' class="max"' : ''}></u></i>`;
    };
    const row = (kind, ids, n) => `<div>${Array.from({ length: Math.max(n, ids.length) }, (_, i) => cell(kind, ids[i])).join('')}</div>`;
    return row('w', Object.keys(p.w), W_SLOTS) + row('p', Object.keys(p.ps), P_SLOTS);
  },
  // 갈림길: 다음 월드 둘 중 하나 고르기
  showRoute(opts, done) {
    const box = $('routeList'), at = performance.now(); box.innerHTML = '';
    opts.forEach(o => {
      const b = document.createElement('button'), g = GIMMICKS[o.w], hot = Run.TIER[o.w];
      b.className = 'routecard' + (hot >= 2 ? ' hot' : '');
      b.innerHTML = `<img src="img/planet_w${o.w}.webp" alt=""><div><small>${'🔥'.repeat(hot + 1)}${Run.isNewWorld(o.w) ? ' <em>NEW</em>' : ''}</small><b>${WORLDS[o.w].title}</b><p>${g.name}</p>` +
        `<span>${Object.keys(o.b).map(k => `<i>${Route.ICON[k]}</i>`).join('')}</span></div>`;
      b.onclick = () => { if (performance.now() - at < 350) return; Sound.play('select'); $('route').hidden = true; done(o); };
      box.appendChild(b);
    });
    $('route').hidden = false;
  },
  // 결과 화면: 섹터 5칸 중 어디까지 갔는지 + 보스 체력이 얼마나 남았는지
  reachBar(won) {
    const best = Save.startMax(G.diff), B = G.boss;
    const nodes = Array.from({ length: Run.N }, (_, i) => {
      const w = G.plan[i], done = won || i < G.sec, here = !won && i === G.sec;
      return `<i class="${done ? 'done' : here ? 'here' : ''}">${here ? '💀' : done ? '✔' : i === Run.N - 1 ? '👑' : i + 1}</i>`;
    }).join('<s></s>');
    const left = !won && B ? Math.max(1, Math.ceil(B.hp / B.maxHp * 100)) : 0;
    return `<div class="nodes">${nodes}</div>` + (left ? `<div class="bossleft${left <= 25 ? ' close' : ''}"><span>${B.def.name}</span><div><u style="width:${left}%"></u></div><b>${left}%</b></div>` : '');
  },
  // 무기별로 준 피해 (많이 준 순서)
  dmgBars() {
    const rows = Object.entries(G.dmgBy).filter(([k]) => WEAPON_IDS.includes(k)).sort((a, b) => b[1] - a[1]).slice(0, 4), max = rows.length ? rows[0][1] : 1, all = Object.values(G.dmgBy).reduce((a, b) => a + b, 0) || 1;
    return rows.map(([k, v]) => `<div class="dbar${G.p.ev[k] ? ' evo' : ''}">${Sprites.iconHtml('w:' + k, W_ICON[k])}<div><u style="width:${v / max * 100}%"></u></div><small>${Math.round(v / all * 100)}%</small></div>`).join('');
  },
  // 다음 목표 하나: 가장 가까운 업적
  nearGoal() {
    const q = Feats.near(); if (!q) return '';
    return `<div class="goal${q.k >= 1 ? ' ready' : ''}"><span>${q.f.icon} ${Feats.label(q.f, q.g)}</span><small>${q.k >= 1 ? `💉 +${Feats.pay(q.f)}` : `${fmt(q.n)} / ${fmt(q.g)}`}</small><u style="width:${q.k * 100}%"></u></div>`;
  },
  // 결과 화면에서 목표를 눌러 바로 받기
  goal(id) {
    const el = $(id); el.innerHTML = this.nearGoal(); const g = el.querySelector('.goal.ready'); if (!g) return;
    g.onclick = () => { const q = Feats.near(); if (!q || !Feats.claim(q.f)) return; Sound.play('levelup'); this.vax(id === 'ovGoal' ? 'ovVax' : 'endVax'); syncLabBtn(); this.goal(id); };
  },
  togglePause() {
    if (G.state === 'play') { G.state = 'paused'; Sound.suspend(); $('pauseBuild').innerHTML = this.build(); $('pause').hidden = false; }
    else if (G.state === 'paused') { G.state = 'play'; Sound.resume(); $('pause').hidden = true; }
  },
  showOver(isBest) {
    $('ovScore').textContent = fmt(G.score);
    $('ovBest').hidden = !isBest;
    $('ovStage').textContent = STAGES[G.stage].title;
    $('ovReach').innerHTML = this.reachBar(false); $('ovDmg').innerHTML = this.dmgBars(); this.goal('ovGoal');
    $('ovKills').textContent = fmt(G.kills);
    $('ovCombo').textContent = G.maxCombo;
    $('ovLv').textContent = G.p.level;
    $('retryBtn').textContent = G.daily ? t('dailyRetry') : t('retry');
    $('restartBtn').hidden = true;
    // 부활은 게임당 1번, 보상형 광고가 준비됐을 때만
    $('reviveBtn').hidden = G.revived || !Ads.canRevive();
    $('reviveBtn').disabled = false; $('reviveBtn').textContent = t('revive');
    $('ovRankBtn').hidden = !RANKING_ENABLED;
    $('ovDiff').textContent = t('diff_' + G.diff) + (G.heat ? ` 🔥${G.heat}` : ''); $('ovDiff').className = 'difftag ' + G.diff;
    this.vax('ovVax');
    this.hud(false); this.show('over');
  },
  showEnding(isBest) {
    $('endScore').textContent = fmt(G.score);
    $('endBest').hidden = !isBest;
    $('endDiff').textContent = t('diff_' + G.diff) + (G.heat ? ` 🔥${G.heat}` : '') + (G.heatNew ? ` → 🔥${G.heatNew}` : '') + (G.masterNew ? ` · 👑 💉+${G.masterNew}` : ''); G.masterNew = 0; $('endDiff').className = 'difftag ' + G.diff;
    $('endDmg').innerHTML = this.dmgBars(); this.goal('endGoal');
    $('endKills').textContent = fmt(G.kills);
    $('endCombo').textContent = G.maxCombo;
    $('endLv').textContent = G.p.level;
    $('endDex').textContent = Save.count() + ' / 40';
    this.vax('endVax');
    this.hud(false); this.show('ending');
  },
  // 결과 화면의 백신 줄: 이번 판에 얻은 양, 보유량, 강화할 수 있으면 안내
  vax(id) {
    const el = $(id), rec = Lab.recommend(), dbl = Lab.canDouble();
    let recLine = '';
    // 연구소 추천 한 줄: 지금 살 수 있는 연구, 아니면 다음 연구까지 남은 백신
    if (rec) {
      const [name, desc] = tl('lab')[rec.r.id];
      recLine = rec.ok ? `<em>${t('labRec', { name, desc: desc.replace('{v}', rec.r.val(Lab.lv(rec.r.id) + 1)) })}</em>`
        : `<em class="next">${t('labNext', { name, n: fmt(rec.c - Lab.vax) })}</em>`;
    }
    el.innerHTML = `<span class="got">💉 +${fmt((G.vaxBanked || 0) + (G.vaxBonus || 0))}</span>` +
      (dbl ? `<button class="vax2" id="${id}X2">${Purchase.adFree ? t('vaxDoubleFree') : t('vaxDouble')}</button>` : '') +
      (G.vaxDoubled ? `<b class="x2">×2</b>` : '') +
      `<small>${t('vaxTotal', { n: fmt(Lab.vax) })}</small>` +
      // 아래 안내는 한 줄만 (작은 화면): 악몽 열림 > 이번 판에 새로 연 방역선 > 연구소 추천
      (G.dailyGot ? `<em class="ship">${t('dailyGot', { n: G.dailyGot })}</em>`
        : G.newArm ? `<em class="ship">${t('weaponNew', { name: `${W_ICON[G.newArm]} ${tl('weapons')[G.newArm][0]}` })}</em>`
        : G.nightmareNew && id === 'endVax' ? `<em class="ship">${t('nightmareOpen')}</em>`
        : (G.newShips || []).length ? `<em class="ship">${t('shipNew', { name: G.newShips.map(s => Ships.label(s)).join(', ') })}</em>`
        : recLine);
    if (dbl) $(id + 'X2').onclick = () => Lab.double(id);
  },
  syncMute() { const label = Sound.muted ? t('soundOff') : t('soundOn'); $('muteBtn').textContent = label; $('muteBtn2').textContent = label; },
};

function startGame(opts = {}) {
  Sound.init(); Sound.resume(); Sound.play('start');
  G.parts = []; G.items = []; G.texts = []; G.pb = [];
  newGame(opts);
  UI.show(null); UI.hud(true);
}
// 시작 지점 고르기: 깬 섹터가 있으면 어느 섹터부터 할지 묻고, 없으면 바로 처음부터
function pickStart(begin = startGame) {
  const max = Heat.get() ? 0 : Save.startMax(DIFF); // 불꽃 단계는 늘 처음부터
  if (!max) { begin({}); return; }
  Sound.init(); Sound.play('select');
  // 창을 닫았다 열어도 같은 순서 (출동할 때 새로 뽑는다)
  const key = Run.openCount() + ':' + Save.runs, plan = pickStart.key === key ? pickStart.plan : Run.plan(false), box = $('startList');
  pickStart.key = key; pickStart.plan = plan; box.innerHTML = '';
  for (let s = 0; s < Run.N; s++) {
    const open = s <= max, b = document.createElement('button');
    b.className = 'startrow' + (s === max ? ' far' : ''); b.disabled = !open;
    b.innerHTML = `<div><small>SECTOR ${s + 1}</small><b>${open ? WORLDS[plan[s]].title : '???'}</b></div>` +
      `<span class="st">${!open ? '🔒' : s ? t('startLv', { n: Run.START_LV[s] }) : t('startFirst')}</span>`;
    b.onclick = () => { $('startSel').hidden = true; pickStart.key = null; begin({ sec: s, plan }); };
    box.appendChild(b);
  }
  $('startHint').textContent = max < Run.N - 1 ? t('startLock') : t('startHint');
  $('startSel').hidden = false;
}
function toTitle() {
  G.state = 'title'; G.p = null; G.boss = null; G.phase = 'waves'; G.shake = 0; G.flash = 0; G.daily = false; Daily.at = 0;
  Sound.resume(); Render.makeSky(STAGES[0]); Sound.music('title');
  syncDiff();
  $('progT').textContent = WORLDS.filter(w => Lab.d.boss[w.boss]).length;
  syncDaily();
  $('rankBtn').hidden = !RANKING_ENABLED;
  syncLabBtn(); Ships.view = Math.max(0, SHIPS.indexOf(Ships.cur)); syncShip();
  UI.hud(false); UI.show('title');
}

// ---- 타이틀 일러스트 ----
function drawHero(t) {
  const cv = $('heroArt'), c = cv.getContext('2d');
  c.setTransform(2, 0, 0, 2, 0, 0); c.clearRect(0, 0, 300, 190);
  const bob = (k, a = 4) => Math.sin(t * 2 + k) * a;
  const put = (fn, x, y, s, rot = 0) => { c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s); fn(c, t, { dashing: false }); c.restore(); };
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 6; i++) {
    const y = 150 - ((t * 260 + i * 30) % 170);
    Art.ell(c, 150, y, 2.5, 7, 0, 'rgba(45,226,166,0.8)');
  }
  c.globalCompositeOperation = 'source-over';
  put(ENEMIES.spider.draw, 52, 46 + bob(0), 1.6); c.strokeStyle = 'rgba(230,220,255,0.3)'; c.beginPath(); c.moveTo(52, 0); c.lineTo(52, 32 + bob(0)); c.stroke();
  put(ENEMIES.butterfly.draw, 248, 46 + bob(1), 1.3);
  put(ENEMIES.mosquito.draw, 108, 28 + bob(2), 1.4);
  put(ENEMIES.firefly.draw, 196, 26 + bob(3), 1.5);
  put(ENEMIES.roach.draw, 30, 120 + bob(4), 1.3, -0.6);
  put(ENEMIES.stag.draw, 272, 128 + bob(5), 1.2);
  put(ENEMIES.ladybug.draw, 214, 98 + bob(6), 1.2);
  // 가운데 방역선: 고르고 있는 기체 (잠겼으면 실루엣)
  drawShipAt(c, SHIPS[Ships.view], 150, 160 + bob(1, 3), 2.2, t);
}

// ---- 은하 지도 (2.0): 열린 월드 / 다음에 열릴 월드 / 잠긴 월드. 출동하면 열린 월드 중 4곳 + 해충 본부 ----
function openSelect() {
  const box = $('worlds'); box.innerHTML = '';
  const n = Run.openCount();
  WORLDS.forEach((w, wi) => {
    const row = document.createElement('div'), open = wi < n || wi === 9, next = wi === n && n < 9, beat = !!Lab.d.boss[w.boss];
    row.className = 'world map' + (open ? '' : next ? ' next' : ' locked');
    const st = wi === 9 ? t('mapFinal') : open ? t('mapOpen') : next ? t('mapNext') : t('mapLocked');
    row.innerHTML = `<div><small>WORLD ${wi + 1}</small><b>${open || next ? w.title : '???'}</b></div><span class="st">${WEAPON_IDS.filter(id => ARM_LOCK[id] === wi + 1 && !armOpen(id)).map(id => '🎁' + W_ICON[id] + ' ').join('')}${beat ? '👑 ' : ''}${st}</span>`;
    box.appendChild(row);
  });
  // 엔딩을 본 적이 있으면 무한 모드로 바로 시작 (섹터 6부터, 업그레이드를 미리 채움)
  if (Save.anyCleared()) {
    const b = document.createElement('button');
    b.className = 'stg endless'; b.textContent = t('selEndless');
    b.onclick = () => { $('sel').hidden = true; startGame({ endless: true }); };
    const row = document.createElement('div'); row.className = 'world'; row.appendChild(b); box.appendChild(row);
  }
  $('sel').hidden = false;
}

// ---- 도감 (만나지 않은 해충은 실루엣) ----
function openDex() {
  const g = $('dexGrid'); g.innerHTML = '';
  renderEvoDex();
  [...BUG_ORDER, ...BOSS_ORDER].forEach(key => {
    const [nm, kind, desc] = INFO[key], boss = !!BOSSES[key], seen = Save.seen(key), d = document.createElement('div');
    d.className = 'dexcard' + (boss ? ' boss' : '') + (seen ? '' : ' unknown');
    d.innerHTML = `${boss ? '<div class="tag">BOSS</div>' : ''}<canvas data-k="${key}" data-seen="${seen ? 1 : 0}"></canvas>` +
      `<b>${seen ? nm : '???'}</b><em>${seen ? kind : `WORLD ${Math.ceil(firstStage(key) / 3)}`}</em><p>${seen ? desc : t('unknownWhere', { n: WORLDS[Math.ceil(firstStage(key) / 3) - 1].title })}</p>`;
    g.appendChild(d);
  });
  $('dexCount').textContent = Save.count();
  $('dex').hidden = false;
  g.querySelectorAll('canvas').forEach(cv => { cv.width = cv.clientWidth * 2; cv.height = cv.clientHeight * 2; });
}
function drawDex(t) {
  $('dexGrid').querySelectorAll('canvas').forEach(cv => {
    const r = cv.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    const c = cv.getContext('2d'), k = cv.dataset.k, boss = !!BOSSES[k], seen = cv.dataset.seen === '1';
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, cv.width, cv.height);
    const s = boss ? cv.height / (k === 'lunamoth' || k === 'mother' ? 190 : 150) : cv.height / 50;
    c.translate(cv.width / 2, cv.height / 2); c.scale(s, s);
    const fake = { dashing: false, phase: 0, hue: 300, trail: null };
    (BOSSES[k] || ENEMIES[k]).draw(c, seen ? t : 0, fake);
    if (!seen) { c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-atop'; c.fillStyle = '#1c1430'; c.fillRect(0, 0, cv.width, cv.height); }
  });
}

// ---- 오늘의 도전 버튼: 오늘 최고 기록, 아직 안 했으면 보상 표시 ----
function syncDaily() {
  const b = $('dailyBtn'); if (!b) return;
  const st = Daily.streak;
  b.textContent = (Daily.d.done ? t('dailyBest', { n: fmt(Daily.best) }) : t('dailyNew', { n: Daily.REWARD })) + (st ? ` 🔥${st}` : '');
  b.classList.toggle('dot', !Daily.d.done);
}

// ---- 오늘의 도전 창: 연속 보상 7칸, 오늘의 월드 순서, 오늘의 보급 ----
function openDaily() {
  const st = Daily.streak, done = !!Daily.d.done, k = done ? (st - 1) % 7 : st % 7, plan = Run.plan(true);
  $('dailyTitle').textContent = t('dailyNew', { n: 0 }).split(' (')[0];
  $('dailyStreak').innerHTML = (st ? `<b>${t('streakN', { n: st })}</b>` : '') + '<div class="days">' + Daily.PAY.map((v, i) =>
    `<i class="${i < k || (i === k && done) ? 'got' : i === k ? 'now' : ''}"><small>${i + 1}</small>${i < k || (i === k && done) ? '✔' : '💉'}<u>${v}</u></i>`).join('') + '</div>' +
    (done ? `<em>${t('tomorrow', { n: Daily.REWARD })}</em>` : '');
  $('dailyMods').innerHTML = Daily.modText().map(s => `<span>${s}</span>`).join('') + `<span class="bad">${Daily.curseText()}</span>` +
    `<div class="dsteps">${Daily.steps(Daily.base).map(([s, v]) => `<i class="${done && (Daily.d.paid == null || Daily.d.paid >= v) ? 'got' : ''}"><small>${s === 5 ? '👑' : 'SECTOR ' + s}</small>💉 ${v}${s === 5 ? ' + 🃏' : ''}</i>`).join('')}</div>`;
  $('dailyWorlds').innerHTML = plan.map((w, i) => `<div><img src="img/planet_w${w}.webp" alt=""><small>${WORLDS[w].title}</small></div>`).join('');
  $('dailyBestT').textContent = Daily.best ? `🏆 ${fmt(Daily.best)}` : '';
  $('dailySel').hidden = false;
}

// ---- 언어 ----
function syncLang() { $('langBtn').textContent = '🌐 ' + LANGS[I18n.lang]; UI.syncMute(); syncDiff(); Purchase.render(); syncShip(); syncDaily(); }

// ---- 난이도 ----
function syncDiff() {
  // 엔딩까지 깬 난이도에는 👑
  if (DIFF === 'nightmare' && !nightmareOpen()) setDiff('hard');
  document.querySelectorAll('#diffSel button').forEach(b => {
    b.setAttribute('aria-checked', b.dataset.d === DIFF);
    // 악몽은 열리기 전엔 🔒 만 (누르면 여는 방법 안내)
    const locked = b.dataset.d === 'nightmare' && !nightmareOpen();
    b.textContent = locked ? '🔒' : t('diff_' + b.dataset.d) + (Save.isCleared(b.dataset.d) ? ' 👑' : '');
    b.setAttribute('aria-label', t('diff_' + b.dataset.d) + (locked ? t('locked') : ''));
    b.classList.toggle('locked', locked);
  });
  // 한 번 깬 난이도는 설명 대신 불꽃 단계 고르기
  const top = Heat.top(), h = Heat.get(), dd = $('diffDesc');
  if (!top) dd.textContent = t('diffDesc_' + DIFF);
  else {
    dd.innerHTML = `<span class="heat"><button aria-label="-" ${h ? '' : 'disabled'}>−</button><b>🔥 ${h}</b><button aria-label="+" ${h < top ? '' : 'disabled'}>+</button><small>${h ? `🪲 +${h * 10}% · 💉 +${Math.round(Heat.vax(DIFF, h) * 100)}% · 🏆 +${h * 5}%` : t('diffDesc_' + DIFF)}</small>${h ? `<small class="rule">🚩 SECTOR 1${h >= 3 ? ` · ${Heat.ICON.slice(0, Heat.AT.filter(n => n <= h).length).join('')} ⓘ` : ''}</small>` : ''}</span>`;
    dd.classList.toggle('fresh', !h && top === 1);
    const [a, z] = dd.querySelectorAll('button'), mv = k => () => { Heat.set(DIFF, h + k); Sound.init(); Sound.play('select'); syncDiff(); };
    a.onclick = mv(-1); z.onclick = mv(1);
    // 누르면 지금 붙은 규칙을 모두 보여 준다
    const ru = dd.querySelector('.rule'); if (ru && h >= 3) ru.onclick = () => toast(Heat.AT.map((n, i) => (n <= h ? `${Heat.ICON[i]} ${tl('heat')[i]}` : '')).filter(Boolean).join('\n'));
  }
  $('bestT').textContent = fmt(Best.get());
}
function openLang() {
  const box = $('langs'); box.innerHTML = '';
  for (const [code, label] of Object.entries(LANGS)) {
    const b = document.createElement('button');
    b.textContent = label; b.lang = code; b.setAttribute('aria-pressed', code === I18n.lang);
    b.onclick = () => { I18n.set(code, true); loadFonts(); syncLang(); $('langSel').hidden = true; Sound.play('select'); };
    box.appendChild(b);
  }
  $('langSel').hidden = false;
}
function loadFonts() {
  if (!document.fonts) return;
  const f = I18n.font();
  document.fonts.load('20px ' + f.display).then(() => document.fonts.load('20px ' + f.body)).catch(() => {});
}

// ---- 랭킹 ----
function openRank(diff) { Ranking.open(diff); }

// ---- 이벤트 ----
$('startBtn').onclick = () => pickStart();
$('startClose').onclick = () => { $('startSel').hidden = true; };
$('dailyBtn').onclick = () => { Sound.init(); Sound.play('select'); openDaily(); };
$('dailyGo').onclick = () => startGame({ daily: true });
$('dailyClose').onclick = () => { $('dailySel').hidden = true; };
// 게임 오버 뒤 다시 시작은 쉬는 지점이라 전면 광고 차례인지 확인한다 (ads.js AdPolicy)
$('retryBtn').onclick = () => (G.endStart ? Ads.atBreak(() => startGame({ endless: true })) : G.daily ? Ads.atBreak(() => startGame({ daily: true })) : pickStart(o => Ads.atBreak(() => startGame(o))));
$('restartBtn').onclick = () => Ads.atBreak(() => startGame());
// 광고 보고 부활: 끝까지 보면 그 자리에서 이어서
$('reviveBtn').onclick = async () => {
  const btn = $('reviveBtn');
  btn.disabled = true;
  // 방금 '백신 2배' 광고를 봤으면 다음 광고가 준비될 때까지 잠깐 기다린다
  for (let i = 0; i < 16 && ADS_ENABLED && !Ads.canRevive(); i++) await new Promise(r => setTimeout(r, 500));
  if (await Ads.rewarded()) {
    UI.show(null); UI.hud(true);
    revive();
  } else {
    btn.textContent = t('reviveFail');
  }
};
$('homeBtn').onclick = toTitle;
$('endlessBtn').onclick = () => { Sound.play('select'); continueEndless(); };
$('endBragBtn').onclick = () => Share.brag();
$('endHomeBtn').onclick = toTitle;
// 그만두어도 그때까지의 기록은 남긴다 (바로 나간 판은 제외)
$('quitBtn').onclick = () => { $('pause').hidden = true; if (G.time > 30) { recordRun(false); Feats.save(); } toTitle(); };
$('resumeBtn').onclick = () => UI.togglePause();
$('pauseBtn').onclick = () => UI.togglePause();
// 상자 연출은 화면을 누르면 바로 넘어간다
$('game').addEventListener('pointerdown', () => { if (G.state === 'chest' && G.chestFx && G.chestFx.t > 0.4) Chest.tap(); });
$('bombBtn').addEventListener('pointerdown', e => { e.preventDefault(); useBomb(); });
$('selBtn').onclick = () => { Sound.init(); Sound.play('select'); openSelect(); };
$('selClose').onclick = () => { $('sel').hidden = true; };
$('dexBtn').onclick = () => { Sound.init(); Sound.play('select'); openDex(); };
$('dexClose').onclick = () => { $('dex').hidden = true; };
$('labBtn').onclick = $('ovLabBtn').onclick = $('endLabBtn').onclick = () => { Sound.init(); Sound.play('select'); openLab(); };
$('shipPrev').onclick = () => { Sound.init(); Sound.play('select'); Ships.select(Ships.view - 1); };
$('shipNext').onclick = () => { Sound.init(); Sound.play('select'); Ships.select(Ships.view + 1); };
$('heroArt').onclick = () => { Sound.init(); Sound.play('select'); openShipInfo(); };
$('siClose').onclick = () => { $('shipInfo').hidden = true; };
$('labClose').onclick = () => {
  $('lab').hidden = true; syncLabBtn();
  // 결과 화면에서 열었으면 그 화면의 백신 줄도 새로
  if (G.state === 'over') UI.vax('ovVax'); else if (G.state === 'ending') UI.vax('endVax');
};
$('rankBtn').onclick = () => { Sound.init(); Sound.play('select'); openRank(DIFF); };
$('ovRankBtn').onclick = () => openRank(G.diff);
document.querySelectorAll('#diffSel button').forEach(b => { b.onclick = () => {
  Sound.init(); Sound.play('select');
  if (b.dataset.d === 'nightmare' && !nightmareOpen()) { toast(t('nightmareLocked')); return; }
  setDiff(b.dataset.d); syncDiff();
}; });
$('rankClose').onclick = () => { $('rank').hidden = true; };
$('rankSignIn').onclick = () => Ranking.signIn();
$('bragBtn').onclick = () => Share.brag();
$('inviteBtn').onclick = () => Share.invite();
$('removeAdsBtn').onclick = () => { Sound.init(); Sound.play('select'); Purchase.buy(); };
$('restoreBtn').onclick = () => { Sound.init(); Sound.play('select'); Purchase.restore(); };
$('langBtn').onclick = () => { Sound.init(); Sound.play('select'); openLang(); };
$('langClose').onclick = () => { $('langSel').hidden = true; };
$('muteBtn').onclick = $('muteBtn2').onclick = () => { Sound.init(); Sound.toggleMute(); UI.syncMute(); };
addEventListener('pointerdown', () => { Sound.init(); if (G.state === 'title') Sound.music('title'); }, { once: true });
// 다른 앱으로 나가면 게임은 일시정지, 소리는 멈춤 (광고 화면이 떠 있을 때는 ads.js 가 소리를 다시 켬)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (G.state === 'play') UI.togglePause(); else Sound.suspend(); }
  else if (G.state !== 'paused' && G.state !== 'ad') Sound.resume();
});
// 안드로이드 뒤로 가기 (앱에서만): 열린 창 닫기 → 게임 중이면 일시정지/계속 → 결과 화면이면 타이틀 → 타이틀이면 앱 종료
const NativeApp = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.App;
if (NativeApp) NativeApp.addListener('backButton', () => {
  const open = ['dailySel', 'startSel', 'shipInfo', 'lab', 'dex', 'sel', 'rank', 'langSel'].find(id => !$(id).hidden);
  if (open) $(open).hidden = true;
  else if (G.state === 'play' || G.state === 'paused') UI.togglePause();
  else if (G.state === 'over' || G.state === 'ending') toTitle();
  else if (G.state === 'title') NativeApp.exitApp();
});

// ---- 메인 루프 ----
let lastT = performance.now(), bombShown = -1, fadeK = 0;
const slow = { at: 0, n: 0, sum: 0, good: 0, need: 8 };
// 버벅이면 한 단계 낮추고, 한참(120프레임 × need) 부드러우면 다시 올린다. 올렸다가 또 버벅이면 다음에는 더 오래 기다린다
function tuneRes(ms) {
  if (ms < 200) { slow.n++; slow.sum += ms; }
  if (slow.n < 120) return;
  const avg = slow.sum / slow.n; slow.n = slow.sum = 0;
  if (avg > 24 && Render.cap > 1) { Render.cap = Render.cap > 1.5 ? 1.5 : 1; if (slow.up) slow.need *= 4; slow.good = 0; Render.resize(); }
  else if (avg < 18.5 && Render.cap < 2 && ++slow.good >= slow.need) { Render.cap = Render.cap < 1.5 ? 1.5 : 2; slow.good = 0; slow.up = true; Render.resize(); }
  else if (avg >= 18.5) slow.good = 0;
}
function frame(now) {
  const dt = Math.min(0.033, (now - lastT) / 1000); lastT = now;
  // 오류가 하나 나도 게임 루프가 멈추지 않게 (멈추면 화면이 얼어붙음)
  try {
    if (G.state === 'play' || G.state === 'over' || G.state === 'title' || G.state === 'chest') update(dt);
    Render.draw();
    // 느린 기기: 화면이 계속 버벅이면 그리는 해상도를 한 단계씩 낮춘다
    if (G.state === 'play') tuneRes(now - slow.at);
    slow.at = now;
    if (!$('title').hidden) drawHero(now / 1000);
    if (!$('dex').hidden) drawDex(now / 1000);
    if (!$('shipInfo').hidden) drawShipInfo(now / 1000);
    // 기체가 버튼 밑에 있으면 버튼을 흐리게 (탄이 가려지지 않게)
    if (G.p) { const low = G.p.y > G.H - 105, a = low && G.p.x < 85, b = low && G.p.x > G.W - 100, k = a * 1 + b * 2; if (k !== fadeK) { fadeK = k; $('pauseBtn').style.opacity = a ? 0.25 : ''; $('bombBtn').style.opacity = b ? 0.35 : ''; } }
    if (G.p && G.p.bombs !== bombShown) { bombShown = G.p.bombs; $('bombN').textContent = bombShown; $('bombBtn').classList.toggle('empty', bombShown <= 0); }
  } catch (e) { console.error('frame error', e); }
  requestAnimationFrame(frame);
}

I18n.bind();
Sprites.load();
Render.cap = 2;
Render.init();
I18n.set(I18n.detect());
setupInput($('game'));
toTitle();
syncLang();
// 연구소가 처음 열린 날: 이미 깬 스테이지만큼 받은 백신 알림
if (Lab.gift) setTimeout(() => toast(t('labGift', { n: fmt(Lab.gift) })), 900);
Ads.init().then(() => Ranking.init());
Purchase.init().catch(() => {});
loadFonts();
requestAnimationFrame(frame);
