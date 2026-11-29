/**
 * 2048 核心规则，Lite Wearable（HUAWEI WATCH GT / Fit）版本。
 *
 * 与 ArkTS 版保持同一套行为：
 * - 4x4 棋盘，四方向滑动
 * - 每次移动只允许一次合并（4 4 4 4 -> 8 8，不会连锁成 16）
 * - 合并得分累加到本局分数
 * - 只能撤销一步
 * - 无路可走时结束
 *
 * 轻量穿戴的 JS 引擎对 ES6+ 支持有限，这里全部使用 ES5 写法，
 * 不依赖 Number.isFinite、Array.fill、箭头函数和模板字符串。
 */

var SIZE = 4;
var FOUR_PROBABILITY = 0.1;
var SAVE_VERSION = 'watch2048-lite-v1';
var MAX_SAFE = 9007199254740991;

var DIRECTION = {
  LEFT: 0,
  RIGHT: 1,
  UP: 2,
  DOWN: 3
};

function isFiniteNumber(value) {
  return typeof value === 'number' && isFinite(value);
}

function isSafeInteger(value) {
  return isFiniteNumber(value) && value === Math.floor(value) && value <= MAX_SAFE && value >= -MAX_SAFE;
}

/**
 * 判断是否为合法方块数值。
 * 不使用位运算，避免 32 位截断以及 2.5 这类小数被误判。
 */
function isPowerOfTwo(value) {
  if (!isSafeInteger(value) || value < 2) {
    return false;
  }
  var remaining = value;
  while (remaining > 1) {
    if (remaining % 2 !== 0) {
      return false;
    }
    remaining = remaining / 2;
  }
  return true;
}

function emptyBoard() {
  var rows = [];
  for (var r = 0; r < SIZE; r++) {
    var row = [];
    for (var c = 0; c < SIZE; c++) {
      row.push(0);
    }
    rows.push(row);
  }
  return rows;
}

function copyBoard(source) {
  var rows = [];
  for (var r = 0; r < SIZE; r++) {
    var row = [];
    for (var c = 0; c < SIZE; c++) {
      row.push(source[r][c]);
    }
    rows.push(row);
  }
  return rows;
}

/**
 * @param rng 可注入随机源，测试时传确定值；正式运行使用 Math.random。
 */
function Game2048(rng) {
  this.board = emptyBoard();
  this.score = 0;
  this.previousBoard = emptyBoard();
  this.previousScore = 0;
  this.hasPrevious = false;
  this.rng = typeof rng === 'function' ? rng : function () { return Math.random(); };
  this.newGame();
}

Game2048.prototype.newGame = function () {
  this.board = emptyBoard();
  this.score = 0;
  this.previousBoard = emptyBoard();
  this.previousScore = 0;
  this.hasPrevious = false;
  this.spawnRandom();
  this.spawnRandom();
};

/**
 * 恢复存档。非法数据会被拒绝，调用方保留当前局面。
 */
Game2048.prototype.load = function (rows, score) {
  if (!rows || rows.length !== SIZE || !isFiniteNumber(score) || score < 0 || score > MAX_SAFE) {
    return false;
  }
  for (var r = 0; r < SIZE; r++) {
    if (!rows[r] || rows[r].length !== SIZE) {
      return false;
    }
    for (var c = 0; c < SIZE; c++) {
      var value = rows[r][c];
      if (value !== 0 && !isPowerOfTwo(value)) {
        return false;
      }
    }
  }
  this.board = copyBoard(rows);
  this.score = Math.floor(score);
  this.previousBoard = emptyBoard();
  this.previousScore = 0;
  this.hasPrevious = false;
  return true;
};

Game2048.prototype.snapshot = function () {
  return copyBoard(this.board);
};

/**
 * 只做滑动与合并，不生成新方块。测试用它检查精确结果。
 */
Game2048.prototype.slide = function (direction) {
  var before = copyBoard(this.board);
  var gained = 0;
  var mergedCount = 0;

  for (var line = 0; line < SIZE; line++) {
    var cells = this.readLine(line, direction);
    var compact = [];
    for (var i = 0; i < cells.length; i++) {
      if (cells[i] !== 0) {
        compact.push(cells[i]);
      }
    }

    var merged = [];
    var index = 0;
    while (index < compact.length) {
      if (index + 1 < compact.length && compact[index] === compact[index + 1]) {
        var value = compact[index] * 2;
        merged.push(value);
        gained += value;
        mergedCount++;
        index += 2;
      } else {
        merged.push(compact[index]);
        index++;
      }
    }
    while (merged.length < SIZE) {
      merged.push(0);
    }
    this.writeLine(line, direction, merged);
  }

  var moved = false;
  for (var r = 0; r < SIZE && !moved; r++) {
    for (var c = 0; c < SIZE; c++) {
      if (before[r][c] !== this.board[r][c]) {
        moved = true;
        break;
      }
    }
  }

  if (moved) {
    this.score += gained;
  } else {
    this.board = before;
  }

  return {
    moved: moved,
    gained: moved ? gained : 0,
    mergedCount: moved ? mergedCount : 0
  };
};

/**
 * 玩家的一次完整操作：滑动、合并、生成新方块、记录撤销点。
 */
Game2048.prototype.move = function (direction) {
  var beforeBoard = copyBoard(this.board);
  var beforeScore = this.score;
  var result = this.slide(direction);
  if (result.moved) {
    this.previousBoard = beforeBoard;
    this.previousScore = beforeScore;
    this.hasPrevious = true;
    this.spawnRandom();
  }
  return result;
};

Game2048.prototype.canUndo = function () {
  return this.hasPrevious;
};

Game2048.prototype.undo = function () {
  if (!this.hasPrevious) {
    return false;
  }
  this.board = copyBoard(this.previousBoard);
  this.score = this.previousScore;
  this.previousBoard = emptyBoard();
  this.previousScore = 0;
  this.hasPrevious = false;
  return true;
};

Game2048.prototype.hasWon = function () {
  for (var r = 0; r < SIZE; r++) {
    for (var c = 0; c < SIZE; c++) {
      if (this.board[r][c] >= 2048) {
        return true;
      }
    }
  }
  return false;
};

Game2048.prototype.isGameOver = function () {
  for (var r = 0; r < SIZE; r++) {
    for (var c = 0; c < SIZE; c++) {
      if (this.board[r][c] === 0) {
        return false;
      }
      if (c + 1 < SIZE && this.board[r][c] === this.board[r][c + 1]) {
        return false;
      }
      if (r + 1 < SIZE && this.board[r][c] === this.board[r + 1][c]) {
        return false;
      }
    }
  }
  return true;
};

Game2048.prototype.emptyCellCount = function () {
  var count = 0;
  for (var r = 0; r < SIZE; r++) {
    for (var c = 0; c < SIZE; c++) {
      if (this.board[r][c] === 0) {
        count++;
      }
    }
  }
  return count;
};

/**
 * 在随机空格生成 2（90%）或 4（10%）。返回是否成功。
 * 随机源异常时安全退出，绝不越界写棋盘。
 */
Game2048.prototype.spawnRandom = function () {
  var empties = [];
  for (var r = 0; r < SIZE; r++) {
    for (var c = 0; c < SIZE; c++) {
      if (this.board[r][c] === 0) {
        empties.push(r * SIZE + c);
      }
    }
  }
  if (empties.length === 0) {
    return false;
  }

  var positionRoll = this.rng();
  if (!isFiniteNumber(positionRoll)) {
    return false;
  }
  var index = Math.floor(positionRoll * empties.length);
  if (index < 0) {
    index = 0;
  }
  if (index >= empties.length) {
    index = empties.length - 1;
  }

  var cell = empties[index];
  var row = Math.floor(cell / SIZE);
  var column = cell % SIZE;
  var valueRoll = this.rng();
  this.board[row][column] = (isFiniteNumber(valueRoll) && valueRoll < FOUR_PROBABILITY) ? 4 : 2;
  return true;
};

/**
 * 紧凑存档：watch2048-lite-v1|分数|16 个逗号分隔的格子。
 */
Game2048.prototype.serialize = function () {
  var cells = [];
  for (var r = 0; r < SIZE; r++) {
    for (var c = 0; c < SIZE; c++) {
      cells.push(String(this.board[r][c]));
    }
  }
  return SAVE_VERSION + '|' + this.score + '|' + cells.join(',');
};

Game2048.deserialize = function (payload) {
  if (typeof payload !== 'string' || payload.length === 0) {
    return null;
  }
  var parts = payload.split('|');
  if (parts.length !== 3 || parts[0] !== SAVE_VERSION) {
    return null;
  }
  var score = Number(parts[1]);
  if (!isSafeInteger(score) || score < 0) {
    return null;
  }
  var tokens = parts[2].split(',');
  if (tokens.length !== SIZE * SIZE) {
    return null;
  }
  var rows = emptyBoard();
  for (var i = 0; i < tokens.length; i++) {
    var value = Number(tokens[i]);
    if (!isSafeInteger(value) || (value !== 0 && !isPowerOfTwo(value))) {
      return null;
    }
    rows[Math.floor(i / SIZE)][i % SIZE] = value;
  }
  var game = new Game2048(function () { return 0.5; });
  if (!game.load(rows, score)) {
    return null;
  }
  return game;
};

Game2048.prototype.readLine = function (line, direction) {
  var cells = [];
  for (var i = 0; i < SIZE; i++) {
    if (direction === DIRECTION.LEFT) {
      cells.push(this.board[line][i]);
    } else if (direction === DIRECTION.RIGHT) {
      cells.push(this.board[line][SIZE - 1 - i]);
    } else if (direction === DIRECTION.UP) {
      cells.push(this.board[i][line]);
    } else {
      cells.push(this.board[SIZE - 1 - i][line]);
    }
  }
  return cells;
};

Game2048.prototype.writeLine = function (line, direction, cells) {
  for (var i = 0; i < SIZE; i++) {
    if (direction === DIRECTION.LEFT) {
      this.board[line][i] = cells[i];
    } else if (direction === DIRECTION.RIGHT) {
      this.board[line][SIZE - 1 - i] = cells[i];
    } else if (direction === DIRECTION.UP) {
      this.board[i][line] = cells[i];
    } else {
      this.board[SIZE - 1 - i][line] = cells[i];
    }
  }
};

Game2048.SIZE = SIZE;
Game2048.DIRECTION = DIRECTION;

export default Game2048;
