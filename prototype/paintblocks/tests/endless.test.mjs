// Run with node --test tests/endless.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { newRun, preview, place, playable, rainbowCount, clearColor } from '../js/endless.js';

const domino = { color: 1, cells: [[0,0], [0,1]] };

test('미리보기는 원래 판을 보존하고 첫 두 블록으로 주황을 터뜨린다', () => {
  const run = newRun();
  const first = preview(run.board, run.hand[0], 3, 3);
  assert.equal(run.board.some(Boolean), false);
  place(run, 0, first);
  assert.equal(run.score, 8);
  const second = preview(run.board, run.hand[1], 3, 3);
  assert.equal(second.waves[0].hits.length, 9);
  place(run, 1, second);
  assert.equal(run.score, 168);
  assert.equal(run.board.some(Boolean), false);
  place(run, 2, preview(run.board, run.hand[2], 0, 0));
  assert.equal(run.hand.length, 3);
  assert.deepEqual(run.hand.map(p => p.color).sort(), [1, 2, 4]);
});

test('같은 물감 중복과 판 밖은 금지하고 회전해서 놓을 수 있으면 계속한다', () => {
  const board = Array(64).fill(5);
  board[0] = board[1] = 0;
  assert.equal(preview(board, domino, 0, 0), null);
  assert.equal(preview(board, domino, 0, -1), null);
  assert.ok(playable(board, domino));
  board[1] = 1;
  assert.equal(playable(board, domino), false);
});

test('주황에서 초록 가로줄, 보라 세로줄로 이어지는 3연쇄는 중복 없이 계산한다', () => {
  const { board } = newRun();
  board.splice(0, 8, 3, 3, 3, 2, 6, 6, 4, 5);
  board[15] = 5;
  board[23] = 1;
  const { waves, after } = preview(board, domino, 3, 0);
  assert.equal(waves.length, 3);
  assert.equal(waves[1].hits.length, 8);
  assert.ok(waves[2].hits.includes(63));
  const cells = waves.flatMap(w => w.cells);
  assert.equal(cells.length, new Set(cells).size);
  assert.equal(after.some(Boolean), false);
  waves.forEach((wave, i) => assert.equal(wave.points, (100 + 5 * wave.cells.length) * (i + 1)));
});

test('행 끝과 다음 줄은 붙지 않으며 연결한 무지개와 고른 색만 지워진다', () => {
  const run = newRun();
  const b = run.board;
  b[6] = b[7] = b[8] = 7;
  b[0] = b[16] = 4;
  b[1] = 5;
  assert.equal(rainbowCount(b), 2);
  assert.equal(clearColor(run, 4), null);
  b[15] = 7;
  assert.equal(rainbowCount(b), 3);
  assert.equal(clearColor(run, 7), null);
  assert.deepEqual(clearColor(run, 4).cells, [0,6,7,15,16]);
  assert.equal(b[8], 7);
  assert.equal(b[1], 5);
});

test('대각선으로만 닿은 혼합색은 터지지 않는다', () => {
  const { board } = newRun();
  board[0] = board[1] = board[10] = 3;
  board[11] = 2;
  const result = preview(board, domino, 3, 1);
  assert.equal(result.waves.length, 0);
});
