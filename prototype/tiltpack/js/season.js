// 계절: 날짜에 맞춰 눈·꽃잎·반딧불·낙엽이 날리고, 특별한 날에는 인사와 노래가 바뀐다
const SEASONS = [ // 이름, 날리는 것, 시작·끝(월·일), 인사, 노래, 상자 리본 색
  { k: 'xmas', fall: 'snow', a: 1215, b: 1226, hi: 'hiXmas', song: 'xmas', box: '#e2483f' },
  { k: 'year', fall: 'snow', a: 1227, b: 1231, hi: 'hiYear' }, { k: 'year', fall: 'snow', a: 101, b: 105, hi: 'hiYear' },
  { k: 'winter', fall: 'snow', a: 106, b: 220 }, { k: 'spring', fall: 'petal', a: 320, b: 420 },
  { k: 'summer', fall: 'glow', a: 701, b: 820 }, { k: 'autumn', fall: 'leaf', a: 1001, b: 1115 },
];
export const seasonOf = (d = new Date()) => { const n = (d.getMonth() + 1) * 100 + d.getDate(); return SEASONS.find(s => n >= s.a && n <= s.b) || null; };
export function dress(el, s) { // 배경 위, 화면 아래에 까는 층
  el.className = s ? s.fall : ''; el.innerHTML = '';
  if (!s) return;
  for (let i = 0; i < 20; i++) { const e = document.createElement('i'), n = 0.5 + Math.random() * 0.8;
    e.style.cssText = `left:${(i * 5.3 + Math.random() * 6) % 100}%;--n:${n.toFixed(2)};--x:${Math.round(Math.random() * 90 - 45)}px;animation-duration:${(16 - n * 6 + Math.random() * 6).toFixed(1)}s;animation-delay:${(-Math.random() * 20).toFixed(1)}s`; el.appendChild(e); }
}
