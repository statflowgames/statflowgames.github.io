// 의뢰인 동물 10명. kind: ask(부탁) · thanks(고마움) · head(목록에 쓰는 얼굴)
import { picUrl } from './art.js?v=1223225309';
export const portrait = (i, kind = 'head') => `<img src="${picUrl(`client/c${i + 1}_${kind}.webp`)}" alt="" draggable="false" />`;
