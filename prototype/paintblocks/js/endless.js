import { R, Y, B, SHAPES, rotN, rot, dims } from './gen.js?v=1117202354';

export const N = 8;
export const RAINBOW = R | Y | B;
const isMix = c => c === (R | Y) || c === (Y | B) || c === (B | R);
const xy = i => [i % N, Math.floor(i / N)];
const inside = (x, y) => x >= 0 && x < N && y >= 0 && y < N;
const pick = a => a[Math.floor(Math.random() * a.length)];
const large = [
  [[0,0], [1,0], [2,0], [0,1], [1,1], [2,1]],
  [[0,0], [1,0], [2,0], [3,0], [1,1], [3,1]],
  [[0,0], [2,0], [0,1], [1,1], [2,1], [1,2]],
  [[0,0], [0,1], [1,1], [2,1], [1,2], [2,2]],
  [[0,0], [1,0], [2,0], [3,0], [4,0], [2,1]],
  [[0,0], [0,1], [1,1], [1,2], [2,2], [2,3]],
];

function deal(turn) {
  const colors = [R, Y, B];
  // 첫 두 블록은 겹쳐 놓는 것만으로 한 번 터뜨릴 수 있다.
  if (!turn) return [R, Y, B].map((color, i) => ({ color, cells: i < 2 ? SHAPES[4][1] : SHAPES[3][1] }));
  return Array.from({ length: 3 }, () => {
    const size = pick(turn < 18 ? [2, 3, 3, 4, 4, 4] : turn < 36 ? [3, 4, 4, 5, 5] :
      turn < 60 ? [4, 5, 5, 6, 6] : [5, 6, 6, 6]);
    const color = colors.splice(Math.floor(Math.random() * colors.length), 1)[0];
    return { color, cells: rotN(pick(size === 6 ? large : SHAPES[size]), Math.floor(Math.random() * 4)) };
  });
}

export function newRun() {
  return { board: Array(N * N).fill(0), hand: deal(0), score: 0, turns: 0, combo: 0 };
}

export function fits(board, piece, x, y) {
  return piece.cells.every(([dx, dy]) => inside(x + dx, y + dy) &&
    !(board[(y + dy) * N + x + dx] & piece.color));
}

export function playable(board, piece) {
  if (!piece) return false;
  for (let d = 0; d < 4; d++) {
    const [w, h] = dims(piece.cells);
    for (let y = 0; y <= N - h; y++) for (let x = 0; x <= N - w; x++) {
      if (fits(board, piece, x, y)) return true;
    }
    piece = { ...piece, cells: rot(piece.cells) };
  }
  return false;
}

export function rainbowCount(board) {
  return Math.max(0, ...groups(board, true).map(g => g.cells.length));
}

// 같은 혼합색을 상하좌우로 묶는다. 폭발 범위에 걸친 다른 묶음은 다음 파동에서 터진다.
function groups(board, rainbow = false) {
  const seen = new Set(), all = [];
  board.forEach((color, start) => {
    if ((rainbow ? color !== RAINBOW : !isMix(color)) || seen.has(start)) return;
    const cells = [start];
    seen.add(start);
    for (const i of cells) {
      const [x, y] = xy(i);
      for (const [a, b] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        const k = b * N + a;
        if (inside(a, b) && board[k] === color && !seen.has(k)) {
          cells.push(k);
          seen.add(k);
        }
      }
    }
    if (rainbow || cells.length >= 2) all.push({ color, cells });
  });
  return all;
}

function blast({ color, cells }, center, hits) {
  const [cx, cy] = xy(center);
  for (const i of cells) hits.add(i);
  for (let i = 0; i < N * N; i++) {
    const [x, y] = xy(i);
    if (color === (R | Y) ? Math.abs(x - cx) <= 1 && Math.abs(y - cy) <= 1 :
        color === (Y | B) ? y === cy : x === cx) hits.add(i);
  }
}

// 미리보기와 실제 배치에 같은 계산을 사용한다. 무지개는 일반 폭발로 사라지지 않는다.
export function preview(board, piece, x, y) {
  if (!fits(board, piece, x, y)) return null;
  const painted = board.slice();
  const placed = piece.cells.map(([dx, dy]) => (y + dy) * N + x + dx);
  let base = 0;
  for (const i of placed) {
    base += board[i] ? 10 : 2;
    painted[i] |= piece.color;
  }
  const remaining = new Set(groups(painted));
  const cleared = new Set(), waves = [];
  let trigger = new Set(placed);
  while (remaining.size) {
    const hits = new Set(), centers = [];
    let bonus = 0;
    for (const group of remaining) {
      const center = group.cells.find(i => trigger.has(i));
      if (center == null || (!waves.length && group.cells.length < 4)) continue;
      remaining.delete(group);
      blast(group, center, hits);
      centers.push(center);
      bonus += 100 * 2 ** Math.min(4, Math.max(0, group.cells.length - 4));
    }
    if (!centers.length) break;
    // 다음 연쇄에 쓰일 묶음은 자기 차례에 함께 지운다.
    const later = new Set([...remaining].flatMap(g => g.cells));
    const cells = [...hits].filter(i => painted[i] && painted[i] !== RAINBOW && !later.has(i) && !cleared.has(i));
    cells.forEach(i => cleared.add(i));
    waves.push({ cells, centers, hits: [...hits], points: (bonus + 5 * cells.length) * (waves.length + 1) });
    trigger = hits;
  }
  const after = painted.map((c, i) => cleared.has(i) ? 0 : c);
  const points = waves.reduce((sum, wave) => sum + wave.points, base);
  return { painted, placed, after, waves, points };
}

export function place(run, slot, result) {
  run.board = result.after;
  run.score += result.points;
  run.combo = Math.max(run.combo, result.waves.length);
  run.turns++;
  run.hand[slot] = null;
  if (!run.hand.some(Boolean)) run.hand = deal(run.turns);
}

export function clearColor(run, color) {
  if (!color || !run.board.includes(color)) return null;
  const charged = new Set(groups(run.board, true).filter(g => g.cells.length >= 3).flatMap(g => g.cells));
  if (!charged.size) return null;
  if (color === RAINBOW && run.board.some(c => c && c !== RAINBOW)) return null;
  const cells = [];
  run.board.forEach((c, i) => {
    if (c === color || charged.has(i)) {
      cells.push(i);
      run.board[i] = 0;
    }
  });
  const points = 100 + cells.length * 20;
  run.score += points;
  return { cells, points, hits: cells, centers: [] };
}
