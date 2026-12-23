// 코드로 그린 작은 그림들 (기기마다 모양이 다른 이모지 대신). 굵은 갈색 선 + 납작한 색
const O = '#6b3f1f';
const P = {
  gear: `<path d="M16 3l2.4 3.6 4.2-1 .9 4.3 4.2.9-1 4.2L29.5 17l-2.8 2.6 1 4.2-4.2.9-.9 4.3-4.2-1L16 31l-2.4-3-4.2 1-.9-4.3-4.2-.9 1-4.2L2.5 17l2.8-2-1-4.2 4.2-.9.9-4.3 4.2 1z" fill="#e7b678"/><circle cx="16" cy="17" r="4.6" fill="#fff8ec"/>`,
  menu: `<rect x="5" y="6" width="22" height="5" rx="2.5" fill="#e7b678"/><rect x="5" y="14" width="22" height="5" rx="2.5" fill="#e7b678"/><rect x="5" y="22" width="22" height="5" rx="2.5" fill="#e7b678"/>`,
  bulb: `<path d="M16 3a9 9 0 0 0-5.4 16.2c1 .8 1.4 1.8 1.4 3h8c0-1.200.4-2.200 1.400-3A9 9 0 0 0 16 3z" fill="#ffd84d"/><path d="M12.500 25.500h7M13.500 28.500h5" fill="none"/><path d="M13 12l3 3 3-3" fill="none"/>`,
  truck: `<path d="M2 8h17v15H2z" fill="#f2b45e"/><path d="M19 13h6l5 5v5H19z" fill="#6cc0ea"/><path d="M8 8v6h5V8" fill="#fff1d2"/><circle cx="8.500" cy="24" r="3.300" fill="#fff8ec"/><circle cx="23.500" cy="24" r="3.300" fill="#fff8ec"/>`,
  box: `<path d="M4 11h24v17H4z" fill="#e9a75b"/><path d="M4 11l5-6h14l5 6z" fill="#f6c787"/><path d="M13 11h6v7l-3-2-3 2z" fill="#fff1d2"/>`,
  house: `<path d="M6 15v13h20V15" fill="#fff1d2"/><path d="M3 16L16 4l13 12z" fill="#ef7d62"/><path d="M13 28v-8h6v8z" fill="#c98a4c"/>`,
  shirt: `<path d="M11 5L3 10l3 7 4-2v13h12V15l4 2 3-7-8-5c-1 3-3 4-5 4s-4-1-5-4z" fill="#4fb0a5"/>`,
  stamp: `<circle cx="16" cy="13" r="10" fill="#ff8d7a"/><path d="M10 21l-2 9 8-4 8 4-2-9" fill="#6cc0ea"/><path d="M16 7.500l1.800 3.600 4 .5-2.900 2.800.7 4L16 16.500l-3.600 1.900.7-4-2.900-2.800 4-.5z" fill="#fff1d2" stroke-width="1.500"/>`,
  fire: `<path d="M16 3c1 5 8 8 8 16a8 8 0 0 1-16 0c0-4 2-6 3-8 1 2 2 3 3 3 0-4 0-7 2-11z" fill="#ff8a3d"/><path d="M16 17c1 2 3.500 3 3.500 6a3.500 3.500 0 0 1-7 0c0-2.500 2.500-3.500 3.500-6z" fill="#ffe07a" stroke="none"/>`,
  bolt: `<path d="M18 2L6 18h8l-2 12 14-17h-9z" fill="#ffd34f"/>`,
  skip: `<path d="M5 7l11 9-11 9z" fill="#6cc0ea"/><path d="M16 7l11 9-11 9z" fill="#6cc0ea"/>`,
  undo: `<path d="M12 5L4 12l8 7v-4.500c7 0 10 2 13 7 0-8-5-12-13-12z" fill="#e7b678"/>`,
  redo: `<path d="M26 16a10 10 0 1 1-3-7l-3 3h9V3l-3 3" fill="none" stroke-width="3"/>`,
  trophy: `<path d="M9 4h14v9a7 7 0 0 1-14 0z" fill="#ffd34f"/><path d="M9 7H4c0 5 2 7 6 8M23 7h5c0 5-2 7-6 8" fill="none"/><path d="M16 20v5M10 28h12v-3H10z" fill="#e9a75b"/>`,
  lock: `<path d="M10 14V10a6 6 0 0 1 12 0v4" fill="none" stroke-width="3"/><rect x="6" y="14" width="20" height="14" rx="4" fill="#d9c4a6"/><circle cx="16" cy="21" r="2" fill="${O}"/>`,
  pencil: `<path d="M5 27l2-8L21 5l6 6-14 14z" fill="#ffd34f"/><path d="M18 8l6 6" fill="none"/><path d="M7 19l6 6" fill="none"/>`,
  share: `<path d="M20 5l9 8-9 8v-5c-8 0-12 2-15 8 0-9 5-14 15-14z" fill="#8fd06a"/>`,
  play: `<path d="M9 5l17 11L9 27z" fill="#fff8ec"/>`,
  trash: `<path d="M7 10h18l-2 18H9z" fill="#c9d3d8"/><path d="M4 9h24M12 9V5h8v4M13 14v10M19 14v10" fill="none"/>`,
  check: `<path d="M5 17l7 7L27 8" fill="none" stroke="#4e9a4b" stroke-width="5"/>`,
  // 도구
  power: `<path d="M8 13c-5 0-5-7 0-7 1-4 7-4 8 0 1-4 7-4 8 0 5 0 5 7 0 7z" fill="#fff1d2"/><path d="M7 13h18l-3 15H10z" fill="#ff8d7a"/><path d="M13 14l1 13M19 14l-1 13" fill="none"/>`,
  door: `<path d="M5 13h22v15H5z" fill="#e9a75b"/><path d="M2 8l7 5M30 8l-7 5" fill="none" stroke-width="4"/><path d="M16 3v14M12 13l4 5 4-5" fill="none" stroke="#e0783f" stroke-width="3"/>`,
  wrap: `<rect x="4" y="4" width="24" height="24" rx="5" fill="#bfe8f7"/><g fill="#eefaff"><circle cx="11" cy="11" r="3.500"/><circle cx="21" cy="11" r="3.500"/><circle cx="11" cy="21" r="3.500"/><circle cx="21" cy="21" r="3.500"/></g>`,
  gold: `<path d="M16 14C10 4 3 6 5 12s8 4 11 2c3 2 9 4 11-2s-5-8-11 2z" fill="#ffd34f"/><path d="M14 15L7 28l5-2 2 4 3-14M18 15l7 13-5-2-2 4-2-14" fill="#ffc02e"/>`,
  eye: `<path d="M3 20L21 8l5 8-20 9z" fill="#6cc0ea"/><path d="M21 8l4-3 6 9-5 2z" fill="#ffd34f"/><path d="M14 21l-4 9M15 21l5 9" fill="none"/>`,
  small: `<path d="M7 11h18l2 18H5z" fill="#f5cfa0"/><path d="M12 14V8a4 4 0 0 1 8 0v6" fill="none"/><path d="M16 25c-5-3-4-7-2-7 1 0 2 1 2 2 0-1 1-2 2-2 2 0 3 4-2 7z" fill="#ff8d7a" stroke-width="1.500"/>`,
  free: `<path d="M8 29V16L6 9c-.5-3 3-3 4 0l2 4V5c0-3 4-3 4 0V4c0-3 4-3 4 0v2c0-3 4-3 4 0v14l-2 9z" fill="#fff1d2"/><path d="M8 24h15" fill="none" stroke="#e0783f" stroke-width="3"/>`,
  early: `<circle cx="16" cy="18" r="11" fill="#fff8ec"/><path d="M16 11v7l5 3M12 3h8M16 3v4" fill="none"/>`,
  tape: `<circle cx="14" cy="15" r="11" fill="#ffc7d5"/><circle cx="14" cy="15" r="4.500" fill="#fff8ec"/><path d="M14 26h15v-4H22" fill="#ffc7d5"/>`,
};
export const icon = (n, s = 28) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 32 32" fill="none" stroke="${O}" stroke-width="2.200" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${P[n] || ''}</svg>`;
export const ICONS = Object.keys(P);
