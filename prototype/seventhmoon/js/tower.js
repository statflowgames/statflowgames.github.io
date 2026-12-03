// 심연의 탑: 끝없이 오르는 층. 한 층은 1~2분, 10층마다 강화 보스, 25층마다 보스 군단, 층마다 무작위 규칙 (50층부터 둘).
// ✏️ 2026-12-03 100층 = 정복 (확정 전설은 여기까지), 101층부터는 기록 도전 (칭호·주간 기록)
const TOWER_POOLS = [
  ['grunt', 'spear', 'shaman', 'wolf'],
  ['ratkin_blade', 'ratkin_xbow', 'pirate', 'slime'],
  ['mummy', 'scorpion', 'skeleton_archer', 'snakeman'],
  ['frostwolf', 'snow_brute', 'ice_spirit', 'dwarf_miner'],
  ['gargoyle', 'construct', 'harpy', 'cultist', 'shadow_knight'],
  ['imp', 'hound', 'leech', 'shade_hero'],
];
const TOWER_BOSSES = ['barkhaul', 'toothcrusher', 'captain_mog', 'gloob', 'twinsting', 'sehera', 'frost_wyvern', 'hrimgar', 'golem7', 'orvex', 'orvex_eclipse', 'azmal'];
const TOWER_THEMES = ['forest', 'village', 'swamp', 'harbor', 'sewer', 'desert', 'tomb', 'snow', 'dwarf', 'tower', 'abyss'];
const TOWER_RULES = [
  { id: 'brutal', ko: '적의 공격이 50% 아프다 · 보상 2배', dmgMul: 1.5, reward: 2 },
  { id: 'tough', ko: '적 체력 +60% · 보상 1.5배', hpMul: 1.6, reward: 1.5 },
  { id: 'noheal', ko: '체력 회복 불가 · 대신 주는 피해 +50%', noHeal: true, heroDmg: 1.5 },
  { id: 'swift', ko: '적이 빨라진다', speedMul: 1.35 },
  { id: 'awaken', ko: '각성 게이지가 두 배로 찬다', awkMul: 2 },
  { id: 'gold', ko: '금화 3배', goldMul: 3 },
  { id: 'crowd', ko: '적이 더 많이 몰려온다 · 보상 1.5배', extra: 2, reward: 1.5 },
  { id: 'glass', ko: '서로 주는 피해 2배', dmgMul: 2, heroDmg: 2 },
];
// 시드가 있는 난수 (같은 층은 같은 구성)
function seeded(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
// ✏️ 2026-12-03 탑 개편
//   · 5층마다 장이 하나씩 올라 56층에서 12장 기준 (전에는 26층에서 6장으로 멈췄다). 단, 내가 간 장까지만 (2부 몬스터·보스 미리 보기 방지, 최소 6장)
//   · 세기(체력·공격)는 전과 같은 곡선: 장 배율이 오른 만큼 층 배율을 덜어 낸다
//   · 🆕 25층마다 보스 군단층 (25·75… 2마리, 50·150… 3마리, 100·200… 4마리). 보스 하나하나는 체력 55%
//   · 🆕 50층부터 규칙 두 개 (센 규칙은 하나까지)
const TOWER_HEAVY = ['brutal', 'tough', 'glass', 'crowd'];
function towerCap() { const s = typeof Save !== 'undefined' && Save.data; return Math.max(6, Math.min(12, (s && s.ch) || 6)); }
function towerChPool(c) {
  if (c <= 6) return TOWER_POOLS[c - 1];
  const p = typeof P2_STAGES !== 'undefined' && P2_STAGES.find(x => x[0] === c);
  return p ? p[1] : TOWER_POOLS[5];
}
function towerChThemes(c) {
  const p = c > 6 && typeof P2_STAGES !== 'undefined' && P2_STAGES.find(x => x[0] === c);
  return p ? [p[2], p[3]].filter(k => THEMES[k]) : [];
}
// 장마다 보스 (중간 보스·장 보스): STAGES 에서 읽는다
function towerBossesUpTo(c) {
  const out = [];
  for (let k = 1; k <= c; k++) for (const id of ['a3', 'boss']) {
    const st = typeof STAGES !== 'undefined' && STAGES[`c${k}_${id}`];
    const w = st && st.boss && st.waves[st.waves.length - 1];
    const b = w && w[0] && w[0].split(',')[0].split('*')[0].trim();
    if (b && MONDEF[b] && MONDEF[b].boss && !out.some(o => o.id === b)) out.push({ id: b, ch: k });
  }
  return out.length ? out : TOWER_BOSSES.map((id, i) => ({ id, ch: 1 + (i >> 1) }));
}
function towerLegion(n) { return n % 25 === 0 ? (n % 100 === 0 ? 4 : n % 50 === 0 ? 3 : 2) : 0; }
function towerRule(n, r) {
  if (n < 3) return null;
  const a = TOWER_RULES[Math.floor(r() * TOWER_RULES.length)];
  if (n < 50) return a;
  const rest = TOWER_RULES.filter(x => x !== a && !(TOWER_HEAVY.includes(a.id) && TOWER_HEAVY.includes(x.id)));
  const b = rest[Math.floor(r() * rest.length)];
  const m = (k, d = 1) => (a[k] || d) * (b[k] || d);
  return {
    id: a.id + '+' + b.id, ko: a.ko + '  |  ' + b.ko, parts: [a, b],
    dmgMul: m('dmgMul'), hpMul: m('hpMul'), heroDmg: m('heroDmg'), speedMul: m('speedMul'), awkMul: m('awkMul'), goldMul: m('goldMul'),
    reward: m('reward'), extra: (a.extra || 0) + (b.extra || 0), noHeal: !!(a.noHeal || b.noHeal),
  };
}
// 짧은 규칙 글 (앞부분만). 번역한 뒤에 자른다 (✏️ 2026-12-03 전에는 한국어를 먼저 잘라 번역이 안 됐다)
function towerRuleShort(rule) { return rule ? (rule.parts || [rule]).map(x => tr(x.ko).split(' · ')[0]).join('  |  ') : ''; }
function towerFloor(n, runSeed = 7) {
  const r = seeded(n * 9301 + runSeed * 49297);
  const pick = a => a[Math.floor(r() * a.length)];
  const cap = towerCap();
  const tier = Math.min(cap - 1, Math.floor((n - 1) / 5));
  const ch = 1 + tier;
  const pool = [...towerChPool(ch), ...(ch > 1 ? towerChPool(ch - 1).slice(0, 2) : [])];
  const legion = towerLegion(n);
  const boss = n % 10 === 0 || legion > 0;
  const rule = towerRule(n, r);
  const group = cnt => Array.from({ length: cnt }, () => pick(pool)).join(',');
  const extra = rule && rule.extra ? rule.extra : 0;
  const size = 3 + Math.min(3, Math.floor(n / 8)) + extra;
  // 보스: 몬스터보다 한 장 앞 장의 보스 둘(중간·장 보스)을 번갈아. 장이 끝까지 오른 뒤(내가 간 장 기준)에는 2부(7장~) 보스 전부를 돌아가며
  const all = towerBossesUpTo(ch);
  const top = n > cap * 5;
  const near = top ? all.filter(b => b.ch >= Math.max(1, cap - 5)) : all.filter(b => b.ch === Math.max(1, ch - 1));
  const cand = near.length ? near : all;
  let waves;
  if (legion) {
    // 군단: 서로 다른 보스. 2마리는 함께, 3·4마리는 둘이 먼저 나오고 나머지는 하나씩 합류
    const bag = [...all].sort((x, y) => y.ch - x.ch).slice(0, Math.max(legion, 6)).map(b => b.id), ids = [];
    while (ids.length < legion && bag.length) ids.push(bag.splice(Math.floor(r() * bag.length), 1)[0]);
    waves = [[ids.slice(0, 2).join(','), ...ids.slice(2)]];
  } else if (boss) waves = [[group(size)], [cand[Math.floor(n / 10) % cand.length].id]];
  else waves = [[group(size), group(size - 1)], [group(size), group(size)]];
  const themes = [...TOWER_THEMES, ...(ch > 6 ? [...towerChThemes(ch), ...towerChThemes(ch - 1)] : [])];
  // 세기: 예전 곡선 (6장 × (1 + 층×4%)) 을 그대로 두고, 장 배율이 6장보다 센 만큼 층 배율에서 뺀다
  const base = 1 + n * 0.04 + (boss ? 0.3 : 0);
  const k = ch > 6 ? chapterScale(6).hp / chapterScale(ch).hp : 1;
  return {
    name: legion ? tf('{0}층 · 보스 군단', n) : boss ? tf('{0}층 · 강화 보스', n) : tf('{0}층', n), theme: pick(themes), waves, boss, tower: n, rule, legion,
    chScale: ch, floorMul: base * k,
  };
}
// 🆕 2026-12-03 칭호 (최고 기록이 이 층을 넘으면)
const TOWER_TITLES = [[100, '탑 정복'], [150, '심연을 걷는 자'], [200, '달 너머'], [300, '끝없는 밤']];
function towerTitle(best) { const t = TOWER_TITLES.filter(([f]) => best >= f).pop(); return t ? t[1] : null; }
function towerNextBoss(n) { let m = n + 1; while (m % 10 && m % 25) m++; return m; }
// 10층마다 이어서 시작할 수 있다
function towerCheckpoints(best) { const out = [1]; for (let f = 11; f <= best + 1; f += 10) out.push(f); return out; }

// ---------------- 일일 도전 · 주간 보스 러시 ----------------
function dayKey(d = new Date()) { return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }
function weekKey(d = new Date()) { return Math.floor((d.getTime() / 86400000 + 3) / 7); }
// 오늘의 도전: 날짜로 정해지는 고정 던전과 규칙. 하루 한 번 큰 보상
function dailyDef(s) {
  const key = dayKey(), r = seeded(key);
  const n = Math.max(3, 5 * (s.ch - 1) + 3);
  const def = towerFloor(n, key % 100000);
  def.rule = TOWER_RULES[Math.floor(r() * TOWER_RULES.length)];
  def.mode = 'daily'; def.tower = 0; def.name = tf('오늘의 도전 ({0}월 {1}일)', String(key).slice(4, 6), String(key).slice(6));
  def.waves = [...def.waves.filter(w => w.length > 1 || w[0].includes(',')), [def.waves[0][0], def.waves[0][0]]];
  def.boss = false;
  return def;
}
// 주간 보스 러시: 챕터 보스 6마리를 연달아. 기록을 잰다
function rushDef(s) {
  const ch = Math.max(1, Math.min(12, s.ch));
  return {
    name: '주간 보스 러시', theme: 'abyss', mode: 'rush', tower: 0, boss: true, allBoss: true,
    waves: [['barkhaul'], ['gloob'], ['sehera'], ['hrimgar'], ['orvex'], ['azmal']],
    chScale: ch, floorMul: 0.55 + ch * 0.12, rule: null,
  };
}
function fmtTime(ms) { const t = Math.round(ms / 1000); return tf('{0}분 {1}초', Math.floor(t / 60), String(t % 60).padStart(2, '0')); }
