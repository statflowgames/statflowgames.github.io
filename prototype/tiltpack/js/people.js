// 의뢰인 동물 10명 — 전용 그림이 올 때까지 쓰는 코드 그림 (100×100)
const O = 'stroke="#6b3a17" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
const c = (x, y, r, f, e = O) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${e}/>`;
const el = (x, y, a, b, f, e = O, r = 0) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" ${e} transform="rotate(${r} ${x} ${y})"/>`;
const p = (d, f = 'none', e = O) => `<path d="${d}" fill="${f}" ${e}/>`;
const N = '';
const eyes = (y = 52, x = 15, r = 4.6) => [-1, 1].map(s => c(50 + s * x, y, r, '#3a2114', N) + c(50 + s * x + 1.6, y - 1.8, r * .34, '#fff', N)).join('');
const cheeks = (y = 63, x = 25) => [-1, 1].map(s => el(50 + s * x, y, 6, 4, 'rgba(244,110,110,.5)', N)).join('');
const smile = (y = 66) => p(`M43 ${y} Q46.5 ${y + 5} 50 ${y} Q53.5 ${y + 5} 57 ${y}`);
const nose = (y = 61, f = '#3a2114') => el(50, y, 4.4, 3.2, f, N);
const body = f => p('M18 104 Q20 82 50 82 Q80 82 82 104 Z', f);
const head = (f, a = 34, b = 30) => el(50, 57, a, b, f);
const pair = fn => fn(-1) + fn(1);
export const PEOPLE = [
  // 토끼
  body('#8fc7e8') + pair(s => el(50 + s * 14, 20, 8, 21, '#fff', O, s * 9) + el(50 + s * 14, 21, 3.6, 14, '#f9b8c2', N, s * 9)) + head('#fff') + eyes() + cheeks() + nose(61, '#f08a9b') + smile(65),
  // 곰
  body('#d9594c') + pair(s => c(50 + s * 25, 32, 11, '#b67a45') + c(50 + s * 25, 32, 5, '#e6b98a', N)) + head('#b67a45') + el(50, 67, 14, 10, '#f1d3ad', N) + eyes() + cheeks() + nose() + smile(66) + pair(s => c(50 + s * 15, 52, 10, 'none')) + p('M40 51 Q50 47 60 51'),
  // 고양이
  body('#f2c14b') + pair(s => p(`M${50 + s * 32} 50 L${50 + s * 31} 20 L${50 + s * 10} 31 Z`, '#8f8fa3') + p(`M${50 + s * 27} 40 L${50 + s * 27} 28 L${50 + s * 18} 33 Z`, '#f9b8c2', N)) + head('#8f8fa3') + p('M50 28 L50 37 M42 29 L43 36 M58 29 L57 36') + eyes() + cheeks() + nose(61, '#f08a9b') + smile(65) + pair(s => p(`M${50 + s * 30} 62 L${50 + s * 43} 59 M${50 + s * 30} 67 L${50 + s * 43} 69`)),
  // 코알라
  body('#7fb77e') + pair(s => c(50 + s * 32, 40, 16, '#a7b0bd') + c(50 + s * 32, 41, 9, '#e3d5dc', N)) + head('#a7b0bd') + pair(s => p(`M${50 + s * 15 - 6} 53 Q${50 + s * 15} 58 ${50 + s * 15 + 6} 53`)) + cheeks() + el(50, 60, 7, 10, '#4a4350') + smile(72),
  // 오리
  body('#6cb0dd') + p('M46 28 Q44 14 55 13 Q52 20 57 27 Z', '#ffd758') + head('#ffd758') + eyes(50) + cheeks(62, 27) + p('M35 62 Q50 54 65 62 Q58 73 50 73 Q42 73 35 62 Z', '#f6923a') + p('M37 63 Q50 67 63 63'),
  // 돼지
  body('#a98be0') + pair(s => p(`M${50 + s * 30} 40 Q${50 + s * 34} 22 ${50 + s * 14} 29 Z`, '#f79fae')) + head('#ffb9c4') + eyes(50) + cheeks(62, 27) + el(50, 63, 11, 8, '#f58fa3') + pair(s => el(50 + s * 4, 63, 1.9, 3, '#8c3f50', N)) + p('M44 75 Q50 79 56 75'),
  // 개구리
  body('#ffb84d') + pair(s => c(50 + s * 18, 32, 12, '#86c95a') + c(50 + s * 18, 32, 6.5, '#fff', N) + c(50 + s * 18, 33, 4, '#3a2114', N)) + el(50, 60, 35, 26, '#86c95a') + cheeks(64, 26) + p('M32 64 Q50 80 68 64') + pair(s => c(50 + s * 4, 55, 1.4, '#3a2114', N)),
  // 여우
  body('#4fa79a') + pair(s => p(`M${50 + s * 34} 48 L${50 + s * 33} 14 L${50 + s * 9} 31 Z`, '#ee8a3c') + p(`M${50 + s * 28} 37 L${50 + s * 28} 24 L${50 + s * 18} 31 Z`, '#5b3520', N)) + head('#ee8a3c') + p('M17 60 Q34 58 50 68 Q66 58 83 60 Q76 87 50 87 Q24 87 17 60 Z', '#fff3e0', N) + el(50, 57, 34, 30, 'none') + eyes() + cheeks(66, 25) + nose(66) + smile(71),
  // 펭귄
  body('#46587a') + head('#46587a') + p('M50 43 Q36 32 25 45 Q17 70 36 80 Q50 86 64 80 Q83 70 75 45 Q64 32 50 43 Z', '#fff', N) + eyes(54, 13) + cheeks(65, 21) + p('M42 62 Q50 57 58 62 Q50 72 42 62 Z', '#f6923a') + p('M46 27 Q50 18 55 26', 'none'),
  // 판다 이장님
  body('#5aa06b') + pair(s => c(50 + s * 26, 31, 11, '#3f3a42')) + head('#fff') + pair(s => el(50 + s * 15, 53, 9, 11, '#3f3a42', N, s * 28) + c(50 + s * 14.5, 52, 4.4, '#fff', N) + c(50 + s * 14.5, 52.6, 3, '#1d1410', N)) + cheeks(67, 25) + nose() + smile(65) + p('M24 28 Q50 10 76 28 L70 31 Q50 20 30 31 Z', '#e8c98d'),
];
export const portrait = i => `<svg viewBox="0 0 100 100" aria-hidden="true">${PEOPLE[i % PEOPLE.length]}</svg>`;
