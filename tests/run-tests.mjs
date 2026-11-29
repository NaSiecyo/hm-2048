/**
 * 2048 游戏核心测试。
 * 直接读取 ArkTS 源文件，复制为 .ts 后交给 Node 24 的类型擦除运行，
 * 因此测的就是 App 里会编译的同一份规则代码，而不是另写一套 JS。
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = dirname(here);
const source = join(root, 'entry', 'src', 'main', 'ets', 'game', 'Game2048.ets');
const tempDir = join(here, '.tmp');
const tempFile = join(tempDir, 'Game2048.ts');

mkdirSync(tempDir, { recursive: true });
writeFileSync(tempFile, readFileSync(source, 'utf8'));

const { Game2048, Direction, MoveResult } = await import(pathToFileURL(tempFile).href);

let passed = 0;
const failures = [];

function check(name, condition, detail = '') {
  if (condition) {
    passed++;
  } else {
    failures.push(`${name}${detail ? ` :: ${detail}` : ''}`);
  }
}

function equal(name, actual, expected) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  check(name, a === e, `expected ${e}, got ${a}`);
}

function gameWith(rows, score = 0) {
  const game = new Game2048(() => 0.5);
  const ok = game.load(rows, score);
  if (!ok) {
    throw new Error(`invalid fixture: ${JSON.stringify(rows)}`);
  }
  return game;
}

function emptyRows() {
  return [
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0]
  ];
}

function tileSum(board) {
  return board.flat().reduce((sum, value) => sum + value, 0);
}

function countTiles(board) {
  return board.flat().filter((value) => value !== 0).length;
}

// 初始局面
{
  const game = new Game2048(() => 0.5);
  equal('new game has exactly two tiles', countTiles(game.board), 2);
  equal('new game score is zero', game.score, 0);
  check('new game tiles are 2 or 4', game.board.flat().every((v) => v === 0 || v === 2 || v === 4));
  check('new game cannot undo', game.canUndo() === false);
}

// 左移：连锁合并规则
{
  const game = gameWith([
    [2, 2, 2, 2],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0]
  ]);
  const result = game.slide(Direction.LEFT);
  equal('2222 -> 44', game.board[0], [4, 4, 0, 0]);
  equal('2222 gained 8', result.gained, 8);
  equal('2222 score 8', game.score, 8);
  check('2222 moved', result.moved === true);
  equal('2222 merges once per pair', result.mergedCount, 2);
}

{
  const game = gameWith([
    [2, 2, 4, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0]
  ]);
  game.slide(Direction.LEFT);
  equal('2240 does not chain to 8', game.board[0], [4, 4, 0, 0]);
  equal('2240 score only 4', game.score, 4);
}

{
  const game = gameWith([
    [4, 4, 8, 8],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0]
  ]);
  game.slide(Direction.LEFT);
  equal('4488 -> 8 16', game.board[0], [8, 16, 0, 0]);
  equal('4488 score 24', game.score, 24);
}

{
  const game = gameWith([
    [2, 2, 2, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0]
  ]);
  game.slide(Direction.LEFT);
  equal('2220 -> 4 2', game.board[0], [4, 2, 0, 0]);
  equal('2220 score 4', game.score, 4);
}

// 四个方向
{
  const game = gameWith([
    [2, 0, 0, 0],
    [2, 0, 0, 0],
    [2, 0, 0, 0],
    [2, 0, 0, 0]
  ]);
  game.slide(Direction.UP);
  equal('up column merges', [game.board[0][0], game.board[1][0], game.board[2][0], game.board[3][0]], [4, 4, 0, 0]);
  equal('up score 8', game.score, 8);
}

{
  const game = gameWith([
    [0, 0, 0, 2],
    [0, 0, 0, 2],
    [0, 0, 0, 2],
    [0, 0, 0, 2]
  ]);
  game.slide(Direction.DOWN);
  equal('down column merges', [game.board[0][3], game.board[1][3], game.board[2][3], game.board[3][3]], [0, 0, 4, 4]);
  equal('down score 8', game.score, 8);
}

{
  const game = gameWith([
    [0, 0, 2, 2],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0]
  ]);
  game.slide(Direction.RIGHT);
  equal('right packs to the right', game.board[0], [0, 0, 0, 4]);
  equal('right score 4', game.score, 4);
}

// 跨行独立处理
{
  const game = gameWith([
    [2, 2, 0, 0],
    [4, 0, 4, 4],
    [0, 0, 0, 0],
    [8, 8, 8, 8]
  ]);
  game.slide(Direction.LEFT);
  equal('rows merge independently row0', game.board[0], [4, 0, 0, 0]);
  equal('rows merge independently row1', game.board[1], [8, 4, 0, 0]);
  equal('rows merge independently row3', game.board[3], [16, 16, 0, 0]);
  equal('multi-row score', game.score, 4 + 8 + 32);
}

// 合并保持数字总和
{
  const game = gameWith([
    [2, 2, 4, 4],
    [8, 0, 8, 0],
    [0, 0, 0, 0],
    [16, 16, 2, 2]
  ]);
  const before = tileSum(game.board);
  const result = game.slide(Direction.LEFT);
  equal('merging preserves tile sum', tileSum(game.board), before);
  check('gained is positive when merging', result.gained > 0);
}

// 无效移动：不生成、不计分、不进入撤销栈
{
  const rows = [
    [2, 4, 8, 16],
    [2, 4, 8, 16],
    [2, 4, 8, 16],
    [2, 4, 8, 16]
  ];
  const game = gameWith(rows);
  const before = game.serialize();
  const result = game.move(Direction.LEFT);
  equal('blocked move reports not moved', result.moved, false);
  equal('blocked move keeps board', game.serialize(), before);
  equal('blocked move preserves tile count', countTiles(game.board), 16);
  check('blocked move cannot undo', game.canUndo() === false);
}

// 有效移动生成一个新方块并记撤销点
{
  const game = gameWith([
    [0, 0, 0, 2],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0]
  ]);
  const result = game.move(Direction.LEFT);
  check('valid move reports moved', result.moved === true);
  equal('valid move leaves moved tile', game.board[0][0], 2);
  equal('valid move spawns one tile', countTiles(game.board), 2);
  check('spawned tile is 2 or 4', game.board.flat().every((v) => v === 0 || v === 2 || v === 4));
  check('valid move can undo', game.canUndo() === true);
}

// 撤销完整恢复局面与分数
{
  const game = gameWith([
    [2, 2, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0]
  ], 42);
  const beforeBoard = game.snapshot();
  const beforeScore = game.score;
  game.move(Direction.LEFT);
  const afterBoard = game.snapshot();
  const afterScore = game.score;
  check('state changed before undo', JSON.stringify(beforeBoard) !== JSON.stringify(afterBoard));
  equal('undo returns true', game.undo(), true);
  equal('undo restores board', game.board, beforeBoard);
  equal('undo restores score', game.score, beforeScore);
  equal('undo restores score value', afterScore, 46);
  check('undo consumes history', game.canUndo() === false);
  equal('second undo is rejected', game.undo(), false);
}

// 胜负判定
{
  const game = gameWith([
    [2, 4, 2, 4],
    [4, 2, 4, 2],
    [2, 4, 2, 4],
    [4, 2, 4, 2]
  ]);
  equal('checkerboard is game over', game.isGameOver(), true);
  equal('empty cell means not over', gameWith([
    [2, 4, 2, 4],
    [4, 2, 4, 2],
    [2, 4, 2, 4],
    [4, 2, 4, 0]
  ]).isGameOver(), false);
  equal('adjacent equal means not over', gameWith([
    [2, 4, 2, 4],
    [4, 2, 2, 2],
    [2, 4, 2, 4],
    [4, 2, 4, 2]
  ]).isGameOver(), false);
  equal('win detected at 2048', gameWith([
    [2048, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0]
  ]).hasWon(), true);
  equal('no false win below 2048', gameWith([
    [1024, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0]
  ]).hasWon(), false);
}

// 生成规则
{
  const game = gameWith([
    [2, 4, 8, 16],
    [32, 64, 128, 256],
    [512, 1024, 2048, 4096],
    [8192, 16384, 32768, 0]
  ]);
  equal('only one empty cell', game.emptyCellCount(), 1);
  equal('spawn succeeds in last cell', game.spawnRandom(), true);
  equal('spawn fills the empty cell', game.board[3][3], 2);
  equal('full board spawn fails', game.spawnRandom(), false);
}

{
  const game = gameWith(emptyRows());
  game.spawnRandom();
  equal('rng 0.5 spawns a 2', game.board.flat().filter((v) => v === 2).length, 1);
  game.load(emptyRows(), 0);
  const fourGame = new Game2048(() => 0);
  fourGame.load(emptyRows(), 0);
  fourGame.spawnRandom();
  equal('rng 0 spawns a 4', fourGame.board[0][0], 4);
}

// 存档
{
  const game = gameWith([
    [2, 4, 8, 16],
    [32, 64, 128, 256],
    [512, 1024, 2048, 4096],
    [8192, 0, 0, 2]
  ], 98765);
  const payload = game.serialize();
  const restored = Game2048.deserialize(payload);
  check('deserialize returns a game', restored !== null);
  equal('deserialize restores board', restored.board, game.board);
  equal('deserialize restores score', restored.score, 98765);
  equal('deserialize resets undo history', restored.canUndo(), false);
  equal('deserialize rejects empty payload', Game2048.deserialize(''), null);
  equal('deserialize rejects wrong version', Game2048.deserialize('v0|0|' + new Array(16).fill('0').join(',')), null);
  equal('deserialize rejects invalid tile', Game2048.deserialize('watch2048-v1|0|' + new Array(15).fill('0').join(',') + ',3'), null);
  equal('deserialize rejects negative score', Game2048.deserialize('watch2048-v1|-1|' + new Array(16).fill('0').join(',')), null);
  equal('deserialize rejects short board', Game2048.deserialize('watch2048-v1|0|0,0,0'), null);
}

// 边界数据防御：非法方块值、异常随机源、超大分数
{
  const cells = new Array(16).fill('0');
  cells[0] = '2.5';
  equal('deserialize rejects fractional tile', Game2048.deserialize(`watch2048-v1|0|${cells.join(',')}`), null);
  cells[0] = '8589934592'; // 2^33，超过 32 位位运算范围但仍是合法方块
  const big = Game2048.deserialize(`watch2048-v1|0|${cells.join(',')}`);
  check('deserialize accepts tile beyond 32-bit', big !== null && big.board[0][0] === 8589934592);
  cells[0] = '9007199254740992'; // 2^53，超过安全整数
  equal('deserialize rejects unsafe tile', Game2048.deserialize(`watch2048-v1|0|${cells.join(',')}`), null);
  const emptyCells = new Array(16).fill('0').join(',');
  equal('deserialize rejects unsafe score', Game2048.deserialize(`watch2048-v1|9007199254740992|${emptyCells}`), null);
  equal('load rejects unsafe score', gameWith(emptyRows()).load(emptyRows(), Number.MAX_SAFE_INTEGER + 1), false);
}

// 异常随机源不应导致越界写入或崩溃
{
  const game = new Game2048(() => NaN);
  game.load(emptyRows(), 0);
  equal('spawn with NaN rng fails safely', game.spawnRandom(), false);
  equal('spawn with NaN rng keeps board empty', tileSum(game.board), 0);
  check('constructor survives NaN rng', game.board.flat().every((v) => v === 0 || v === 2 || v === 4));
}

// 无效移动的统计字段应全部为 0
{
  const game = gameWith([
    [2, 4, 8, 16],
    [2, 4, 8, 16],
    [2, 4, 8, 16],
    [2, 4, 8, 16]
  ]);
  const result = game.move(Direction.LEFT);
  check('blocked move reports zero gained', result.gained === 0);
  check('blocked move reports zero merges', result.mergedCount === 0);
}

// 新游戏重置
{
  const game = gameWith([[2, 2, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]], 100);
  game.newGame();
  equal('new game resets score', game.score, 0);
  equal('new game has two fresh tiles', countTiles(game.board), 2);
  check('new game clears undo', game.canUndo() === false);
}

// MoveResult is a real class instance
{
  const game = gameWith([[2, 2, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
  const result = game.slide(Direction.LEFT);
  check('move result is MoveResult', result instanceof MoveResult);
}

console.log(`\n${passed} assertions passed, ${failures.length} failed.`);
if (failures.length > 0) {
  for (const failure of failures) {
    console.error(`  FAIL: ${failure}`);
  }
  process.exit(1);
}
console.log('Game2048 core: all tests passed.\n');
