// 은하 방역대 - 무기 7종 + 보조 장비 7종 + 진화 (2.0)
// - 무기 칸 4개(살충 분사기 포함), 보조 장비 칸 4개. 레벨업 카드로 새로 얻거나 단계를 올린다
// - 무기 5단계 + 짝이 되는 보조 장비를 가지고 보스를 잡으면, 보스가 떨어뜨린 보급 상자에서 진화
// - 피해 = 무기 기본값 × p.dmg(기체·연구소) × 공격력 장비
const WEAPON_IDS = ['spray', 'missile', 'drone', 'laser', 'flame', 'saw', 'bolt'];
const PASSIVE_IDS = ['dmg', 'rate', 'area', 'cool', 'magnet', 'shield', 'hpmax'];
const W_ICON = { spray: '💨', missile: '🚀', drone: '🐝', laser: '🔆', flame: '🔥', saw: '⚙️', bolt: '🌩️' };
const P_ICON = { dmg: '💥', rate: '⏩', area: '⭕', cool: '⏳', magnet: '🧲', shield: '🛡️', hpmax: '❤️' };
const P_MAX = { dmg: 5, rate: 5, area: 5, cool: 5, magnet: 3, shield: 3, hpmax: 3 };
const W_MAX = 5, W_SLOTS = 4, P_SLOTS = 4;
// 진화 짝: 무기 → 보조 장비
const EVO = { spray: 'rate', missile: 'dmg', drone: 'shield', laser: 'area', flame: 'hpmax', saw: 'magnet', bolt: 'cool' };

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
    p.wt = { missile: 0.6, drone: 0, laser: 1.2, flame: 0, saw: 0, bolt: 1 };
    p.beam = 0; p.sawA = 0;
  },
  // 진화할 수 있는 무기 (5단계 + 짝 장비 보유, 아직 진화 전)
  evolvable(p) { return WEAPON_IDS.filter(id => p.w[id] >= W_MAX && !p.ev[id] && (p.ps[EVO[id]] || 0) > 0); },
  evolve(p, id) {
    p.ev[id] = true;
    Sound.play('evolve');
    G.flash = 0.5; G.shake = 10; ring(p.x, p.y, '#ffd23f', 140); part(p.x, p.y, '#ffd23f', 40, 260, 4);
    G.evoBanner = { id, t: 0 };
  },

  // ---- 레벨업 카드 ----
  // 카드: { id, icon, name, desc, tag, apply }
  card(kind, id) {
    const p = G.p, L = tl('weapons');
    if (kind === 'w') {
      const lv = p.w[id] || 0, w = L[id], descs = id === 'spray' && p.noSpread ? L.sprayHarpoon : w[1];
      return { id: 'w:' + id, icon: W_ICON[id], name: w[0], desc: descs[lv], tag: lv ? `Lv ${lv} → ${lv + 1}` : t('newTag'),
        hint: lv + 1 >= W_MAX && !p.ev[id] ? t('evoHint', { icon: P_ICON[EVO[id]], name: tl('passives')[EVO[id]][0] }) : '',
        isNew: !lv, apply: p => { p.w[id] = lv + 1; } };
    }
    const lv = p.ps[id] || 0, s = tl('passives')[id];
    const pair = WEAPON_IDS.find(w => EVO[w] === id);
    return { id: 'p:' + id, icon: P_ICON[id], name: s[0], desc: s[1], tag: lv ? `Lv ${lv} → ${lv + 1}` : t('newTag'),
      hint: p.w[pair] && !p.ev[pair] ? t('evoHint', { icon: W_ICON[pair], name: L[pair][0] }) : '', isNew: !lv,
      apply: p => { p.ps[id] = lv + 1; Arms.passiveNow(p, id, lv + 1); } };
  },
  // 바로 효과가 붙는 장비 (나머지는 쏠 때 계산)
  passiveNow(p, id, lv) {
    if (id === 'magnet') p.magnet *= 1.3;
    if (id === 'shield') { if (lv <= 2) { p.shieldMax++; p.shield = p.shieldMax; } else p.shieldMul = (p.shieldMul || 1) * 0.7; }
    if (id === 'hpmax') { p.hpMax++; p.hp++; }
  },
  // 고를 수 있는 카드 전부 (무게: 가진 것 올리기 1, 새로 얻기 0.8)
  pool(p, armOnly) {
    const out = [];
    const wn = Object.keys(p.w).length, pn = Object.keys(p.ps).length;
    for (const id of WEAPON_IDS) {
      const lv = p.w[id] || 0;
      if (armOnly) { if (!lv) out.push(['w', id, 1]); continue; }
      if (lv ? lv < W_MAX : wn < W_SLOTS) out.push(['w', id, lv ? 1 : 0.8]);
    }
    if (!armOnly) for (const id of PASSIVE_IDS) {
      const lv = p.ps[id] || 0;
      if (lv ? lv < P_MAX[id] : pn < P_SLOTS) out.push(['p', id, lv ? 1 : 0.7]);
    }
    return out;
  },
  choices(p, n = 3, armOnly = false) {
    const pool = this.pool(p, armOnly), picks = [];
    const rnd = G.crand || Math.random;
    while (picks.length < n && pool.length) {
      let r = rnd() * pool.reduce((a, x) => a + x[2], 0), k = 0;
      for (; k < pool.length - 1; k++) if ((r -= pool[k][2]) <= 0) break;
      const [kind, id] = pool.splice(k, 1)[0];
      picks.push(this.card(kind, id));
    }
    return picks;
  },

  // 중간 섹터부터 시작: 고른 무기와 그 짝 장비를 먼저 키우고, 나머지는 레벨업 카드처럼 무작위로 채운다
  supply(p, sec, main) {
    const evo = Run.START_EVO[sec];
    // 보스 보급 상자로 받았을 레벨(섹터마다 1)까지 더한다. 진화는 상자 하나를 쓴다
    let n = Run.START_LV[sec] - 1 + sec - evo;
    const give = c => { if (!c) return; c.apply(p); p.lv[c.id] = (p.lv[c.id] || 0) + 1; n--; };
    if (n > 0 && !p.ps[EVO[main]]) give(this.card('p', EVO[main]));
    while (n > 0 && p.w[main] < W_MAX) { give(this.card('w', main)); if (n > 0) give(this.choices(p, 1)[0]); }
    while (n > 0) { const c = this.choices(p, 1)[0]; if (!c) break; give(c); }
    for (let i = 0; i < evo; i++) { const id = this.evolvable(p)[0]; if (id) p.ev[id] = true; }
    p.level = Run.START_LV[sec];
    for (let i = 1; i < p.level; i++) p.xpNext = nextXp(p.xpNext);
    p.hp = p.hpMax;
  },

  // ---- 쏘기 (매 프레임) ----
  update(p, dt) {
    const D = this.D(p), rm = this.rateMul(p), cm = this.coolMul(p), ar = this.area(p);
    // 살충 분사기
    if ((p.fireT -= dt) <= 0) {
      const l = p.w.spray || 1, evo = p.ev.spray;
      p.fireT = 1 / (p.rate * rm * (evo ? 1.5 : 1));
      const n = this.sprayStreams(p), gap = evo ? 0.16 : 0.12;
      const pierce = p.pierce + (l >= 5 ? 1 : 0) + (evo ? 1 : 0) + (p.noSpread ? (l >= 2) + (l >= 4) : 0);
      const dmg = D * 1.35 * (l >= 3 ? 1.3 : 1) * (p.noSpread ? 1 + 0.15 * (l - 1) : 1);
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (i - (n - 1) / 2) * gap;
        G.pb.push({ x: p.x + (i - (n - 1) / 2) * 4, y: p.y - 18, vx: Math.cos(a) * 640, vy: Math.sin(a) * 640, dmg, pierce, r: p.big || evo ? 6 : 4, big: p.big || evo, hits: new Set() });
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
        G.pb.push({ x: p.x + s * 10, y: p.y, vx: s * rand(100, 220), vy: rand(-200, -120), dmg, pierce: 0, r: 4, homing: true, hits: new Set(), bossPref: i % 2 === 0,
          blast: evo ? 34 * ar : 0, bdmg: dmg * 0.6 });
      }
      Sound.play('missile');
    }
    // 꿀벌 드론
    const nd = this.drones(p);
    if (nd && (p.wt.drone -= dt) <= 0) {
      const l = this.lv(p, 'drone'), evo = p.ev.drone;
      p.wt.drone = 0.3 / (rm * (l >= 3 ? 1.3 : 1));
      const dmg = D * (p.droneMul || 1);
      for (const d of dronePos()) {
        if (evo) G.pb.push({ x: d.x, y: d.y - 6, vx: rand(-60, 60), vy: -380, dmg: dmg * 1.4, pierce: 0, r: 3, homing: true, sting: true, hits: new Set() });
        else G.pb.push({ x: d.x, y: d.y - 6, vx: 0, vy: -560, dmg, pierce: 0, r: 3, drone: true, hits: new Set() });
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
        p.beamT = 0.1;
        const dps = (evo ? 34 : ll >= 2 ? 28 : 18) * D;
        for (const e of targets()) if (e.y < p.y && Math.abs(e.x - p.x) < p.beamW / 2 + e.r) hitFx(e, dps * 0.1, '#fff6a8');
      }
    } else p.beam = 0;
    // 화염 분사: 앞쪽 짧은 부채꼴에 계속
    const fl = this.lv(p, 'flame');
    p.flameL = 0;
    if (fl) {
      const evo = p.ev.flame;
      p.flameL = (evo ? 170 : 85 + fl * 12) * ar; p.flameA = evo ? 0.6 : 0.45;
      if ((p.wt.flame -= dt) <= 0) {
        p.wt.flame = 0.15;
        const dps = (evo ? 38 : 10 + fl * 3) * D;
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
      p.sawA += dt * (evo ? 4.2 : 3.2);
      const dmg = D * (evo ? 7 : this.lv(p, 'saw') >= 3 ? 5 : 4);
      for (let i = 0; i < ns; i++) {
        const a = p.sawA + i * Math.PI * 2 / ns, x = p.x + Math.cos(a) * R, y = p.y + Math.sin(a) * R;
        for (const e of targets()) {
          if ((e.x - x) ** 2 + (e.y - y) ** 2 > (e.r + 11) ** 2) continue;
          if ((e.sawT || 0) > G.time) continue;
          e.sawT = G.time + 0.25; hitFx(e, dmg, '#d8e4f0');
        }
        if (evo) clearBullets(x, y, 14, true);
      }
    }
    // 번개 사슬: 적 하나를 치고 가까운 적에게 옮겨 감
    const bl = this.lv(p, 'bolt');
    if (bl && (p.wt.bolt -= dt) <= 0) {
      const evo = p.ev.bolt;
      p.wt.bolt = (bl >= 4 ? 1.3 : 1.8) * cm;
      const chain = evo ? 6 : [0, 2, 3, 3, 3, 5][bl], dmg = D * (evo ? 12 : bl >= 3 ? 10 : 8), range = 95 * ar;
      for (let k = 0; k < (evo ? 3 : 1); k++) {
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
