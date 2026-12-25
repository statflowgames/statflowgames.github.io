// 은하 방역대 - 무기 7종 + 보조 장비 7종 + 진화 (2.0)
// - 무기 칸 4개(살충 분사기 포함), 보조 장비 칸 4개. 레벨업 카드로 새로 얻거나 단계를 올린다
// - 무기 5단계 + 짝이 되는 보조 장비를 가지고 보스를 잡으면, 보스가 떨어뜨린 보급 상자에서 진화
// - 피해 = 무기 기본값 × p.dmg(기체·연구소) × 공격력 장비
const WEAPON_IDS = ['spray', 'missile', 'drone', 'laser', 'flame', 'saw', 'bolt', 'meteor', 'honey'];
const PASSIVE_IDS = ['dmg', 'rate', 'area', 'cool', 'magnet', 'shield', 'hpmax', 'luck', 'grow'];
// 월드 보스를 잡으면 열리는 무기와 그 짝 장비 (값: Save.unlocked 기준, 월드 n 보스 → n*3+1)
const ARM_LOCK = { meteor: 4, honey: 6 };
const armOpen = id => !ARM_LOCK[id] || Save.unlocked >= ARM_LOCK[id] * 3 + 1;
const W_ICON = { spray: '💨', missile: '🚀', drone: '🐝', laser: '🔆', flame: '🔥', saw: '⚙️', bolt: '🌩️', meteor: '☄️', honey: '🍯' };
const P_ICON = { dmg: '💥', rate: '⏩', area: '⭕', cool: '⏳', magnet: '🧲', shield: '🛡️', hpmax: '❤️', luck: '🍀', grow: '🌱' };
const P_MAX = { dmg: 5, rate: 5, area: 5, cool: 5, magnet: 3, shield: 3, hpmax: 3, luck: 5, grow: 5 };
const W_MAX = 5, W_SLOTS = 4, P_SLOTS = 4;
// 진화 짝: 무기 → 보조 장비
const EVO = { spray: 'rate', missile: 'dmg', drone: 'shield', laser: 'area', flame: 'hpmax', saw: 'magnet', bolt: 'cool', meteor: 'luck', honey: 'grow' };

const Arms = {
  // ---- 수치 ----
  D(p) { return p.dmg * (1 + 0.15 * (p.ps.dmg || 0)); },
  rateMul(p) { return 1 + 0.1 * (p.ps.rate || 0); },
  coolMul(p) { return 1 - 0.08 * (p.ps.cool || 0); },
  area(p) { return 1 + 0.12 * (p.ps.area || 0); },
  lv(p, id) { return p.w[id] || 0; },
  ev(p, id) { return !!p.ev[id]; },
  sprayStreams(p) {
    if (p.ev.spray) return 5;
    const l = p.w.spray || 1;
    return p.noSpread ? 1 : l >= 4 ? 3 : l >= 2 ? 2 : 1;
  },
  missiles(p) { return p.ev.missile ? 8 : [0, 1, 2, 3, 3, 4][this.lv(p, 'missile')]; },
  drones(p) { const l = this.lv(p, 'drone'); return l ? [0, 1, 2, 2, 3, 4][l] + (p.droneBonus || 0) : 0; },
  saws(p) { return p.ev.saw ? 6 : [0, 2, 3, 3, 4, 4][this.lv(p, 'saw')]; },
  sawR(p) { return (p.ev.saw ? 76 : this.lv(p, 'saw') >= 5 ? 64 : 52) * this.area(p); },

  // 새 판: 기본 무기만
  init(p) {
    p.w = { spray: 1 }; p.ev = {}; p.ps = {};
    p.wt = { missile: 0.6, drone: 0, laser: 1.2, flame: 0, saw: 0, bolt: 1, meteor: 1, honey: 0.6 };
    p.beam = 0; p.sawA = 0;
  },
  // 진화할 수 있는 무기 (5단계 + 짝 장비 보유, 아직 진화 전)
  evolvable(p) { return WEAPON_IDS.filter(id => p.w[id] >= W_MAX && !p.ev[id] && (p.ps[EVO[id]] || 0) > 0); },
  evolve(p, id) {
    p.ev[id] = true; Feats.foundEvo(id);
    Sound.play('evolve'); G.hitStop = 0.25;
    G.flash = 0.5; G.shake = 10; ring(p.x, p.y, '#ffd23f', 140); part(p.x, p.y, '#ffd23f', 40, 260, 4);
    G.evoBanner = { id, t: 0 }; Syn.check(p);
  },

  // ---- 레벨업 카드 ----
  // 카드: { id, icon, name, desc, tag, apply }
  card(kind, id) {
    const p = G.p, L = tl('weapons');
    if (kind === 'w') {
      const lv = p.w[id] || 0, w = L[id], descs = id === 'spray' && p.noSpread ? L.sprayHarpoon : w[1];
      return { id: 'w:' + id, icon: W_ICON[id], name: w[0], desc: descs[lv], tag: lv ? `Lv ${lv} → ${lv + 1}` : t('newTag'),
        hint: lv + 1 >= W_MAX && !p.ev[id] ? `${t('evoHint', { icon: P_ICON[EVO[id]], name: tl('passives')[EVO[id]][0] })} + 🎁` : '',
        link: !p.ev[id] && Syn.mate(p, id), isNew: !lv, apply: p => { p.w[id] = lv + 1; } };
    }
    const lv = p.ps[id] || 0, s = tl('passives')[id];
    const pair = WEAPON_IDS.find(w => EVO[w] === id);
    return { link: p.w[pair] && !p.ev[pair] && Syn.mate(p, pair), id: 'p:' + id, icon: P_ICON[id], name: s[0], desc: s[1], tag: lv ? `Lv ${lv} → ${lv + 1}` : t('newTag'),
      hint: p.w[pair] && !p.ev[pair] ? `${t('evoHint', { icon: W_ICON[pair], name: L[pair][0] })} Lv 5 + 🎁` : '', isNew: !lv,
      apply: p => { p.ps[id] = lv + 1; Arms.passiveNow(p, id, lv + 1); } };
  },
  // 진화할 무기가 둘 이상일 때 고르는 카드
  evoCard(id) { const w = tl('weapons')[id]; return { id: 'w:' + id, evo: true, icon: W_ICON[id], name: w[2], desc: w[3], tag: t('evolved'), hint: '', isNew: true, apply: p => Arms.evolve(p, id) }; },
  // 바로 효과가 붙는 장비 (나머지는 쏠 때 계산)
  passiveNow(p, id, lv) {
    if (id === 'magnet') p.magnet *= 1.3;
    if (id === 'luck') p.crit = lv * 0.08;
    if (id === 'grow') p.xpMul = (p.xpMul || 1) + 0.08;
    if (id === 'shield') { if (lv <= 2) { p.shieldMax++; p.shield = p.shieldMax; } else p.shieldMul = (p.shieldMul || 1) * 0.7; }
    if (id === 'hpmax') { p.hpMax++; p.hp++; }
  },
  // 고를 수 있는 카드 전부 (무게: 가진 것 올리기 1, 새로 얻기 0.8)
  pool(p, armOnly) {
    const out = [];
    const wn = Object.keys(p.w).length, pn = Object.keys(p.ps).length;
    for (const id of WEAPON_IDS) {
      const lv = p.w[id] || 0;
      if (!lv && !armOpen(id)) continue;
      if (armOnly) { if (!lv) out.push(['w', id, 1]); continue; }
      if (lv ? lv < W_MAX : wn < W_SLOTS) out.push(['w', id, (lv >= 3 ? 1.6 : lv ? 1.1 : 0.8) * [1, 2.2, 3.5][Syn.mate(p, id)]]); // 진화 짝이 될 무기는 잘 나온다
    }
    if (!armOnly) for (const id of PASSIVE_IDS) {
      const lv = p.ps[id] || 0;
      if (!lv && WEAPON_IDS.some(w => EVO[w] === id && !armOpen(w))) continue;
      // 3단계가 넘은 무기의 진화 짝은 잘 나온다
      const want = !lv && WEAPON_IDS.some(w => EVO[w] === id && (p.w[w] || 0) >= 3 && !p.ev[w]);
      if (lv ? lv < P_MAX[id] : pn < P_SLOTS) out.push(['p', id, !lv && WEAPON_IDS.some(w => EVO[w] === id && p.w[w] && Syn.mate(p, w) > 1) ? 4 : want ? 2 : lv ? 0.9 : 0.7]);
    }
    return out;
  },
  choices(p, n = 3, armOnly = false, gold = false) {
    const pool = this.pool(p, armOnly), picks = [];
    const rnd = G.crand || Math.random;
    while (picks.length < n && pool.length) {
      let r = rnd() * pool.reduce((a, x) => a + x[2], 0), k = 0;
      for (; k < pool.length - 1; k++) if ((r -= pool[k][2]) <= 0) break;
      const [kind, id] = pool.splice(k, 1)[0];
      picks.push(this.card(kind, id));
    }
    // 황금 카드: 가끔 한 번에 2단계. 레벨 8까지 안 나왔으면 하나는 꼭
    if (gold) picks.forEach((c, i) => {
      const [k, id] = c.id.split(':'), lv = (k === 'w' ? p.w[id] : p.ps[id]) || 0, force = (p.level >= 8 && !G.goldSeen) || (G.goldForce && p.level > 1);
      if (lv + 2 > (k === 'w' ? W_MAX : P_MAX[id]) || (rnd() >= 0.08 + 0.02 * (p.ps.luck || 0) && !force)) return;
      G.goldSeen = true; if (G.goldForce) { G.goldForce = false; Daily.d.gift = 0; Daily.save(); } picks[i] = this.goldCard(c, k, id, lv);
    });
    return picks;
  },
  goldCard(c, k, id, lv) {
    const L = tl('weapons')[id], d = k === 'w' ? (id === 'spray' && G.p.noSpread ? tl('weapons').sprayHarpoon : L[1]) : null;
    return Object.assign({}, c, { gold: true, tag: `Lv ${lv} → ${lv + 2}`, desc: d ? `${d[lv]} · ${d[lv + 1]}` : `${c.desc} ×2`,
      apply: p => { c.apply(p); this.card(k, id).apply(p); } });
  },

  // 중간 섹터부터 시작: 고른 무기와 그 짝 장비를 먼저 키우고, 나머지는 레벨업 카드처럼 무작위로 채운다
  supply(p, sec, main) {
    const evo = Run.START_EVO[sec];
    // 보스 보급 상자로 받았을 레벨(섹터마다 1)까지 더한다. 진화는 상자 하나를 쓴다
    let n = Run.START_LV[sec] - 1 + sec - evo;
    const give = c => { if (!c) return; c.apply(p); p.lv[c.id] = (p.lv[c.id] || 0) + 1; n--; };
    // 약속한 수만큼 진화 무기를 갖춰 준다: 5단계 + 짝 장비까지 채운 뒤 진화 (고른 무기 먼저)
    for (let i = 0; i < evo; i++) {
      const wn = Object.keys(p.w).length, pn = Object.keys(p.ps).length;
      const ok = WEAPON_IDS.filter(id => armOpen(id) && !p.ev[id] && (p.w[id] || wn < W_SLOTS) && (p.ps[EVO[id]] || pn < P_SLOTS));
      const id = i === 0 && main && ok.includes(main) ? main : ok[(Math.random() * ok.length) | 0]; if (!id) break;
      while ((p.w[id] || 0) < W_MAX) give(this.card('w', id));
      if (!p.ps[EVO[id]]) give(this.card('p', EVO[id]));
      p.ev[id] = true;
    }
    if (n > 0 && !evo && !p.ps[EVO[main]]) give(this.card('p', EVO[main]));
    while (n > 0 && p.w[main] < W_MAX) { give(this.card('w', main)); if (n > 0) give(this.choices(p, 1)[0]); }
    while (n > 0) { const c = this.choices(p, 1)[0]; if (!c) break; give(c); }
    Syn.check(p, true);
    p.level = Run.START_LV[sec];
    for (let i = 1; i < p.level; i++) p.xpNext = nextXp(p.xpNext);
    p.hp = p.hpMax;
  },

  // ---- 쏘기 (매 프레임) ----
  update(p, dt) {
    dt *= p.haste; // 연사: 연구소·기체·오늘의 보급 (모든 무기)
    const D = this.D(p), rm = this.rateMul(p), cm = this.coolMul(p), ar = this.area(p);
    // 살충 분사기
    if ((p.fireT -= dt) <= 0) {
      const l = p.w.spray || 1, evo = p.ev.spray;
      p.fireT = 1 / (p.rate * rm * (evo ? 1.5 : 1));
      const n = this.sprayStreams(p), gap = evo ? 0.09 : n === 2 ? 0.045 : 0.07;
      const pierce = p.pierce + (l >= 5 ? 1 : 0) + (evo ? 1 : 0) + (p.noSpread ? (l >= 2) + (l >= 4) : 0);
      const dmg = D * (p.sprayMul || 1) * 1.35 * (l >= 3 ? 1.3 : 1) * (p.noSpread ? 1 + 0.15 * (l - 1) : 1);
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (i - (n - 1) / 2) * gap;
        G.pb.push({ x: p.x + (i - (n - 1) / 2) * 4, y: p.y - 18, vx: Math.cos(a) * 640, vy: Math.sin(a) * 640, src: 'spray', dmg, pierce, r: p.big || evo ? 6 : 4, big: p.big || evo, hits: new Set() });
      }
      Sound.play('shoot');
    }
    // 추적 벌침 미사일
    const nm = this.missiles(p);
    if (nm && (p.wt.missile -= dt) <= 0) {
      p.wt.missile = 1.1 * cm;
      const evo = p.ev.missile, dmg = D * 3.5 * (this.lv(p, 'missile') >= 4 ? 1.3 : 1);
      for (let i = 0; i < nm; i++) {
        const s = i % 2 ? 1 : -1;
        G.pb.push({ x: p.x + s * 10, y: p.y, vx: s * rand(100, 220), vy: rand(-200, -120), src: 'missile', dmg, pierce: 0, r: 4, homing: true, hits: new Set(), bossPref: i % 2 === 0,
          blast: evo ? 34 * ar : 0, bdmg: dmg * 0.6 });
      }
      Sound.play('missile');
    }
    // 드론 + 미사일 진화 짝: 드론도 미사일을 쏜다
    if (nm && G.syn.dm && p.wt.missile === 1.1 * cm) for (const d of dronePos()) G.pb.push({ x: d.x, y: d.y, vx: rand(-140, 140), vy: -200, src: 'missile', dmg: D * 3.5, pierce: 0, r: 4, homing: true, hits: new Set(), blast: 26 * ar, bdmg: D * 2 });
    // 꿀벌 드론
    const nd = this.drones(p);
    if (nd && (p.wt.drone -= dt) <= 0) {
      const l = this.lv(p, 'drone'), evo = p.ev.drone;
      p.wt.drone = 0.3 / (rm * (l >= 3 ? 1.3 : 1));
      const dmg = D * (p.droneMul || 1);
      for (const d of dronePos()) {
        if (evo) G.pb.push({ x: d.x, y: d.y - 6, vx: rand(-60, 60), vy: -380, src: 'drone', dmg: dmg * 3, pierce: 0, r: 3, homing: true, sting: true, hits: new Set() });
        else G.pb.push({ x: d.x, y: d.y - 6, vx: 0, vy: -560, src: 'drone', dmg, pierce: 0, r: 3, drone: true, hits: new Set() });
      }
    }
    // 호위 편대(드론 진화): 드론에 닿은 적 탄을 지움
    if (nd && p.ev.drone) for (const d of dronePos()) clearBullets(d.x, d.y, 13, true);
    // 관통 레이저: 일정 시간마다 위로 광선
    const ll = this.lv(p, 'laser');
    if (ll) {
      const evo = p.ev.laser;
      if (evo) p.beam = 1;
      else if (p.beam > 0) p.beam -= dt;
      else if ((p.wt.laser -= dt) <= 0) { p.wt.laser = (ll >= 5 ? 1.4 : 2) * cm; p.beam = ll >= 3 ? 1.2 : 0.8; Sound.play('laser'); }
      p.beamW = (evo ? 28 : ll >= 4 ? 18 : 12) * ar;
      if (p.beam > 0 && (p.beamT = (p.beamT || 0) - dt) <= 0) {
        p.beamT = 0.1; G.src = 'laser';
        const dps = (evo ? 52 : ll >= 2 ? 28 : 18) * D;
        for (const e of targets()) if (e.y < p.y && Math.abs(e.x - p.x) < p.beamW / 2 + e.r) hitFx(e, dps * 0.1, '#fff6a8');
      }
    } else p.beam = 0;
    // 화염 분사: 앞쪽 짧은 부채꼴에 계속
    const fl = this.lv(p, 'flame');
    p.flameL = 0;
    if (fl) {
      const evo = p.ev.flame;
      p.flameL = (evo ? 250 : 125 + fl * 15) * ar; p.flameA = evo ? 0.6 : 0.45;
      if ((p.wt.flame -= dt) <= 0) {
        p.wt.flame = 0.15; G.src = 'flame';
        const dps = (evo ? 62 : 11 + fl * 3) * D;
        for (const e of targets()) {
          const dx = e.x - p.x, dy = e.y - (p.y - 14), d = Math.hypot(dx, dy);
          if (d < p.flameL + e.r && dy < 0 && Math.abs(Math.atan2(dx, -dy)) < p.flameA + e.r / Math.max(d, 1)) hitFx(e, dps * 0.15, '#ff8c42', true);
        }
        Sound.play('flame');
      }
    }
    // 회전 톱날: 기체 주위를 돌며 닿은 적에게 피해 (적마다 0.3초 간격)
    const ns = this.saws(p);
    if (ns) {
      const evo = p.ev.saw, R = this.sawR(p);
      G.src = 'saw';
      // 톱날 던지기: 2초마다 하나씩 앞으로 날려 멀리 있는 보스도 벤다
      if ((p.wt.saw -= dt) <= 0) {
        p.wt.saw = evo ? 0.8 : 2;
        G.pb.push({ x: p.x, y: p.y - 20, vx: rand(-25, 25), vy: -330, src: 'saw', dmg: D * (evo ? 24 : 5 + this.lv(p, 'saw')), pierce: 99, r: 11, saw: true, hits: new Set() });
      }
      p.sawA += dt * (evo ? 4.2 : 3.2);
      const dmg = D * (evo ? 7 : this.lv(p, 'saw') >= 3 ? 5.35 : 4);
      for (let i = 0; i < ns; i++) {
        const a = p.sawA + i * Math.PI * 2 / ns, x = p.x + Math.cos(a) * R, y = p.y + Math.sin(a) * R;
        for (const e of targets()) {
          if ((e.x - x) ** 2 + (e.y - y) ** 2 > (e.r + 11) ** 2) continue;
          if ((e.sawT || 0) > G.time) continue;
          e.sawT = G.time + 0.25 / p.haste; hitFx(e, dmg, '#d8e4f0');
        }
        if (evo) clearBullets(x, y, 14, true);
      }
    }
    // 운석: 적 머리 위로 떨어져 터진다 (0.5초 뒤, 땅에 표시)
    const ml = this.lv(p, 'meteor');
    if (ml && (p.wt.meteor -= dt) <= 0) {
      const evo = p.ev.meteor, n = evo ? 6 : [0, 1, 1, 2, 2, 3][ml], list = targets().filter(e => e.y > 20 && e.y < p.y - 20), B = list.find(e => e.boss && !e.guarded);
      p.wt.meteor = (evo ? 1.5 : 2.2) * cm;
      for (let i = 0; i < n; i++) {
        const e = B && i % 2 === 0 ? B : list.length ? list[(Math.random() * list.length) | 0] : null;
        G.falls.push({ x: e ? e.x + rand(-12, 12) : rand(40, G.W - 40), y: e ? e.y + rand(4, 26) : rand(60, G.H * 0.5), t: -i * 0.1, r: (ml >= 4 ? 50 : 38) * ar * (evo ? 1.15 : 1), dmg: D * (evo ? 14 : ml >= 2 ? 20.8 : 16), k: (Math.random() * 4) | 0 });
      }
      // 레이저 + 운석 진화 짝: 노리는 운석은 그대로 두고, 광선에 걸린 적(없으면 광선 자리)에 세 개 더
      if (G.syn.lm) {
        const on = list.filter(e => Math.abs(e.x - p.x) < (p.beamW || 20) + e.r);
        for (let i = 0; i < 3; i++) { const e = on.length ? on[i % on.length] : null; G.falls.push({ x: p.x + rand(-8, 8), y: e ? e.y + rand(4, 20) : Math.max(50, p.y - 140 - i * 110), t: -0.3 - i * 0.12, r: 50 * ar, dmg: D * 14, k: i }); }
      }
    }
    // 꿀 웅덩이: 안에 든 해충이 느려지고 계속 피해. 진화하면 적 탄도 녹인다
    const hl = this.lv(p, 'honey');
    if (hl && (p.wt.honey -= dt) <= 0) {
      const evo = p.ev.honey, n = evo ? 3 : hl >= 4 ? 2 : 1, list = targets().filter(e => e.y > 10 && e.y < p.y - 30), B = list.find(e => e.boss);
      p.wt.honey = 3 * cm;
      for (let i = 0; i < n; i++) {
        const e = B && i === 0 ? B : list.length ? list[(Math.random() * list.length) | 0] : null;
        G.zones.push({ x: e ? e.x : rand(60, G.W - 60), y: (e ? e.y : G.H * 0.35) + 24, r: (hl >= 2 ? 50 : 42) * ar * (evo ? 1.5 : 1), fire: G.syn.fh, dps: D * (G.syn.fh ? 2 : 1) * (evo ? 17 : hl >= 3 ? 14 : 10), t: 0, life: hl >= 5 ? 4.5 : 3, evo, ph: rand(0, 6), hit: 0 });
      }
    }
    // 번개 사슬: 적 하나를 치고 가까운 적에게 옮겨 감
    const bl = this.lv(p, 'bolt');
    if (bl && (p.wt.bolt -= dt) <= 0) {
      const evo = p.ev.bolt; G.src = 'bolt';
      p.wt.bolt = (bl >= 4 ? 1.3 : 1.8) * cm;
      const chain = evo ? 6 : [0, 2, 3, 3, 3, 5][bl], dmg = D * (evo ? 12.5 : bl >= 3 ? 10.4 : 8), range = 95 * ar;
      for (let k = 0; k < (evo ? 5 : 1); k++) {
        const list = targets().filter(e => e.y > 10 && e.y < G.H - 10);
        if (!list.length) break;
        // 보스가 있으면 첫 번개는 보스부터
        const B = list.find(e => e.boss && !e.guarded);
        let cur = B && k === 0 ? B : list[(Math.random() * list.length) | 0];
        const pts = [{ x: p.x, y: p.y - 16 }], hit = new Set();
        for (let c = 0; c <= chain && cur; c++) {
          hit.add(cur); pts.push({ x: cur.x, y: cur.y }); hitFx(cur, dmg, '#bfe8ff');
          let best = null, bd = range * range;
          for (const e of list) { if (hit.has(e) || e.dead) continue; const d = dist2(e, cur); if (d < bd) { bd = d; best = e; } }
          cur = best;
        }
        G.bolts.push({ pts, life: 0.2 });
      }
      Sound.play('zap');
    }
  },
};

// 진화 짝: 두 무기를 모두 진화시키면 새 효과가 붙는다 (문구: L.syn)
const SYN = { fh: ['flame', 'honey'], bs: ['bolt', 'saw'], dm: ['drone', 'missile'], lm: ['laser', 'meteor'] };
const Syn = {
  check(p, quiet) {
    for (const [k, [a, b]] of Object.entries(SYN)) if (!G.syn[k] && p.ev[a] && p.ev[b]) {
      G.syn[k] = true; Feats.d.syn = Object.assign(Feats.d.syn || {}, { [k]: 1 }); Feats.save();
      if (!quiet) { G.synBanner = { k, t: -1.6 }; Sound.play('fever'); }
    }
  },
  // 던진 톱날이 벤 자리에서 가까운 해충 셋에게 번개
  spark(e) {
    if ((e.sparkT || 0) > G.time) return; e.sparkT = G.time + 0.3; G.src = 'bolt';
    const near = targets().filter(o => o !== e && dist2(o, e) < 120 * 120).slice(0, 3), dmg = Arms.D(G.p) * 6;
    if (!near.length) near.push(e); // 혼자 있는 적에게는 그 자리에 다시 내리친다
    for (const o of near) { hitFx(o, dmg, '#bfe8ff', true); G.bolts.push({ pts: [o === e ? { x: e.x + rand(-30, 30), y: e.y - 90 } : { x: e.x, y: e.y }, { x: o.x, y: o.y }], life: 0.2 }); }
  },
  // 진화 짝이 되는 무기를 가졌는지: 0 없음 · 1 가짐 · 2 이미 진화시킴
  mate(p, id) { const v = Object.values(SYN).find(v => v.includes(id)), x = v && v.find(k => k !== id); return !x || !p.w[x] ? 0 : p.ev[x] ? 2 : 1; },
};
// 떨어지는 운석과 꿀 웅덩이
function updateFalls(dt) {
  for (const f of G.falls) {
    if ((f.t += dt) < 0.5) continue;
    f.done = true; G.src = 'meteor';
    for (const e of targets()) if ((e.x - f.x) ** 2 + (e.y - f.y) ** 2 < (f.r + e.r) ** 2) hitFx(e, f.dmg, '#ffb35c');
    ring(f.x, f.y, '#ff8c42', f.r); part(f.x, f.y, '#ffb35c', 10, 190, 4, 0.4); debris(f.x, f.y, '#a0705a', 4); G.shake = Math.max(G.shake, 2.5); Sound.play('pop');
  }
  G.falls = G.falls.filter(f => !f.done);
  for (const z of G.zones) {
    z.t += dt; z.y += 14 * dt;
    if (z.evo) clearBullets(z.x, z.y, z.r * 0.8, true);
    const tick = (z.hit -= dt) <= 0; if (tick) z.hit = 0.25;
    G.src = 'honey';
    for (const e of targets()) if ((e.x - z.x) ** 2 + ((e.y - z.y) * 1.3) ** 2 < (z.r + e.r * 0.5) ** 2) { if (!e.boss) e.slowT = G.time + 0.1; if (tick) hitFx(e, z.dps * 0.25, '#ffc93d', true); }
  }
  G.zones = G.zones.filter(z => z.t < z.life);
}
// 지금 맞힐 수 있는 대상 (보스 + 해충)
function targets() {
  const B = G.boss && !G.boss.entering && !G.boss.ghost ? G.boss : null;
  const list = G.enemies.filter(e => !e.dead && !e.ghost && e.y > -10);
  if (B) list.push(B);
  return list;
}
// 무기 피해 + 작은 효과
function hitFx(e, dmg, c, quiet) {
  if (e.invul || e.guarded) { e.flash = 0.03; return; }
  damage(e, dmg);
  if (!quiet || Math.random() < 0.3) part(e.x + rand(-e.r, e.r) * 0.5, e.y + rand(-e.r, e.r) * 0.5, c, 2, 90, 2.5, 0.25);
}
