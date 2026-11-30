// 🆕 2026-11-29 2.5D 분위기: 빛 번짐 · 낮게 깔린 안개 · 공기 입자 · 화면 가장자리 어둡게
//   그림: assets/atmos (tools/build_atmos.py, 의뢰서 docs/art-brief-atmosphere.md)
//   켜는 테마만 ATMOS에 둔다 → 되돌리려면 그 테마 줄을 지우면 끝. 비교용: 주소에 ?noatmos
//   전투를 가리지 않게: 인물 뒤(깊이 < 1000)에는 진하게, 인물 앞(깊이 4300)에는 아주 옅고 작게.
//   글자·버튼(깊이 5000 이상)에는 아무것도 덮지 않는다.
// ✏️ 2026-11-30 6장 다음으로 나머지 21개 테마 전부 (1~12장). 입자는 parts 목록 하나로 정리
//   bgGlow  : 먼 배경 그림 속 광원 (x·y = 배경 그림 1536×1024 좌표, size = 화면 지름, key 없으면 light_glow)
//   bands   : 화면 폭 띠 (안개·연기·김·모래·구름·물빛). add = 빛처럼 더하기, scale = 무늬 크기, driftY = 세로 흐름
//             floor: true 이면 바닥과 함께 움직인다(시차 1) — 잠긴 신전 바닥 물결 빛
//   parts   : 공기 입자. front = 인물 앞(옅고 드물게). fall = 위에서 떨어짐. spin = 빙글 돎(도/초)
const ATMOS = {
  // ---- 1장 ----
  forest: {   // 숲: 노을 해 · 나뭇잎 · 반딧불
    bgGlow: [{ x: 90, y: 110, size: 720, tint: 0xffd890, a: [0.35, 0.55], ms: 3200 },
             { key: 'light_shaft', x: 640, y: 0, size: 1100, tint: 0xffe2a8, a: [0.1, 0.2], ms: 4200, oy: 0.04 }],
    bands: [{ key: 'band_mist', y: 380, h: 110, tint: 0xfff0dc, a: 0.32, sf: 0.45, drift: 8, depth: 9 },
            { key: 'band_mist', y: 432, h: 80, tint: 0xf0e4cc, a: 0.26, sf: 0.8, drift: -10, depth: 12.5 }],
    parts: [{ key: 'p_leaf', fall: true, freq: 520, scale: [0.2, 0.36], a: 0.95, sf: 0.85, spin: 90, speedX: [-40, 10] },
            { key: 'p_firefly', add: true, freq: 300, scale: [0.12, 0.24], a: 0.85, speedY: [-8, -22], sf: 0.75, tint: 0xf4ff9a },
            { key: 'p_leaf', front: true, fall: true, freq: 1600, scale: [0.4, 0.58], a: 0.8, sf: 1.2, spin: 120, speedX: [-50, 0] }],
    vignette: { col: 0x1a1006, a: 0.3 },
  },
  village: {   // 불타는 마을: 불길 일렁임 · 불티 · 연기
    bgGlow: [{ x: 274, y: 80, size: 360, tint: 0xfff0c0, a: [0.3, 0.5], ms: 3000 },
             { x: 124, y: 300, size: 420, tint: 0xff9a40, a: [0.35, 0.65], ms: 900 },
             { x: 384, y: 430, size: 480, tint: 0xff8a30, a: [0.35, 0.65], ms: 1100 },
             { x: 644, y: 490, size: 300, tint: 0xffa040, a: [0.3, 0.6], ms: 800 },
             { x: 1064, y: 380, size: 560, tint: 0xff8a30, a: [0.35, 0.65], ms: 1000 }],
    bands: [{ key: 'band_smoke', y: 230, h: 200, tint: 0x3a2830, a: 0.32, sf: 0.4, drift: 14, depth: 9 },
            { key: 'band_haze', y: 398, h: 90, tint: 0xffa060, a: 0.3, sf: 0.6, drift: 8, depth: 9.5, add: true }],
    parts: [{ key: 'p_ember', add: true, freq: 120, scale: [0.12, 0.3], a: 1, speedY: [-30, -80], sf: 0.8 },
            { key: 'p_ash', front: true, freq: 480, scale: [0.16, 0.3], a: 0.7, speedY: [-20, -55], sf: 1.15, tint: 0x5a4a48 }],
    vignette: { col: 0x1a0804, a: 0.5 },
  },
  swamp: {   // 안개 늪: 초승달 · 빛나는 버섯 · 반딧불 · 포자
    bgGlow: [{ x: 1270, y: 120, size: 420, tint: 0xe8ffb0, a: [0.35, 0.55], ms: 3200 },
             { x: 120, y: 320, size: 360, tint: 0x60ffd0, a: [0.3, 0.55], ms: 2200 },
             { x: 1000, y: 410, size: 420, tint: 0x80ff90, a: [0.3, 0.55], ms: 2600 },
             { x: 1330, y: 430, size: 300, tint: 0x80ff90, a: [0.25, 0.5], ms: 2000 }],
    bands: [{ key: 'band_mist', y: 370, h: 140, tint: 0xc8ffe8, a: 0.5, sf: 0.45, drift: 10, depth: 9 },
            { key: 'band_mist', y: 425, h: 105, tint: 0xa8f0d0, a: 0.42, sf: 0.8, drift: -12, depth: 12.5 }],
    parts: [{ key: 'p_firefly', add: true, freq: 220, scale: [0.12, 0.26], a: 0.9, speedY: [-8, -24], sf: 0.75, tint: 0xd8ff80 },
            { key: 'p_spore', freq: 320, scale: [0.18, 0.34], a: 0.75, speedY: [-10, -30], sf: 0.85 },
            { key: 'p_spore', front: true, freq: 1000, scale: [0.3, 0.45], a: 0.45, speedY: [-14, -34], sf: 1.15 }],
    vignette: { col: 0x041410, a: 0.5 },
  },
  // ---- 2장 ----
  harbor: {   // 항구: 지는 해 · 등불 · 물가 빛무늬
    bgGlow: [{ x: 134, y: 370, size: 640, tint: 0xffc070, a: [0.4, 0.6], ms: 3400 },
             { x: 854, y: 490, size: 200, tint: 0xffc060, a: [0.4, 0.7], ms: 1400 },
             { x: 1404, y: 460, size: 200, tint: 0xffc060, a: [0.4, 0.7], ms: 1600 },
             { x: 1514, y: 480, size: 180, tint: 0xffc060, a: [0.4, 0.7], ms: 1200 }],
    bands: [{ key: 'light_caustics', fade: true, y: 370, h: 80, scale: 0.35, tint: 0xffd8a0, a: 0.28, sf: 0.35, drift: 6, driftY: 5, depth: 1.5, add: true },
            { key: 'band_haze', y: 340, h: 80, tint: 0xffd0c0, a: 0.3, sf: 0.4, drift: 6, depth: 9 }],
    parts: [{ key: 'light_glow', add: true, freq: 260, scale: [0.03, 0.07], a: 0.9, speedY: [-14, -40], sf: 0.85, tint: 0xffd090 },
            { key: 'p_bubble', freq: 800, scale: [0.14, 0.28], a: 0.6, speedY: [-15, -35], sf: 0.9, y: [420, 740] }],
    vignette: { col: 0x200a14, a: 0.3 },
  },
  sewer: {   // 하수도: 등불 · 초록 물빛 · 김 · 물방울
    bgGlow: [{ x: 230, y: 170, size: 300, tint: 0xffd070, a: [0.4, 0.7], ms: 1200 },
             { x: 900, y: 300, size: 220, tint: 0xffd070, a: [0.35, 0.6], ms: 1500 },
             { x: 1150, y: 380, size: 160, tint: 0xffd070, a: [0.3, 0.55], ms: 1300 },
             { x: 1200, y: 400, size: 600, tint: 0x90ff70, a: [0.18, 0.32], ms: 3000 },
             { x: 440, y: 540, size: 360, tint: 0xb0ff60, a: [0.25, 0.45], ms: 2000 },
             { key: 'light_shaft', x: 760, y: 40, size: 800, tint: 0xd0ffb0, a: [0.08, 0.16], ms: 4000, oy: 0.04 }],
    bands: [{ key: 'band_steam', y: 330, h: 140, tint: 0xd8ffd0, a: 0.32, sf: 0.5, drift: 6, depth: 9 },
            { key: 'band_steam', y: 410, h: 90, tint: 0xc8f0c0, a: 0.26, sf: 0.8, drift: -8, depth: 12.5 }],
    parts: [{ key: 'p_drip', fall: true, freq: 520, scale: [0.15, 0.28], a: 0.8, speedY: [160, 260], speedX: [-4, 4], sf: 0.9, tint: 0xd8ffc0, noRot: true },
            { key: 'p_dust', add: true, freq: 280, scale: [0.1, 0.22], a: 0.6, speedY: [-6, -18], sf: 0.8, tint: 0xe0ffd0, y: [150, 720] }],
    vignette: { col: 0x041008, a: 0.55 },
  },
  // ---- 3장 ----
  desert: {   // 사막: 햇빛 줄기 · 모래바람
    bgGlow: [{ key: 'light_shaft', x: 1100, y: 0, size: 1300, tint: 0xfff0c0, a: [0.12, 0.22], ms: 4200, oy: 0.04 }],
    bands: [{ key: 'band_sand', y: 330, h: 150, tint: 0xffe0a8, a: 0.35, sf: 0.5, drift: 40, depth: 9 },
            { key: 'band_haze', y: 398, h: 80, tint: 0xfff0d0, a: 0.32, sf: 0.6, drift: 10, depth: 9.5 }],
    parts: [{ key: 'p_sand', freq: 170, scale: [0.25, 0.5], a: 0.7, speedX: [80, 160], speedY: [-6, 6], sf: 0.8, tint: 0xffe6b8, y: [200, 740], noRot: true },
            { key: 'p_dust', front: true, freq: 750, scale: [0.14, 0.26], a: 0.5, speedX: [40, 90], speedY: [-8, 8], sf: 1.15 }],
    vignette: { col: 0x2a1404, a: 0.25 },
  },
  tomb: {   // 묘실: 푸른 화로 · 아치 빛줄기 · 먼지
    bgGlow: [{ x: 250, y: 330, size: 420, tint: 0x70b0ff, a: [0.4, 0.7], ms: 1000 },
             { x: 1410, y: 350, size: 420, tint: 0x70b0ff, a: [0.4, 0.7], ms: 1200 },
             { x: 480, y: 400, size: 380, tint: 0xffd070, a: [0.15, 0.3], ms: 2800 },
             { key: 'light_shaft', x: 960, y: 120, size: 700, tint: 0x90b8ff, a: [0.12, 0.22], ms: 3800, oy: 0.04 }],
    bands: [{ key: 'band_mist', y: 390, h: 120, tint: 0xb0c8ff, a: 0.4, sf: 0.45, drift: 6, depth: 9 },
            { key: 'band_mist', y: 432, h: 90, tint: 0xa0b8f0, a: 0.32, sf: 0.8, drift: -8, depth: 12.5 }],
    parts: [{ key: 'p_dust', add: true, freq: 220, scale: [0.1, 0.24], a: 0.7, speedY: [-6, -16], sf: 0.8, tint: 0xc0d8ff, y: [150, 720] },
            { key: 'p_dust', front: true, freq: 900, scale: [0.2, 0.32], a: 0.4, speedY: [-6, -16], sf: 1.15, tint: 0xc0d8ff }],
    vignette: { col: 0x060818, a: 0.55 },
  },
  // ---- 4장 ----
  snow: {   // 설산: 차가운 빛 · 눈보라 · 눈안개
    bgGlow: [{ x: 1150, y: 80, size: 800, tint: 0xd0e8ff, a: [0.15, 0.3], ms: 4000 }],
    bands: [{ key: 'band_mist', y: 360, h: 140, tint: 0xf0f8ff, a: 0.45, sf: 0.45, drift: 18, depth: 9 },
            { key: 'band_haze', y: 420, h: 90, tint: 0xe8f4ff, a: 0.35, sf: 0.8, drift: 24, depth: 12.5 }],
    parts: [{ key: 'p_snow', fall: true, freq: 70, scale: [0.12, 0.28], a: 0.9, speedY: [50, 110], speedX: [-60, -20], sf: 0.8, spin: 60 },
            { key: 'p_snow', front: true, fall: true, freq: 420, scale: [0.3, 0.48], a: 0.75, speedY: [90, 160], speedX: [-90, -40], sf: 1.2, spin: 80 }],
    vignette: { col: 0x0a1430, a: 0.3 },
  },
  dwarf: {   // 드워프 요새: 노을 · 빛나는 얼음 문 · 김 · 먼지
    bgGlow: [{ x: 100, y: 220, size: 700, tint: 0xffb080, a: [0.3, 0.5], ms: 3400 },
             { x: 420, y: 600, size: 320, tint: 0x80e8ff, a: [0.3, 0.55], ms: 2200 },
             { x: 600, y: 610, size: 300, tint: 0x80e8ff, a: [0.3, 0.55], ms: 2600 }],
    bands: [{ key: 'band_steam', y: 360, h: 130, tint: 0xf0e8ff, a: 0.3, sf: 0.5, drift: 8, depth: 9 },
            { key: 'band_mist', y: 426, h: 90, tint: 0xe0e8ff, a: 0.3, sf: 0.8, drift: -10, depth: 12.5 }],
    parts: [{ key: 'p_dust', add: true, freq: 300, scale: [0.1, 0.22], a: 0.6, speedY: [-6, -18], sf: 0.8, tint: 0xfff0e0, y: [150, 720] },
            { key: 'p_ember', add: true, freq: 900, scale: [0.1, 0.2], a: 0.8, speedY: [-20, -50], sf: 0.85 },
            { key: 'p_snow', front: true, fall: true, freq: 900, scale: [0.24, 0.4], a: 0.6, speedY: [40, 80], speedX: [-30, 0], sf: 1.15, spin: 60 }],
    vignette: { col: 0x10101e, a: 0.3 },
  },
  // ---- 5장 ----
  tower: {   // 마도탑: 달 · 떠 있는 성의 불빛 · 달빛 가루
    bgGlow: [{ x: 1144, y: 280, size: 380, tint: 0xfff0c0, a: [0.4, 0.6], ms: 3000 },
             { key: 'light_shaft', x: 1144, y: 280, size: 700, tint: 0xd8c8ff, a: [0.1, 0.18], ms: 3800, oy: 0.1 },
             { x: 1044, y: 430, size: 420, tint: 0xffd080, a: [0.25, 0.45], ms: 2400 },
             { x: 544, y: 450, size: 300, tint: 0xffd090, a: [0.2, 0.4], ms: 2800 }],
    bands: [{ key: 'band_haze', y: 380, h: 100, tint: 0xd8c8ff, a: 0.35, sf: 0.45, drift: 6, depth: 9 }],
    parts: [{ key: 'p_moon', add: true, freq: 180, scale: [0.12, 0.3], a: 0.9, speedY: [-8, -26], sf: 0.8, tint: 0xe0e0ff },
            { key: 'p_dust', front: true, freq: 900, scale: [0.2, 0.32], a: 0.4, speedY: [-6, -16], sf: 1.15, tint: 0xd8d0ff }],
    vignette: { col: 0x0c0820, a: 0.45 },
  },
  // ---- 6장 ----
  abyss: {   // 흑월 심연: 검은 달 테두리 빛 · 보랏빛 낮은 안개 · 흑월 가루와 재
    bgGlow: [{ x: 1095, y: 262, size: 980, tint: 0xd8a8ff, a: [0.42, 0.7], ms: 2600 },   // 검은 달 테두리 (배경 그림 좌표)
             { key: 'light_shaft', x: 1060, y: 330, size: 1000, tint: 0xc890ff, a: [0.14, 0.26], ms: 3800, oy: 0.12 },   // 달에서 내려오는 빛줄기
             { x: 400, y: 330, size: 520, tint: 0xc090ff, a: [0.18, 0.32], ms: 3400 }],   // 왼쪽 떠 있는 폐허 섬
    bands: [{ key: 'band_mist', y: 360, h: 130, tint: 0xe6d0ff, a: 0.5, sf: 0.45, drift: 9, depth: 9 },    // 지평선 안개 (먼 배경 앞)
            { key: 'band_mist', y: 424, h: 100, tint: 0xcfb0f4, a: 0.42, sf: 0.8, drift: -14, depth: 12.5 }],   // 땅 끝 안개 (소품 앞, 인물 뒤)
    parts: [{ key: 'p_void', freq: 160, scale: [0.24, 0.55], a: 0.85, speedY: [-14, -40], sf: 0.7, add: true, tint: 0xf0d0ff },
            { key: 'light_glow', add: true, freq: 160, scale: [0.03, 0.08], a: 0.9, speedY: [-18, -50], sf: 0.85, tint: 0xd890ff },   // 떠다니는 작은 빛 알갱이
            { key: 'p_ash', front: true, freq: 420, scale: [0.16, 0.32], a: 0.7, speedY: [-20, -55], sf: 1.15, tint: 0x5a4668 }],
    vignette: { col: 0x14051e, a: 0.6 },
  },
  // ---- 7장 ----
  glass: {   // 유리 협곡: 금 간 큰 달 · 운석 구덩이 빛 · 유리 조각 반짝임
    bgGlow: [{ x: 180, y: 120, size: 700, tint: 0xfff0d0, a: [0.3, 0.5], ms: 3400 },
             { key: 'light_shaft', x: 180, y: 120, size: 900, tint: 0xe8e0ff, a: [0.1, 0.18], ms: 4000, oy: 0.1 },
             { x: 1040, y: 430, size: 520, tint: 0xffc070, a: [0.3, 0.5], ms: 2400 }],
    bands: [{ key: 'band_sand', y: 380, h: 110, tint: 0xc8d8ff, a: 0.3, sf: 0.5, drift: 30, depth: 9 }],
    parts: [{ key: 'p_glass', add: true, freq: 220, scale: [0.14, 0.3], a: 0.9, speedX: [30, 80], speedY: [-12, 8], sf: 0.8, spin: 90 },
            { key: 'p_sand', front: true, freq: 650, scale: [0.3, 0.5], a: 0.5, speedX: [80, 160], speedY: [-6, 6], sf: 1.15, tint: 0xd8e0ff, noRot: true }],
    vignette: { col: 0x080a24, a: 0.45 },
  },
  glass_maze: {   // 유리 미궁: 왼쪽 위 햇빛 · 유리 반짝임
    bgGlow: [{ x: 64, y: 40, size: 620, tint: 0xfff8e0, a: [0.3, 0.5], ms: 3200 },
             { key: 'light_shaft', x: 120, y: 0, size: 1300, tint: 0xffffff, a: [0.14, 0.26], ms: 4200, oy: 0.04 }],
    bands: [{ key: 'band_haze', y: 390, h: 100, tint: 0xe0f8ff, a: 0.35, sf: 0.45, drift: 6, depth: 9 }],
    parts: [{ key: 'p_glass', add: true, freq: 170, scale: [0.12, 0.28], a: 0.9, speedY: [-6, -20], sf: 0.8, spin: 90 },
            { key: 'p_glass', front: true, add: true, freq: 900, scale: [0.26, 0.4], a: 0.6, speedY: [-8, -20], sf: 1.15, spin: 70 }],
    vignette: { col: 0x062030, a: 0.2 },
  },
  // ---- 8장 ----
  sunken: {   // 가라앉은 항구: 물속 빛줄기 · 물가 빛무늬 · 거품
    bgGlow: [{ key: 'light_shaft', x: 700, y: 0, size: 1200, tint: 0xe0fff8, a: [0.12, 0.22], ms: 4200, oy: 0.04 }],
    bands: [{ key: 'light_caustics', fade: true, y: 320, h: 130, scale: 0.4, tint: 0xc8fff8, a: 0.3, sf: 0.35, drift: 5, driftY: 4, depth: 1.5, add: true },
            { key: 'band_water', y: 380, h: 100, tint: 0xb8f0ff, a: 0.25, sf: 0.6, drift: 6, depth: 9 }],
    parts: [{ key: 'p_bubble', freq: 300, scale: [0.14, 0.3], a: 0.8, speedY: [-20, -45], sf: 0.8 },
            { key: 'light_glow', add: true, freq: 300, scale: [0.03, 0.06], a: 0.8, speedY: [-10, -30], sf: 0.85, tint: 0xc8fff8 }],
    vignette: { col: 0x042030, a: 0.25 },
  },
  sunken_temple: {   // 잠긴 신전: 폭포 물빛 · 바닥 물결 빛 · 거품 · 물방울
    bgGlow: [{ x: 994, y: 380, size: 300, tint: 0xc0fff8, a: [0.25, 0.45], ms: 2400 },
             { x: 1234, y: 380, size: 300, tint: 0xc0fff8, a: [0.25, 0.45], ms: 2800 },
             { x: 1124, y: 140, size: 420, tint: 0xfff0c0, a: [0.15, 0.3], ms: 3200 }],
    bands: [{ key: 'light_caustics', fade: true, y: 320, h: 130, scale: 0.4, tint: 0xc8fff8, a: 0.35, sf: 0.35, drift: 5, driftY: 4, depth: 1.5, add: true },
            { key: 'light_caustics', y: 452, h: 268, scale: 0.6, tint: 0xb8fff0, a: 0.16, floor: true, drift: 4, driftY: 6, depth: 10.5, add: true },
            { key: 'band_water', y: 390, h: 100, tint: 0xb8f0ff, a: 0.25, sf: 0.6, drift: 6, depth: 9 }],
    parts: [{ key: 'p_bubble', freq: 280, scale: [0.14, 0.3], a: 0.8, speedY: [-20, -45], sf: 0.8 },
            { key: 'p_drip', fall: true, freq: 900, scale: [0.15, 0.26], a: 0.7, speedY: [160, 260], speedX: [-4, 4], sf: 0.9, noRot: true }],
    vignette: { col: 0x02202a, a: 0.3 },
  },
  // ---- 9장 ----
  forge: {   // 대장간: 화산 불빛 · 용광로 · 불티 · 연기
    bgGlow: [{ x: 1180, y: 30, size: 700, tint: 0xff8030, a: [0.4, 0.65], ms: 1400 },
             { x: 1260, y: 520, size: 420, tint: 0xffa040, a: [0.4, 0.7], ms: 900 },
             { x: 640, y: 500, size: 360, tint: 0xff7020, a: [0.35, 0.6], ms: 1200 },
             { x: 480, y: 340, size: 300, tint: 0xffc060, a: [0.25, 0.45], ms: 2000 }],
    bands: [{ key: 'band_smoke', y: 200, h: 220, tint: 0x302420, a: 0.3, sf: 0.35, drift: 10, depth: 9 },
            { key: 'band_steam', y: 400, h: 100, tint: 0xffe0c0, a: 0.25, sf: 0.7, drift: -6, depth: 9.5 }],
    parts: [{ key: 'p_ember', add: true, freq: 110, scale: [0.12, 0.3], a: 1, speedY: [-30, -80], sf: 0.8 },
            { key: 'p_dust', front: true, freq: 800, scale: [0.2, 0.32], a: 0.45, speedY: [-8, -20], sf: 1.15, tint: 0xffd8b0 }],
    vignette: { col: 0x200800, a: 0.45 },
  },
  lava: {   // 용암: 등불 · 용암 폭포 · 불티 · 재
    bgGlow: [{ x: 174, y: 200, size: 260, tint: 0xffc060, a: [0.4, 0.7], ms: 1100 },
             { x: 758, y: 200, size: 260, tint: 0xffc060, a: [0.4, 0.7], ms: 1300 },
             { x: 1464, y: 200, size: 260, tint: 0xffc060, a: [0.4, 0.7], ms: 1000 },
             { x: 144, y: 360, size: 380, tint: 0xff6020, a: [0.35, 0.6], ms: 1500 },
             { x: 654, y: 360, size: 420, tint: 0xff6020, a: [0.35, 0.6], ms: 1700 },
             { x: 1204, y: 380, size: 380, tint: 0xff6020, a: [0.35, 0.6], ms: 1400 }],
    bands: [{ key: 'band_smoke', y: 220, h: 200, tint: 0x2a1a18, a: 0.3, sf: 0.35, drift: 10, depth: 9 },
            { key: 'band_haze', y: 400, h: 100, tint: 0xff9050, a: 0.25, sf: 0.6, drift: 8, depth: 9.5, add: true }],
    parts: [{ key: 'p_ember', add: true, freq: 90, scale: [0.12, 0.3], a: 1, speedY: [-30, -90], sf: 0.8 },
            { key: 'p_ash', front: true, freq: 480, scale: [0.16, 0.3], a: 0.65, speedY: [-20, -55], sf: 1.15, tint: 0x4a3a38 }],
    vignette: { col: 0x200400, a: 0.5 },
  },
  // ---- 10장 ----
  spore: {   // 포자 숲: 빛나는 버섯 갓 · 포자
    bgGlow: [{ x: 150, y: 190, size: 420, tint: 0xe090ff, a: [0.25, 0.45], ms: 2600 },
             { x: 1100, y: 260, size: 520, tint: 0xe090ff, a: [0.25, 0.45], ms: 3000 },
             { x: 480, y: 310, size: 300, tint: 0xd8a0ff, a: [0.2, 0.4], ms: 2200 },
             { x: 920, y: 430, size: 300, tint: 0xd8a0ff, a: [0.2, 0.4], ms: 2400 },
             { x: 1250, y: 490, size: 300, tint: 0xfff0ff, a: [0.2, 0.4], ms: 2800 }],
    bands: [{ key: 'band_mist', y: 380, h: 120, tint: 0xf0d8ff, a: 0.4, sf: 0.45, drift: 8, depth: 9 },
            { key: 'band_mist', y: 430, h: 90, tint: 0xe0c8ff, a: 0.34, sf: 0.8, drift: -10, depth: 12.5 }],
    parts: [{ key: 'p_spore', freq: 160, scale: [0.18, 0.38], a: 0.85, speedY: [-8, -24], sf: 0.8 },
            { key: 'p_spore', front: true, freq: 850, scale: [0.32, 0.46], a: 0.45, speedY: [-10, -28], sf: 1.15 }],
    vignette: { col: 0x200a30, a: 0.3 },
  },
  spore_bog: {   // 포자 늪: 달 · 빛나는 물길 · 포자 · 반딧불
    bgGlow: [{ x: 1144, y: 60, size: 420, tint: 0xffe8ff, a: [0.35, 0.55], ms: 3200 },
             { x: 964, y: 480, size: 500, tint: 0xe0a0ff, a: [0.2, 0.35], ms: 2800 },
             { key: 'light_shaft', x: 60, y: 0, size: 1000, tint: 0xfff0c0, a: [0.1, 0.2], ms: 4000, oy: 0.04 }],
    bands: [{ key: 'band_mist', y: 375, h: 130, tint: 0xf0d8ff, a: 0.45, sf: 0.45, drift: 8, depth: 9 },
            { key: 'band_mist', y: 428, h: 95, tint: 0xd8c0f8, a: 0.38, sf: 0.8, drift: -12, depth: 12.5 }],
    parts: [{ key: 'p_spore', freq: 220, scale: [0.18, 0.36], a: 0.8, speedY: [-8, -24], sf: 0.8 },
            { key: 'p_firefly', add: true, freq: 300, scale: [0.12, 0.24], a: 0.85, speedY: [-8, -22], sf: 0.75, tint: 0xf8d0ff },
            { key: 'p_spore', front: true, freq: 1000, scale: [0.32, 0.46], a: 0.42, speedY: [-10, -28], sf: 1.15 }],
    vignette: { col: 0x180828, a: 0.35 },
  },
  // ---- 11장 ----
  cloud: {   // 구름 성채: 햇빛 줄기 · 햇빛 가루 · 발밑 구름
    bgGlow: [{ x: 80, y: 40, size: 720, tint: 0xfff8e0, a: [0.35, 0.55], ms: 3400 },
             { key: 'light_shaft', x: 140, y: 0, size: 1300, tint: 0xffffff, a: [0.15, 0.27], ms: 4200, oy: 0.04 },
             { x: 1160, y: 170, size: 400, tint: 0xfff0c0, a: [0.15, 0.3], ms: 3000 }],
    bands: [{ key: 'band_cloud', y: 395, h: 110, tint: 0xffffff, a: 0.5, sf: 0.5, drift: 10, depth: 9 },
            { key: 'band_cloud', y: 440, h: 80, tint: 0xf4f8ff, a: 0.4, sf: 0.9, drift: -8, depth: 12.5 }],
    parts: [{ key: 'p_moon', add: true, freq: 200, scale: [0.12, 0.28], a: 0.85, speedY: [-8, -24], sf: 0.8, tint: 0xfff4d0 }],
  },
  cloud_garden: {   // 하늘 정원: 햇빛 · 꽃잎 · 나뭇잎 · 발밑 구름
    bgGlow: [{ x: 124, y: 40, size: 520, tint: 0xfff8e0, a: [0.3, 0.5], ms: 3200 },
             { key: 'light_shaft', x: 160, y: 0, size: 1200, tint: 0xfff8e0, a: [0.15, 0.26], ms: 4200, oy: 0.04 }],
    bands: [{ key: 'band_cloud', y: 400, h: 100, tint: 0xffffff, a: 0.45, sf: 0.5, drift: 10, depth: 9 }],
    parts: [{ key: 'p_petal', fall: true, freq: 380, scale: [0.2, 0.34], a: 0.95, speedY: [30, 60], speedX: [20, 60], sf: 0.85, spin: 100 },
            { key: 'p_leaf', front: true, fall: true, freq: 1600, scale: [0.36, 0.52], a: 0.8, speedY: [40, 70], speedX: [10, 50], sf: 1.2, spin: 120 }],
  },
  // ---- 12장 ----
  moonside: {   // 달의 해안: 푸른 별 · 탑 꼭대기 별빛 · 바다 빛무늬 · 달빛 가루
    bgGlow: [{ x: 1160, y: 140, size: 360, tint: 0xb0d8ff, a: [0.3, 0.5], ms: 3200 },
             { x: 1440, y: 200, size: 300, tint: 0xffffff, a: [0.4, 0.7], ms: 1600 },
             { x: 1360, y: 360, size: 420, tint: 0xffd890, a: [0.25, 0.45], ms: 2600 },
             { x: 200, y: 200, size: 380, tint: 0xffe0a0, a: [0.25, 0.45], ms: 2800 }],
    bands: [{ key: 'light_caustics', fade: true, y: 288, h: 92, scale: 0.35, tint: 0xc0d8ff, a: 0.26, sf: 0.35, drift: 5, driftY: 3, depth: 1.5, add: true },
            { key: 'band_haze', y: 370, h: 90, tint: 0xc8d8ff, a: 0.35, sf: 0.5, drift: 6, depth: 9 }],
    parts: [{ key: 'p_moon', add: true, freq: 140, scale: [0.12, 0.3], a: 0.9, speedY: [-8, -26], sf: 0.8, tint: 0xd8e8ff },
            { key: 'p_moon', front: true, add: true, freq: 900, scale: [0.26, 0.4], a: 0.5, speedY: [-8, -20], sf: 1.15, tint: 0xd8e8ff }],
    vignette: { col: 0x040a24, a: 0.4 },
  },
  moon_grave: {   // 첫 달의 무덤: 낮달 · 초승달 장식 · 관 · 달빛 가루와 먼지
    bgGlow: [{ x: 304, y: 120, size: 500, tint: 0xf0f0ff, a: [0.3, 0.5], ms: 3400 },
             { key: 'light_shaft', x: 60, y: 0, size: 1100, tint: 0xffffff, a: [0.12, 0.22], ms: 4200, oy: 0.04 },
             { x: 1124, y: 140, size: 360, tint: 0xffe8a0, a: [0.3, 0.55], ms: 2400 },
             { x: 1134, y: 300, size: 420, tint: 0xd8e0ff, a: [0.2, 0.35], ms: 3000 }],
    bands: [{ key: 'band_mist', y: 390, h: 120, tint: 0xe0e8ff, a: 0.4, sf: 0.45, drift: 6, depth: 9 },
            { key: 'band_mist', y: 432, h: 90, tint: 0xd0dcff, a: 0.32, sf: 0.8, drift: -8, depth: 12.5 }],
    parts: [{ key: 'p_moon', add: true, freq: 180, scale: [0.12, 0.28], a: 0.85, speedY: [-8, -24], sf: 0.8, tint: 0xe8f0ff },
            { key: 'p_dust', front: true, freq: 900, scale: [0.2, 0.32], a: 0.4, speedY: [-6, -16], sf: 1.15, tint: 0xd8e0ff }],
    vignette: { col: 0x0a1030, a: 0.3 },
  },
};

const Atmos = {
  on(theme) { return !!ATMOS[theme] && !(typeof Q !== 'undefined' && Q.has('noatmos')); },
  // 스테이지에 필요한 그림 (Assets.forStage에서)
  keys(theme) {
    if (!this.on(theme)) return [];
    const C = ATMOS[theme], k = new Set(['atmos/light_glow']);
    for (const g of C.bgGlow || []) if (g.key) k.add('atmos/' + g.key);
    for (const b of C.bands || []) k.add('atmos/' + b.key);
    for (const p of C.parts || []) k.add('atmos/' + p.key);
    return [...k];
  },
  start(sc) {
    const theme = sc.def && sc.def.theme;
    if (!this.on(theme)) return;
    const C = ATMOS[theme], cam = sc.cameras.main, made = [], has = k => sc.textures.exists(k);
    const keep = o => { made.push(o); return o; };
    const R = (r, d) => r ? { min: r[0], max: r[1] } : d;
    // 1) 배경 그림 속 광원 빛 번짐 (먼 배경과 같은 시차 0.35, 그림 한 장마다 — 홀수 장은 좌우가 뒤집혀 있다)
    const fs = 0.74, fw = 1536 * fs;
    for (let i = 0; i * fw * 0.35 < STAGE_W * 0.35 + W; i++) {
      for (const g of C.bgGlow || []) {
        const key = 'atmos/' + (g.key || 'light_glow'); if (!has(key)) continue;
        const gx = i * fw + (i % 2 ? 1536 - g.x : g.x) * fs, gy = -40 + g.y * fs;
        const im = keep(sc.add.image(gx, gy, key).setOrigin(0.5, g.oy ?? 0.5).setScrollFactor(0.35, 1).setDepth(1).setBlendMode(Phaser.BlendModes.ADD).setTint(g.tint));
        im.setScale(g.size / im.width).setAlpha(g.a[0]);
        sc.tweens.add({ targets: im, alpha: g.a[1], duration: g.ms, yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: Math.random() * g.ms });
      }
    }
    // 2) 띠: 화면 폭 하나를 카메라에 붙이고 무늬만 흘린다 (바닥과 같은 방식)
    const bands = [];
    for (const b of C.bands || []) {
      const key = 'atmos/' + b.key; if (!has(key)) continue;
      const src = sc.textures.get(key).getSourceImage(), s = b.scale || b.h / src.height;
      // fade: 위아래 끝을 투명하게 (물 위 빛무늬가 네모 띠로 보이지 않게). 세로로는 흐르지 않는다
      let tk = key;
      if (b.fade) {
        const hh = Math.round(b.h / s); tk = `${key}_fade${hh}`;
        if (!has(tk)) {
          const c = sc.textures.createCanvas(tk, src.width, hh), x = c.getContext();
          for (let y = 0; y < hh; y += src.height) x.drawImage(src, 0, y);
          x.globalCompositeOperation = 'destination-in';
          const gr = x.createLinearGradient(0, 0, 0, hh);
          gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.35, 'rgba(0,0,0,1)'); gr.addColorStop(0.65, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
          x.fillStyle = gr; x.fillRect(0, 0, src.width, hh); c.refresh();
        }
      }
      const t = keep(sc.add.tileSprite(0, b.y, W + 8, b.h, tk).setOrigin(0).setScrollFactor(0).setDepth(b.depth).setTint(b.tint).setAlpha(b.a));
      if (b.add) t.setBlendMode(Phaser.BlendModes.ADD);
      t.tileScaleX = t.tileScaleY = s;
      bands.push({ t, b, s, sf: b.floor ? 1 : b.sf });
    }
    // 3) 공기 입자: 뒤(인물 뒤, 진하게) · 앞(인물 앞, 옅고 드물게)
    //   나오는 자리 = 지금 카메라가 보는 곳 (시차 sf 기준). 나온 뒤에는 그 자리에 남아 카메라가 움직이면 시차만큼 흘러간다
    const emit = p => {
      const key = 'atmos/' + p.key; if (!has(key)) return null;
      const tex = sc.textures.get(key), strip = p.key.startsWith('p_');
      if (strip && !tex.has('a0')) for (let i = 0; i < 4; i++) tex.add('a' + i, 0, i * 96, 0, 96, 96);
      const side = p.speedX && Math.abs(p.speedX[0] + p.speedX[1]) > 100;   // 옆으로 날리는 것(모래)은 바람 오는 쪽에서 넉넉히
      const e = sc.add.particles(0, 0, key, {
        ...(strip ? { frame: ['a0', 'a1', 'a2', 'a3'] } : {}),
        x: { onEmit: () => cam.scrollX * p.sf + Phaser.Math.Between(side ? -500 : -120, W + 120) },
        y: R(p.y, p.fall ? { min: -60, max: 260 } : { min: 300, max: H + 20 }),
        speedY: R(p.speedY, p.fall ? { min: 30, max: 60 } : { min: -14, max: -40 }), speedX: R(p.speedX, { min: -14, max: 14 }),
        rotate: p.spin ? { onEmit: () => Math.random() * 360, onUpdate: (q, k, t, v) => v + p.spin / 60 } : p.noRot ? 0 : { min: -40, max: 40 },
        scale: { min: p.scale[0], max: p.scale[1] }, alpha: { onEmit: () => 0, onUpdate: (q, k, t) => Math.sin(t * Math.PI) * p.a },
        lifespan: { min: 4500, max: 8500 }, frequency: p.freq, advance: 6000,
        blendMode: p.add ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL, tint: p.tint || 0xffffff,
      }).setScrollFactor(p.sf, 1).setDepth(p.front ? 4300 : p.add ? 16 : 15);
      return keep(e);
    };
    for (const p of C.parts || []) emit(p);
    // 4) 화면 가장자리 어둡게 (글자·버튼보다 아래)
    if (C.vignette) {
      const k = 'atmos_vig';
      if (!has(k)) {
        const c = sc.textures.createCanvas(k, 320, 180), x = c.getContext(), gr = x.createRadialGradient(160, 96, 40, 160, 96, 200);
        gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.25)'); gr.addColorStop(1, 'rgba(0,0,0,1)');
        x.fillStyle = gr; x.fillRect(0, 0, 320, 180); c.refresh();
      }
      keep(sc.add.image(W / 2, H / 2, k).setDisplaySize(W, H).setScrollFactor(0).setDepth(4400).setTint(C.vignette.col).setAlpha(C.vignette.a));
    }
    // 매 프레임: 띠 흘리기 (카메라 시차 + 천천히 떠가기)
    const tick = () => {
      const sx = cam.scrollX, now = sc.time.now / 1000;
      for (const { t, b, s, sf } of bands) {
        t.tilePositionX = (sx * sf + now * b.drift) / s;
        if (b.driftY && !b.fade) t.tilePositionY = now * b.driftY / s;
      }
    };
    tick(); sc.events.on('prerender', tick);
    sc.events.once('shutdown', () => sc.events.off('prerender', tick));
    sc.atmos = { made, theme };
  },
};
