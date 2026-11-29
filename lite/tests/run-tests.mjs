/**
 * Lite Wearable 版核心逻辑测试。
 * 直接读取 App 会编译的 Game2048.js，去掉 export 后交给 Node 执行，
 * 保证测的是同一份规则，而不是另写一套。
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const source = join(here, '..', 'entry', 'src', 'main', 'js', 'MainAbility', 'common', 'Game2048.js');
const code = readFileSync(source, 'utf8').replace(/export default Game2048;\s*$/, '');
const Game2048 = new Function(`${code}\nreturn Game2048;`)();
const D = Game2048.DIRECTION;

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
  if (!game.load(rows, score)) {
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

function countTiles(board) {
  return board.flat().filter((value) => value !== 0).length;
}

// 初始局面
{
  const game = new Game2048(() => 0.5);
  equal('new game has two tiles', countTiles(game.board), 2);
  equal('new game score is zero', game.score, 0);
  check('new game cannot undo', game.canUndo() === false);
  check('new game tiles are 2 or 4', game.board.flat().every((v) => v === 0 || v === 2 || v === 4));
}

// 合并规则
{
  const game = gameWith([[2, 2, 2, 2], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
  const result = game.slide(D.LEFT);
  equal('2222 -> 44', game.board[0], [4, 4, 0, 0]);
  equal('2222 gained 8', result.gained, 8);
  equal('2222 merges twice', result.mergedCount, 2);
}
{
  const game = gameWith([[2, 2, 4, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
  game.slide(D.LEFT);
  equal('2240 does not chain', game.board[0], [4, 4, 0, 0]);
  equal('2240 score 4', game.score, 4);
}
{
  const game = gameWith([[4, 4, 8, 8], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
  game.slide(D.LEFT);
  equal('4488 -> 8 16', game.board[0], [8, 16, 0, 0]);
  equal('4488 score 24', game.score, 24);
}

// 四个方向
{
  const game = gameWith([[2, 0, 0, 0], [2, 0, 0, 0], [2, 0, 0, 0], [2, 0, 0, 0]]);
  game.slide(D.UP);
  equal('up merges column', [game.board[0][0], game.board[1][0], game.board[2][0], game.board[3][0]], [4, 4, 0, 0]);
}
{
  const game = gameWith([[0, 0, 0, 2], [0, 0, 0, 2], [0, 0, 0, 2], [0, 0, 0, 2]]);
  game.slide(D.DOWN);
  equal('down merges column', [game.board[0][3], game.board[1][3], game.board[2][3], game.board[3][3]], [0, 0, 4, 4]);
}
{
  const game = gameWith([[0, 0, 2, 2], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
  game.slide(D.RIGHT);
  equal('right packs right', game.board[0], [0, 0, 0, 4]);
}

// 无效移动
{
  const game = gameWith([[2, 4, 8, 16], [2, 4, 8, 16], [2, 4, 8, 16], [2, 4, 8, 16]]);
  const before = game.serialize();
  const result = game.move(D.LEFT);
  equal('blocked move reports not moved', result.moved, false);
  equal('blocked move reports zero merges', result.mergedCount, 0);
  equal('blocked move reports zero gained', result.gained, 0);
  equal('blocked move keeps board', game.serialize(), before);
  check('blocked move cannot undo', game.canUndo() === false);
}

// 有效移动与撤销
{
  const game = gameWith([[0, 0, 0, 2], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
  const beforeBoard = game.snapshot();
  const result = game.move(D.LEFT);
  check('valid move reports moved', result.moved === true);
  equal('valid move keeps tile', game.board[0][0], 2);
  equal('valid move spawns one tile', countTiles(game.board), 2);
  check('valid move can undo', game.canUndo() === true);
  equal('undo returns true', game.undo(), true);
  equal('undo restores board', game.board, beforeBoard);
  check('undo consumes history', game.canUndo() === false);
  equal('second undo rejected', game.undo(), false);
}

// 胜负判定
{
  const game = gameWith([[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]]);
  equal('checkerboard is game over', game.isGameOver(), true);
  const win = gameWith([[2048, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
  equal('2048 is win', win.hasWon(), true);
  const notWin = gameWith([[1024, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
  equal('1024 is not win', notWin.hasWon(), false);
}

// 生成规则
{
  const game = gameWith(emptyRows());
  game.spawnRandom();
  equal('rng 0.5 spawns a 2', game.board.flat().filter((v) => v === 2).length, 1);
  const fourGame = new Game2048(() => 0);
  fourGame.load(emptyRows(), 0);
  fourGame.spawnRandom();
  equal('rng 0 spawns a 4', fourGame.board[0][0], 4);
  const bad = new Game2048(() => NaN);
  bad.load(emptyRows(), 0);
  equal('NaN rng fails safely', bad.spawnRandom(), false);
}

// 存档与边界
{
  const game = gameWith([[2, 4, 8, 16], [32, 64, 128, 256], [512, 1024, 2048, 4096], [8192, 0, 0, 2]], 98765);
  const restored = Game2048.deserialize(game.serialize());
  check('deserialize returns a game', restored !== null);
  equal('deserialize restores board', restored.board, game.board);
  equal('deserialize restores score', restored.score, 98765);
  equal('deserialize rejects empty', Game2048.deserialize(''), null);
  equal('deserialize rejects wrong version', Game2048.deserialize('v0|0|' + new Array(16).fill('0').join(',')), null);
  const cells = new Array(16).fill('0');
  cells[0] = '2.5';
  equal('deserialize rejects fractional tile', Game2048.deserialize('watch2048-lite-v1|0|' + cells.join(',')), null);
  cells[0] = '9007199254740992';
  equal('deserialize rejects unsafe tile', Game2048.deserialize('watch2048-lite-v1|0|' + cells.join(',')), null);
  equal('load rejects unsafe score', gameWith(emptyRows()).load(emptyRows(), Number.MAX_SAFE_INTEGER + 1), false);
}

// 布局尺寸：两套尺寸都必须满足棋盘不换行、内容不超出屏幕
{
  const layoutSource = readFileSync(
    join(here, '..', 'entry', 'src', 'main', 'js', 'MainAbility', 'common', 'Layout.js'),
    'utf8'
  );
  const Layout = new Function(layoutSource.replace('export default', 'return'))();

  const normal = Layout.metricsFor(false);
  const compact = Layout.metricsFor(true);

  equal('normal board is 286', normal.board, 286);
  equal('compact board is 204', compact.board, 204);
  equal('normal row fits board', Layout.rowWidth(normal), Layout.boardContentWidth(normal));
  equal('compact row fits board', Layout.rowWidth(compact), Layout.boardContentWidth(compact));
  check('normal content fits 454 screen', Layout.contentHeight(normal) <= 454, `height ${Layout.contentHeight(normal)}`);
  check('compact content fits 280 screen', Layout.contentHeight(compact) <= 280, `height ${Layout.contentHeight(compact)}`);
  check('compact header fits 456 width', compact.headerW <= 456);
  check('compact footer fits 456 width', compact.footerW <= 456);
  check('compact panel fits 456 width', compact.panelW + compact.panelPad * 2 <= 456);
  check('compact actions fit panel', compact.actionW * 2 <= compact.panelW - compact.panelPad * 2);
  check('compact buttons fit footer', compact.btnW * 2 <= compact.footerW);

  check('normal 2 tile font', Layout.textStyle(2, normal).indexOf('font-size: 26px') >= 0, Layout.textStyle(2, normal));
  check('compact 2 tile font', Layout.textStyle(2, compact).indexOf('font-size: 19px') >= 0, Layout.textStyle(2, compact));
  check('normal 2048 tile font', Layout.textStyle(2048, normal).indexOf('font-size: 15px') >= 0, Layout.textStyle(2048, normal));
  check('compact 2048 tile font', Layout.textStyle(2048, compact).indexOf('font-size: 11px') >= 0, Layout.textStyle(2048, compact));
  check('tile style carries compact size', Layout.tileStyle(2, compact).indexOf('width: 46px') >= 0, Layout.tileStyle(2, compact));
}

console.log(`\n${passed} assertions passed, ${failures.length} failed.`);
if (failures.length > 0) {
  for (const failure of failures) {
    console.error(`  FAIL: ${failure}`);
  }
  process.exit(1);
}
console.log('Game2048 Lite core: all tests passed.\n');
