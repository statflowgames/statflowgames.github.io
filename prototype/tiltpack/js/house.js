// 우리 집 꾸미기: 방 4칸 × 가구 6개
// 자리: x = 방 너비 100 기준 가운데, y = 벽과 바닥이 만나는 선 기준(음수 = 벽, 양수 = 바닥 앞쪽)으로 가구의 아래 끝, w = 너비
import { RATIO } from './house-map.js?v=1223225309';
import { picUrl } from './art.js?v=1223225309';
const it = (pic, cost, x, y, w) => ({ pic, cost, x, y, w, ratio: RATIO[pic], rug: /rug/.test(pic) });
export const ROOMS = [
  { tint: '#ffffff', items: [
    it('r1_1_rug', 3, 50, 25, 66),
    it('r1_2_sofa', 5, 62, 7, 46),
    it('r1_3_lamp', 6, 89, 5, 17),
    it('r1_4_picture', 7, 50, -37, 30),
    it('r1_5_plant', 8, 22, 6, 17),
    it('r1_6_table', 10, 24, 27, 24),
  ] },
  { tint: '#ffe3ea', items: [
    it('r2_1_bed', 8, 66, 10, 54),
    it('r2_2_wardrobe', 9, 18, 4, 28),
    it('r2_3_stars', 10, 52, -42, 74),
    it('r2_4_rug', 12, 40, 27, 36),
    it('r2_5_bear', 13, 89, 24, 19),
    it('r2_6_nightstand', 14, 14, 22, 19),
  ] },
  { tint: '#e2f4e4', items: [
    it('r3_1_fridge', 11, 17, 5, 25),
    it('r3_2_stove', 12, 80, 5, 34),
    it('r3_3_shelf', 13, 51, -36, 36),
    it('r3_4_table', 14, 47, 24, 40),
    it('r3_5_stool', 16, 82, 27, 19),
    it('r3_6_seedjar', 18, 15, 27, 16),
  ] },
  { tint: '#e3eefc', items: [
    it('r4_1_wheel', 14, 78, 8, 38),
    it('r4_2_slide', 15, 21, 8, 36),
    it('r4_3_balloons', 16, 50, -36, 30),
    it('r4_4_tunnel', 18, 50, 27, 34),
    it('r4_5_ballpit', 20, 84, 28, 26),
    it('r4_6_sunflower', 22, 17, 28, 25),
  ] },
];
export const TOTAL_COST = ROOMS.reduce((a, R) => a + R.items.reduce((b, i) => b + i.cost, 0), 0);
export const furniture = (R, i) => `<img src="${picUrl(`house/${ROOMS[R].items[i].pic}.webp`)}" alt="" draggable="false" />`;
