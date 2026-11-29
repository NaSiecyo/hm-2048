/**
 * 2048 的纯逻辑实现，不依赖 ArkUI。
 * 页面、单元测试和存档都复用这一份规则，避免"界面能玩、规则不对"。
 */

export class Direction {
  static readonly LEFT: number = 0;
  static readonly RIGHT: number = 1;
  static readonly UP: number = 2;
  static readonly DOWN: number = 3;
}

export class MoveResult {
  readonly moved: boolean;
  readonly gained: number;
  readonly mergedCount: number;

  constructor(moved: boolean, gained: number, mergedCount: number) {
    this.moved = moved;
    this.gained = gained;
    this.mergedCount = mergedCount;
  }
}

const SIZE: number = 4;
const SAVE_VERSION: string = 'watch2048-v1';
const FOUR_PROBABILITY: number = 0.1;

function emptyBoard(): number[][] {
  const rows: number[][] = [];
  for (let r = 0; r < SIZE; r++) {
    const row: number[] = [];
    for (let c = 0; c < SIZE; c++) {
      row.push(0);
    }
    rows.push(row);
  }
  return rows;
}

function copyBoard(source: number[][]): number[][] {
  const rows: number[][] = [];
  for (let r = 0; r < SIZE; r++) {
    const row: number[] = [];
    for (let c = 0; c < SIZE; c++) {
      row.push(source[r][c]);
    }
    rows.push(row);
  }
  return rows;
}

/**
 * 判断是否为合法的 2048 方块数值。
 * 不使用位运算：JS 位运算按 32 位有符号整数截断，超过 2^31 的方块会误判，
 * 非整数（如 2.5）也可能通过位运算检查。这里用整数校验 + 反复折半保证准确。
 */
function isPowerOfTwo(value: number): boolean {
  if (!Number.isSafeInteger(value) || value < 2) {
    return false;
  }
  let remaining: number = value;
  while (remaining > 1) {
    if (remaining % 2 !== 0) {
      return false;
    }
    remaining = remaining / 2;
  }
  return true;
}

export class Game2048 {
  static readonly SIZE: number = SIZE;

  board: number[][];
  score: number;

  private previousBoard: number[][];
  private previousScore: number;
  private hasPrevious: boolean;
  private rng: () => number;

  /**
   * @param rng 可注入随机源，测试时传入确定值；正式运行时使用 Math.random。
   */
  constructor(rng?: () => number) {
    this.board = emptyBoard();
    this.score = 0;
    this.previousBoard = emptyBoard();
    this.previousScore = 0;
    this.hasPrevious = false;
    this.rng = rng !== undefined ? rng : (): number => Math.random();
    this.newGame();
  }

  newGame(): void {
    this.board = emptyBoard();
    this.score = 0;
    this.previousBoard = emptyBoard();
    this.previousScore = 0;
    this.hasPrevious = false;
    this.spawnRandom();
    this.spawnRandom();
  }

  /**
   * 恢复一局存档。非法/损坏的数据会被拒绝，调用方保留当前局面。
   */
  load(rows: number[][], score: number): boolean {
    if (rows.length !== SIZE || !Number.isFinite(score) || score < 0 || score > Number.MAX_SAFE_INTEGER) {
      return false;
    }
    for (let r = 0; r < SIZE; r++) {
      if (rows[r].length !== SIZE) {
        return false;
      }
      for (let c = 0; c < SIZE; c++) {
        const value = rows[r][c];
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
  }

  snapshot(): number[][] {
    return copyBoard(this.board);
  }

  /**
   * 只做滑动与合并，不生成新方块。单元测试用它检查精确结果。
   */
  slide(direction: number): MoveResult {
    const before: number[][] = copyBoard(this.board);
    let gained: number = 0;
    let mergedCount: number = 0;

    for (let line = 0; line < SIZE; line++) {
      const cells: number[] = this.readLine(line, direction);
      const compact: number[] = [];
      for (let i = 0; i < cells.length; i++) {
        if (cells[i] !== 0) {
          compact.push(cells[i]);
        }
      }

      const merged: number[] = [];
      let i: number = 0;
      while (i < compact.length) {
        if (i + 1 < compact.length && compact[i] === compact[i + 1]) {
          const value: number = compact[i] * 2;
          merged.push(value);
          gained += value;
          mergedCount++;
          i += 2;
        } else {
          merged.push(compact[i]);
          i++;
        }
      }
      while (merged.length < SIZE) {
        merged.push(0);
      }
      this.writeLine(line, direction, merged);
    }

    let moved: boolean = false;
    for (let r = 0; r < SIZE && !moved; r++) {
      for (let c = 0; c < SIZE; c++) {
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
    return new MoveResult(moved, moved ? gained : 0, moved ? mergedCount : 0);
  }

  /**
   * 玩家的一次完整操作：滑动、合并、生成新方块、记录撤销点。
   */
  move(direction: number): MoveResult {
    const beforeBoard: number[][] = copyBoard(this.board);
    const beforeScore: number = this.score;
    const result: MoveResult = this.slide(direction);
    if (result.moved) {
      this.previousBoard = beforeBoard;
      this.previousScore = beforeScore;
      this.hasPrevious = true;
      this.spawnRandom();
    }
    return result;
  }

  canUndo(): boolean {
    return this.hasPrevious;
  }

  undo(): boolean {
    if (!this.hasPrevious) {
      return false;
    }
    this.board = copyBoard(this.previousBoard);
    this.score = this.previousScore;
    this.previousBoard = emptyBoard();
    this.previousScore = 0;
    this.hasPrevious = false;
    return true;
  }

  hasWon(): boolean {
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (this.board[r][c] >= 2048) {
          return true;
        }
      }
    }
    return false;
  }

  isGameOver(): boolean {
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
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
  }

  emptyCellCount(): number {
    let count: number = 0;
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (this.board[r][c] === 0) {
          count++;
        }
      }
    }
    return count;
  }

  /**
   * 在随机空格生成 2（90%）或 4（10%）。返回是否成功。
   */
  spawnRandom(): boolean {
    const empties: number[] = [];
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (this.board[r][c] === 0) {
          empties.push(r * SIZE + c);
        }
      }
    }
    if (empties.length === 0) {
      return false;
    }
    // 注入的随机源若返回 NaN/Infinity，不能让它越界写入棋盘。
    const positionRoll: number = this.rng();
    if (!Number.isFinite(positionRoll)) {
      return false;
    }
    let index: number = Math.floor(positionRoll * empties.length);
    if (index < 0) {
      index = 0;
    }
    if (index >= empties.length) {
      index = empties.length - 1;
    }
    const cell: number = empties[index];
    const row: number = Math.floor(cell / SIZE);
    const column: number = cell % SIZE;
    const valueRoll: number = this.rng();
    this.board[row][column] = Number.isFinite(valueRoll) && valueRoll < FOUR_PROBABILITY ? 4 : 2;
    return true;
  }

  /**
   * 紧凑存档：watch2048-v1|分数|16 个用逗号分隔的格子。
   */
  serialize(): string {
    const cells: string[] = [];
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        cells.push(this.board[r][c].toString());
      }
    }
    return `${SAVE_VERSION}|${this.score}|${cells.join(',')}`;
  }

  static deserialize(payload: string): Game2048 | null {
    if (payload.length === 0) {
      return null;
    }
    const parts: string[] = payload.split('|');
    if (parts.length !== 3 || parts[0] !== SAVE_VERSION) {
      return null;
    }
    const score: number = Number(parts[1]);
    if (!Number.isFinite(score) || score < 0 || score > Number.MAX_SAFE_INTEGER) {
      return null;
    }
    const tokens: string[] = parts[2].split(',');
    if (tokens.length !== SIZE * SIZE) {
      return null;
    }
    const rows: number[][] = emptyBoard();
    for (let i = 0; i < tokens.length; i++) {
      const value: number = Number(tokens[i]);
      if (!Number.isFinite(value) || (value !== 0 && !isPowerOfTwo(value))) {
        return null;
      }
      rows[Math.floor(i / SIZE)][i % SIZE] = value;
    }
    const game: Game2048 = new Game2048();
    if (!game.load(rows, score)) {
      return null;
    }
    return game;
  }

  private readLine(line: number, direction: number): number[] {
    const cells: number[] = [];
    for (let i = 0; i < SIZE; i++) {
      if (direction === Direction.LEFT) {
        cells.push(this.board[line][i]);
      } else if (direction === Direction.RIGHT) {
        cells.push(this.board[line][SIZE - 1 - i]);
      } else if (direction === Direction.UP) {
        cells.push(this.board[i][line]);
      } else {
        cells.push(this.board[SIZE - 1 - i][line]);
      }
    }
    return cells;
  }

  private writeLine(line: number, direction: number, cells: number[]): void {
    for (let i = 0; i < SIZE; i++) {
      if (direction === Direction.LEFT) {
        this.board[line][i] = cells[i];
      } else if (direction === Direction.RIGHT) {
        this.board[line][SIZE - 1 - i] = cells[i];
      } else if (direction === Direction.UP) {
        this.board[i][line] = cells[i];
      } else {
        this.board[SIZE - 1 - i][line] = cells[i];
      }
    }
  }
}
