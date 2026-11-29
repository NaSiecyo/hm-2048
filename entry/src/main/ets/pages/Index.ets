import { display } from '@kit.ArkUI';
import { KeyCode } from '@kit.InputKit';
import { preferences } from '@kit.ArkData';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { Direction, Game2048 } from '../game/Game2048';

const DOMAIN: number = 0x0000;
const TAG: string = 'Watch2048';

// 圆表设计基准：233vp 正方形画布（466px @2x），整体按屏幕短边等比缩放。
// 160vp 的棋盘居中后，四角仍落在直径 233vp 的圆形可视区内。
const REFERENCE_SIZE: number = 233;
const BOARD_SIZE: number = 160;
const BOARD_PADDING: number = 9;
const CELL_GAP: number = 4.5;
const CELL_SIZE: number = 32.125;
const HEADER_HEIGHT: number = 18;
const FOOTER_HEIGHT: number = 18;
const SWIPE_THRESHOLD_VP: number = 14; // 小于主棋盘格宽的一半，避免误判，也不会对手指太苛刻
const SAVE_DEBOUNCE_MS: number = 400;
const OVERLAY_APPEAR_DELAY_MS: number = 420;

const OVERLAY_NONE: number = 0;
const OVERLAY_GAME_OVER: number = 1;
const OVERLAY_WIN: number = 2;
const OVERLAY_RESTART: number = 3;

function blankBoard(): number[][] {
  return [
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0]
  ];
}

function tileColor(value: number): string {
  switch (value) {
    case 2: return '#EEE4DA';
    case 4: return '#EDE0C8';
    case 8: return '#F2B179';
    case 16: return '#F59563';
    case 32: return '#F67C5F';
    case 64: return '#F65E3B';
    case 128: return '#EDCF72';
    case 256: return '#EDCC61';
    case 512: return '#EDC850';
    case 1024: return '#EDC53F';
    case 2048: return '#EDC22E';
    default: return '#3C3A32';
  }
}

function tileTextColor(value: number): string {
  return value <= 4 ? '#3B342B' : '#FFF9F0';
}

function tileBorderColor(value: number): string {
  return value <= 4 ? '#D8CBB8' : '#26FFFFFF';
}

function tileFontSize(value: number): number {
  if (value < 10) {
    return 15;
  }
  if (value < 100) {
    return 13;
  }
  if (value < 1000) {
    return 10.5;
  }
  if (value < 10000) {
    return 9;
  }
  return 7.5;
}

@Component
struct TileView {
  @Prop @Watch('onValueChanged') value: number = 0;
  @Prop cellSize: number = CELL_SIZE;
  @State tileScale: number = 1;

  aboutToAppear(): void {
    // 新方块从空格子分支切换而来，@Prop 初始化不会触发 @Watch。
    // 在这里补上出现动画，让"生成"和"合并"都有视觉反馈。
    if (this.value > 0) {
      this.tileScale = 0.68;
      this.getUIContext().animateTo({ duration: 150, curve: Curve.EaseOut }, () => {
        this.tileScale = 1;
      });
    }
  }

  onValueChanged(): void {
    if (this.value <= 0) {
      return;
    }
    this.tileScale = 0.72;
    this.getUIContext().animateTo({ duration: 140, curve: Curve.EaseOut }, () => {
      this.tileScale = 1;
    });
  }

  build() {
    Stack() {
      Text(this.value.toString())
        .fontSize(tileFontSize(this.value))
        .fontWeight(FontWeight.Bold)
        .fontColor(tileTextColor(this.value))
        .textAlign(TextAlign.Center)
        .maxLines(1)
        .width('100%')
    }
    .width(this.cellSize)
    .height(this.cellSize)
    .backgroundColor(tileColor(this.value))
    .borderRadius(7)
    .border({ width: 0.5, color: tileBorderColor(this.value) })
    .scale({ x: this.tileScale, y: this.tileScale })
  }
}

@Entry
@Component
struct Index {
  @State board: number[][] = blankBoard();
  @State score: number = 0;
  @State best: number = 0;
  @State canUndo: boolean = false;
  @State overlayMode: number = OVERLAY_NONE;
  @State newRecord: boolean = false;
  @State winAcknowledged: boolean = false;
  @State boardScale: number = 1;
  @State scorePulse: number = 1;
  @State bestPulse: number = 1;
  @State busy: boolean = false;
  @State uiScale: number = 1;

  private game: Game2048 = new Game2048();
  private store: preferences.Preferences | null = null;
  private saveTimer: number = -1;
  private overlayModeTimer: number = -1;

  aboutToAppear(): void {
    this.updateScale();

    let storedBest: number = 0;
    let storedWinAck: number = 0;
    let savedPayload: string = '';

    try {
      const context = this.getUIContext().getHostContext();
      if (context !== undefined) {
        this.store = preferences.getPreferencesSync(context, { name: 'watch2048' });

        const bestValue = this.store.getSync('best', 0);
        if (typeof bestValue === 'number') {
          storedBest = bestValue;
        }
        const winAckValue = this.store.getSync('winAck', 0);
        if (typeof winAckValue === 'number') {
          storedWinAck = winAckValue;
        }
        const savedValue = this.store.getSync('saved', '');
        if (typeof savedValue === 'string') {
          savedPayload = savedValue;
        }
      }
    } catch (error) {
      hilog.warn(DOMAIN, TAG, 'Preferences unavailable: %{public}s', JSON.stringify(error));
    }

    // 存档可能被外部工具写坏，历史最佳也必须做合法性收敛。
    this.best = Number.isFinite(storedBest) && storedBest > 0
      ? Math.min(Number.MAX_SAFE_INTEGER, Math.floor(storedBest))
      : 0;
    this.winAcknowledged = storedWinAck === 1;

    if (savedPayload.length > 0) {
      const restored = Game2048.deserialize(savedPayload);
      // 全空的存档没有继续价值，直接开新局。
      if (restored !== null && restored.emptyCellCount() < 16) {
        this.game = restored;
      }
    }

    this.syncFromGame();
    if (this.score > this.best) {
      this.best = this.score;
    }
    this.saveNow();
    this.restoreEndOverlay();
  }

  /**
   * 当前局面应该展示的结果面板：未确认的胜利优先于失败。
   * 抽出统一判断，避免读档、切前台两条路径的弹窗条件不一致。
   */
  private currentEndOverlay(): number {
    if (this.game.hasWon() && !this.winAcknowledged) {
      return OVERLAY_WIN;
    }
    if (this.game.isGameOver()) {
      return OVERLAY_GAME_OVER;
    }
    return OVERLAY_NONE;
  }

  private restoreEndOverlay(): void {
    const mode: number = this.currentEndOverlay();
    if (mode !== OVERLAY_NONE) {
      this.showOverlayLater(mode, OVERLAY_APPEAR_DELAY_MS);
    }
  }

  aboutToDisappear(): void {
    this.clearTimers();
    this.saveNow();
  }

  onPageHide(): void {
    this.clearTimers();
    this.saveNow();
  }

  onPageShow(): void {
    // 读档时 restoreEndOverlay 已经安排了延时弹窗，这里不重复弹出。
    if (this.overlayMode !== OVERLAY_NONE || this.busy) {
      return;
    }
    const mode: number = this.currentEndOverlay();
    if (mode !== OVERLAY_NONE) {
      this.setOverlay(mode);
    }
  }

  private updateScale(): void {
    try {
      const screen = display.getDefaultDisplaySync();
      const widthVp: number = this.getUIContext().px2vp(screen.width);
      const heightVp: number = this.getUIContext().px2vp(screen.height);
      const shortest: number = Math.min(widthVp, heightVp);
      if (shortest > 0) {
        this.uiScale = Math.min(1.25, Math.max(0.6, shortest / REFERENCE_SIZE));
      }
    } catch (error) {
      hilog.warn(DOMAIN, TAG, 'Display unavailable: %{public}s', JSON.stringify(error));
    }
  }

  private syncFromGame(): void {
    this.board = this.game.snapshot();
    this.score = this.game.score;
    this.canUndo = this.game.canUndo();
  }

  private scoreText(value: number): string {
    if (value >= 1000000) {
      return `${Math.floor(value / 1000000)}m`;
    }
    if (value >= 10000) {
      return `${Math.floor(value / 1000)}k`;
    }
    return value.toString();
  }

  private pulseScore(): void {
    this.scorePulse = 1.18;
    this.getUIContext().animateTo({ duration: 220, curve: Curve.EaseOut }, () => {
      this.scorePulse = 1;
    });
  }

  private pulseBest(): void {
    this.bestPulse = 1.15;
    this.getUIContext().animateTo({ duration: 240, curve: Curve.EaseOut }, () => {
      this.bestPulse = 1;
    });
  }

  private popBoard(): void {
    this.boardScale = 0.985;
    this.getUIContext().animateTo({ duration: 120, curve: Curve.EaseOut }, () => {
      this.boardScale = 1;
    });
  }

  private applyMove(direction: number): void {
    if (this.overlayMode !== OVERLAY_NONE || this.busy) {
      return;
    }

    const wonBefore: boolean = this.game.hasWon();
    const result = this.game.move(direction);
    if (!result.moved) {
      return;
    }

    this.syncFromGame();
    this.popBoard();

    if (result.gained > 0) {
      this.pulseScore();
    }
    if (this.score > this.best) {
      this.best = this.score;
      this.newRecord = true;
      this.pulseBest();
    }
    this.scheduleSave();

    if (!wonBefore && this.game.hasWon() && !this.winAcknowledged) {
      this.showOverlayLater(OVERLAY_WIN, 280);
    } else if (this.game.isGameOver()) {
      this.showOverlayLater(OVERLAY_GAME_OVER, 340);
    }
  }

  private handleSwipe(offsetX: number, offsetY: number): void {
    const absX: number = Math.abs(offsetX);
    const absY: number = Math.abs(offsetY);
    if (Math.max(absX, absY) < SWIPE_THRESHOLD_VP) {
      return;
    }
    // 取位移较大的主轴，和手指的斜向滑动直觉一致。
    if (absX > absY) {
      this.applyMove(offsetX > 0 ? Direction.RIGHT : Direction.LEFT);
    } else {
      this.applyMove(offsetY > 0 ? Direction.DOWN : Direction.UP);
    }
  }

  /**
   * 键盘方向键：手表本身没有键盘，但模拟器和浏览器预览用它验证四方向操作。
   * 返回 true 表示事件已消费，避免和系统的返回键等快捷键冲突。
   */
  private handleKey(keyCode: number): boolean {
    if (keyCode === KeyCode.KEYCODE_DPAD_LEFT) {
      this.applyMove(Direction.LEFT);
    } else if (keyCode === KeyCode.KEYCODE_DPAD_RIGHT) {
      this.applyMove(Direction.RIGHT);
    } else if (keyCode === KeyCode.KEYCODE_DPAD_UP) {
      this.applyMove(Direction.UP);
    } else if (keyCode === KeyCode.KEYCODE_DPAD_DOWN) {
      this.applyMove(Direction.DOWN);
    } else {
      return false;
    }
    return true;
  }

  private undo(): void {
    if (this.busy || this.overlayMode === OVERLAY_RESTART) {
      return;
    }
    if (this.game.undo()) {
      this.clearOverlayTimer();
      this.setOverlay(OVERLAY_NONE);
      this.syncFromGame();
      this.popBoard();
      this.scheduleSave();
    }
  }

  private requestRestart(): void {
    if (this.busy) {
      return;
    }
    this.setOverlay(OVERLAY_RESTART);
  }

  private cancelRestart(): void {
    this.setOverlay(OVERLAY_NONE);
  }

  private restart(): void {
    this.clearOverlayTimer();
    this.busy = false;
    this.winAcknowledged = false;
    this.newRecord = false;
    this.game.newGame();
    this.syncFromGame();
    this.setOverlay(OVERLAY_NONE);
    this.popBoard();
    this.saveNow();
  }

  private continueAfterWin(): void {
    this.winAcknowledged = true;
    this.setOverlay(OVERLAY_NONE);
    this.scheduleSave();
    if (this.game.isGameOver()) {
      this.showOverlayLater(OVERLAY_GAME_OVER, 220);
    }
  }

  private setOverlay(mode: number): void {
    this.getUIContext().animateTo({ duration: 160, curve: Curve.EaseOut }, () => {
      this.overlayMode = mode;
    });
  }

  private showOverlayLater(mode: number, delay: number): void {
    this.clearOverlayTimer();
    this.busy = true;
    this.overlayModeTimer = setTimeout(() => {
      this.overlayModeTimer = -1;
      this.busy = false;
      this.setOverlay(mode);
    }, delay);
  }

  private clearOverlayTimer(): void {
    if (this.overlayModeTimer !== -1) {
      clearTimeout(this.overlayModeTimer);
      this.overlayModeTimer = -1;
    }
  }

  private clearTimers(): void {
    if (this.saveTimer !== -1) {
      clearTimeout(this.saveTimer);
      this.saveTimer = -1;
    }
    this.clearOverlayTimer();
    this.busy = false;
  }

  private scheduleSave(): void {
    if (this.saveTimer !== -1) {
      clearTimeout(this.saveTimer);
    }
    this.saveTimer = setTimeout(() => {
      this.saveTimer = -1;
      this.saveNow();
    }, SAVE_DEBOUNCE_MS);
  }

  private saveNow(): void {
    if (this.store === null) {
      return;
    }
    try {
      this.store.putSync('best', this.best);
      this.store.putSync('saved', this.game.serialize());
      this.store.putSync('winAck', this.winAcknowledged ? 1 : 0);
      // 同步落盘：手表切后台/杀进程很快，异步 flush 可能来不及写盘。
      this.store.flushSync();
    } catch (error) {
      hilog.warn(DOMAIN, TAG, 'Preference save failed: %{public}s', JSON.stringify(error));
    }
  }

  @Builder
  Header() {
    Row() {
      Column({ space: 0 }) {
        Text('2048')
          .fontSize(10.5)
          .fontWeight(FontWeight.Bold)
          .fontColor('#F2B179')
          .letterSpacing(0.4)
        Text('WATCH')
          .fontSize(4.2)
          .fontWeight(FontWeight.Medium)
          .fontColor('#5E6673')
          .letterSpacing(1.2)
      }
      .alignItems(HorizontalAlign.Start)

      Blank()

      this.ScoreStat('本局', this.score, this.scorePulse, false)
      Blank().width(5)
      this.ScoreStat('最佳', this.best, this.bestPulse, this.newRecord)
    }
    .width(98)
    .height(HEADER_HEIGHT)
    .alignItems(VerticalAlign.Center)
  }

  @Builder
  ScoreStat(label: string, value: number, pulse: number, accent: boolean) {
    Column({ space: 0 }) {
      Text(label)
        .fontSize(5.5)
        .fontWeight(FontWeight.Medium)
        .fontColor('#747D8C')
      Text(this.scoreText(value))
        .fontSize(9.2)
        .fontWeight(FontWeight.Bold)
        .fontColor(accent ? '#F2B179' : '#F5F7FA')
        .maxLines(1)
        .scale({ x: pulse, y: pulse })
    }
    .width(27)
    .height(HEADER_HEIGHT)
    .justifyContent(FlexAlign.Center)
    .alignItems(HorizontalAlign.Center)
  }

  @Builder
  Cell(row: number, column: number) {
    Stack() {
      if (this.board[row][column] === 0) {
        Column()
          .width(CELL_SIZE)
          .height(CELL_SIZE)
          .backgroundColor('#1B1D23')
          .borderRadius(6.5)
      } else {
        TileView({ value: this.board[row][column], cellSize: CELL_SIZE })
      }
    }
    .width(CELL_SIZE)
    .height(CELL_SIZE)
  }

  @Builder
  Board() {
    Stack() {
      Column({ space: CELL_GAP }) {
        ForEach([0, 1, 2, 3], (row: number) => {
          Row({ space: CELL_GAP }) {
            ForEach([0, 1, 2, 3], (column: number) => {
              this.Cell(row, column)
            }, (column: number) => `${row}-${column}`)
          }
        }, (row: number) => row.toString())
      }
      .padding(BOARD_PADDING)
    }
    .width(BOARD_SIZE)
    .height(BOARD_SIZE)
    .backgroundColor('#111318')
    .borderRadius(21)
    .border({ width: 1, color: '#252932' })
    .clip(true)
    .scale({ x: this.boardScale, y: this.boardScale })
    .shadow({ radius: 14, color: '#B0000000', offsetY: 6 })
    .gesture(
      PanGesture({ fingers: 1, direction: PanDirection.All, distance: 6 })
        .onActionEnd((event: GestureEvent) => {
          this.handleSwipe(event.offsetX, event.offsetY);
        })
    )
  }

  @Builder
  FooterButton(label: string, enabled: boolean, action: () => void) {
    Row() {
      Text(label)
        .fontSize(7.2)
        .fontWeight(FontWeight.Medium)
        .fontColor(enabled ? '#D7DDE7' : '#626A78')
    }
    .width(34)
    .height(FOOTER_HEIGHT)
    .justifyContent(FlexAlign.Center)
    .backgroundColor(enabled ? '#1A202B' : '#12161E')
    .borderRadius(9)
    .border({ width: 0.5, color: enabled ? '#323A48' : '#1E232C' })
    .opacity(enabled ? 1 : 0.55)
    .stateStyles({
      normal: { .scale({ x: 1, y: 1 }) },
      pressed: { .scale({ x: 0.94, y: 0.94 }) }
    })
    .responseRegion({ x: 0, y: -6, width: '100%', height: 30 })
    .onClick(() => {
      if (enabled) {
        action();
      }
    })
  }

  @Builder
  Footer() {
    Row({ space: 8 }) {
      this.FooterButton('撤销', this.canUndo && !this.busy, () => {
        this.undo();
      })
      this.FooterButton('重开', !this.busy, () => {
        this.requestRestart();
      })
    }
    .width(76)
    .height(FOOTER_HEIGHT)
  }

  @Builder
  DialogButton(label: string, primary: boolean, enabled: boolean, action: () => void) {
    Row() {
      Text(label)
        .fontSize(8.5)
        .fontWeight(primary ? FontWeight.Bold : FontWeight.Medium)
        .fontColor(primary ? '#201207' : '#D5DAE3')
        .maxLines(1)
    }
    .width(56)
    .height(28)
    .justifyContent(FlexAlign.Center)
    .backgroundColor(primary ? '#F2B179' : '#232833')
    .borderRadius(14)
    .border({ width: primary ? 0 : 0.5, color: '#3A4250' })
    .opacity(enabled ? 1 : 0.35)
    .stateStyles({
      normal: { .scale({ x: 1, y: 1 }) },
      pressed: { .scale({ x: 0.94, y: 0.94 }) }
    })
    .onClick(() => {
      if (enabled) {
        action();
      }
    })
  }

  @Builder
  WinOverlay() {
    Text('2048')
      .fontSize(30)
      .fontWeight(FontWeight.Bold)
      .fontColor('#F2B179')
      .letterSpacing(1.2)
    Text('达成')
      .fontSize(8)
      .fontWeight(FontWeight.Medium)
      .fontColor('#C8A176')
      .letterSpacing(5)
      .margin({ top: -2, bottom: 10 })
    Text(this.scoreText(this.score))
      .fontSize(25)
      .fontWeight(FontWeight.Bold)
      .fontColor('#F7F9FC')
      .maxLines(1)
    Text('本局得分')
      .fontSize(6.5)
      .fontColor('#78818F')
      .margin({ top: 1, bottom: 14 })
    Row({ space: 8 }) {
      this.DialogButton('继续', true, true, () => {
        this.continueAfterWin();
      })
      this.DialogButton('重开', false, true, () => {
        this.restart();
      })
    }
  }

  @Builder
  GameOverOverlay() {
    Text('本局结束')
      .fontSize(15)
      .fontWeight(FontWeight.Bold)
      .fontColor('#F7F9FC')
      .margin({ bottom: 2 })
    Text(this.newRecord ? '刷新最佳成绩' : '没有可以移动的方块')
      .fontSize(6.5)
      .fontColor(this.newRecord ? '#F2B179' : '#78818F')
      .margin({ bottom: 8 })
    Text(this.scoreText(this.score))
      .fontSize(25)
      .fontWeight(FontWeight.Bold)
      .fontColor('#F7F9FC')
      .maxLines(1)
    Text('本局得分')
      .fontSize(6.5)
      .fontColor('#78818F')
      .margin({ top: 1, bottom: 14 })
    Row({ space: 8 }) {
      this.DialogButton('再来一局', true, true, () => {
        this.restart();
      })
      this.DialogButton('撤销', false, this.canUndo, () => {
        this.undo();
      })
    }
  }

  @Builder
  RestartOverlay() {
    Text('重新开始？')
      .fontSize(15)
      .fontWeight(FontWeight.Bold)
      .fontColor('#F7F9FC')
      .margin({ bottom: 3 })
    Text('当前进度将被清空')
      .fontSize(6.5)
      .fontColor('#78818F')
      .margin({ bottom: 18 })
    Row({ space: 8 }) {
      this.DialogButton('取消', false, true, () => {
        this.cancelRestart();
      })
      this.DialogButton('开始', true, true, () => {
        this.restart();
      })
    }
  }

  @Builder
  Overlay() {
    Column() {
      Column() {
        if (this.overlayMode === OVERLAY_WIN) {
          this.WinOverlay()
        } else if (this.overlayMode === OVERLAY_GAME_OVER) {
          this.GameOverOverlay()
        } else {
          this.RestartOverlay()
        }
      }
      .width(148)
      .padding({ top: 18, bottom: 14, left: 14, right: 14 })
      .backgroundColor('#151A22')
      .borderRadius(18)
      .border({ width: 0.8, color: '#2A313D' })
      .shadow({ radius: 24, color: '#CC000000', offsetY: 8 })
    }
    .width('100%')
    .height('100%')
    .justifyContent(FlexAlign.Center)
    .alignItems(HorizontalAlign.Center)
    .backgroundColor('#CC03050A')
    .transition(TransitionEffect.OPACITY.animation({ duration: 160, curve: Curve.EaseOut }))
  }

  build() {
    Stack() {
      Stack() {
        Column() {
          this.Header()
          Column().height(3)
          this.Board()
          Column().height(3)
          this.Footer()
        }
        .width(REFERENCE_SIZE)
        .height(REFERENCE_SIZE)
        .padding({ top: 14, bottom: 17 })
        .alignItems(HorizontalAlign.Center)

        if (this.overlayMode !== OVERLAY_NONE) {
          this.Overlay()
        }
      }
      .width(REFERENCE_SIZE)
      .height(REFERENCE_SIZE)
      .scale({ x: this.uiScale, y: this.uiScale })
    }
    .width('100%')
    .height('100%')
    .backgroundColor('#05070B')
    .linearGradient({
      angle: 155,
      colors: [['#111A26', 0], ['#080C13', 0.55], ['#030405', 1]]
    })
    .expandSafeArea([SafeAreaType.SYSTEM], [SafeAreaEdge.TOP, SafeAreaEdge.BOTTOM])
    .onKeyEvent((event: KeyEvent) => {
      if (event.type === KeyType.Down) {
        return this.handleKey(event.keyCode);
      }
      return false;
    })
  }
}
