import Game2048 from '../../common/Game2048.js';
import Layout from '../../common/Layout.js';
import storage from '@system.storage';
import vibrator from '@system.vibrator';
import device from '@system.device';

var BEST_KEY = 'watch2048_lite_best';
var SAVED_KEY = 'watch2048_lite_saved';
var WIN_ACK_KEY = 'watch2048_lite_win_ack';

var OVERLAY_NONE = 'none';
var OVERLAY_WIN = 'win';
var OVERLAY_OVER = 'over';
var OVERLAY_RESTART = 'restart';

var OVERLAY_DELAY = 320;

function scoreText(value) {
  if (value >= 1000000) {
    return Math.floor(value / 1000000) + 'm';
  }
  if (value >= 10000) {
    return Math.floor(value / 1000) + 'k';
  }
  return String(value);
}

export default {
  data: {
    row0: [],
    row1: [],
    row2: [],
    row3: [],
    score: '0',
    best: '0',
    canUndo: false,
    headerStyle: '',
    brandTitleStyle: '',
    brandSubStyle: '',
    statStyle: '',
    statLabelStyle: '',
    statValueStyle: '',
    boardStyle: '',
    rowStyle: '',
    cellStyle: '',
    footerStyle: '',
    btnStyle: '',
    btnTextStyle: '',
    restartBtnStyle: '',
    restartTextStyle: '',
    panelStyle: '',
    panelTitleStyle: '',
    panelHintStyle: '',
    panelScoreStyle: '',
    panelLabelStyle: '',
    panelActionsStyle: '',
    actionBaseStyle: '',
    actionTextBaseStyle: '',
    undoBtnStyle: 'background-color: #12161E; border-color: #1E232C; opacity: 0.55;',
    undoTextStyle: 'color: #626A78;',
    bestStyle: 'color: #F5F7FA;',
    overlay: OVERLAY_NONE,
    overlayVisible: false,
    overlayTitle: '',
    overlayHint: '',
    overlayScore: '0',
    showScore: false,
    primaryLabel: '',
    secondaryLabel: '',
    primaryStyle: 'background-color: #F2B179; border-color: #F2B179;',
    primaryTextStyle: 'color: #201207;',
    secondaryStyle: 'background-color: #232833; border-color: #3A4250;',
    secondaryTextStyle: 'color: #D5DAE3;',
    secondaryDisabled: false
  },

  onInit: function () {
    this.game = new Game2048();
    this.bestValue = 0;
    this.winAck = false;
    this.newRecord = false;
    this.busy = false;
    this.pendingTimer = -1;
    // 先按标准布局渲染，拿到屏幕信息后再决定是否切紧凑布局。
    this.metrics = Layout.metricsFor(false);
    this.applyMetrics();
    this.refresh();
    this.detectScreen();
    this.restore();
  },

  /**
   * 把当前尺寸落成内联 style。
   * Lite HML 不支持 class 数据绑定，宽高和字号只能这样下发。
   */
  applyMetrics: function () {
    var m = this.metrics;
    var rowW = m.board - m.boardPadding * 2;
    var rowH = m.cell + m.cellMargin * 2;
    var panelContentW = m.panelW - m.panelPad * 2;

    this.headerStyle = 'width: ' + m.headerW + 'px; height: ' + m.headerH + 'px; margin-bottom: ' + m.gap + 'px;';
    this.brandTitleStyle = 'font-size: ' + m.brandTitle + 'px;';
    this.brandSubStyle = 'font-size: ' + m.brandSub + 'px;';
    this.statStyle = 'width: ' + m.statW + 'px;';
    this.statLabelStyle = 'font-size: ' + m.statLabel + 'px;';
    this.statValueStyle = 'width: ' + m.statW + 'px; font-size: ' + m.statValue + 'px;';

    this.boardStyle = 'width: ' + m.board + 'px; height: ' + m.board + 'px; padding: ' + m.boardPadding
      + 'px; border-radius: ' + m.boardRadius + 'px; margin-bottom: ' + m.gap + 'px;';
    this.rowStyle = 'width: ' + rowW + 'px; height: ' + rowH + 'px;';
    this.cellStyle = 'width: ' + m.cell + 'px; height: ' + m.cell + 'px; margin: ' + m.cellMargin
      + 'px; border-radius: ' + m.cellRadius + 'px;';

    this.footerStyle = 'width: ' + m.footerW + 'px; height: ' + m.footerH + 'px; margin-top: ' + m.gap + 'px;';
    this.btnStyle = 'width: ' + m.btnW + 'px; height: ' + m.btnH + 'px; border-radius: ' + m.btnRadius + 'px;';
    this.btnTextStyle = 'font-size: ' + m.btnFont + 'px;';
    this.restartBtnStyle = this.btnStyle + ' background-color: #1A202B; border-color: #323A48;';
    this.restartTextStyle = this.btnTextStyle + ' color: #D7DDE7;';

    this.panelStyle = 'width: ' + m.panelW + 'px; padding: ' + m.panelPad
      + 'px; border-radius: ' + m.panelRadius + 'px;';
    this.panelTitleStyle = 'width: ' + panelContentW + 'px; font-size: ' + m.titleFont + 'px;';
    this.panelHintStyle = 'width: ' + panelContentW + 'px; font-size: ' + m.hintFont + 'px;';
    this.panelScoreStyle = 'width: ' + panelContentW + 'px; font-size: ' + m.scoreFont + 'px;';
    this.panelLabelStyle = 'width: ' + panelContentW + 'px; font-size: ' + m.labelFont + 'px;';
    this.panelActionsStyle = 'width: ' + panelContentW + 'px;';

    this.actionBaseStyle = 'width: ' + m.actionW + 'px; height: ' + m.actionH
      + 'px; border-radius: ' + m.actionRadius + 'px;';
    this.actionTextBaseStyle = 'font-size: ' + m.actionFont + 'px;';
  },

  /**
   * 运行时读一次屏幕信息：高度小于 400px 用紧凑布局。
   * Fit 2 是 456x280，Fit 3 是 480x408，圆表 454/466 都走标准布局。
   */
  detectScreen: function () {
    var self = this;
    try {
      device.getInfo({
        success: function (data) {
          var width = Number(data.windowWidth);
          var height = Number(data.windowHeight);
          if (isFinite(width) && isFinite(height) && width > 0 && height > 0) {
            self.metrics = Layout.metricsFor(height < 400);
            self.applyMetrics();
            self.refresh();
            // 如果弹窗已经显示，按新尺寸重绘一次，避免按钮宽度溢出。
            if (self.overlay !== OVERLAY_NONE) {
              self.showOverlay(self.overlay);
            }
          }
        },
        fail: function () {
        }
      });
    } catch (e) {
    }
  },

  onHide: function () {
    this.clearPending();
    this.saveState();
  },

  onDestroy: function () {
    this.clearPending();
    this.saveState();
  },

  /**
   * 读档顺序固定：最佳分 -> 胜利确认 -> 当前棋盘。
   * 避免三个异步回调互相覆盖 UI。
   */
  restore: function () {
    var self = this;
    try {
      storage.get({
        key: BEST_KEY,
        default: '0',
        success: function (data) {
          var best = parseInt(data, 10);
          if (isFinite(best) && best > 0) {
            self.bestValue = best;
          }
          self.loadWinAck();
        },
        fail: function () {
          self.loadWinAck();
        }
      });
    } catch (e) {
      this.loadWinAck();
    }
  },

  loadWinAck: function () {
    var self = this;
    try {
      storage.get({
        key: WIN_ACK_KEY,
        default: '0',
        success: function (data) {
          self.winAck = data === '1';
          self.loadSaved();
        },
        fail: function () {
          self.loadSaved();
        }
      });
    } catch (e) {
      this.loadSaved();
    }
  },

  loadSaved: function () {
    var self = this;
    try {
      storage.get({
        key: SAVED_KEY,
        default: '',
        success: function (data) {
          if (data && data.length > 0) {
            var restored = Game2048.deserialize(data);
            // 全空存档没有继续价值，直接保留刚开的新局。
            if (restored && restored.emptyCellCount() < 16) {
              self.game = restored;
            }
          }
          self.finishRestore();
        },
        fail: function () {
          self.finishRestore();
        }
      });
    } catch (e) {
      this.finishRestore();
    }
  },

  finishRestore: function () {
    this.refresh();
    var mode = this.endOverlayMode(false);
    if (mode !== OVERLAY_NONE) {
      this.showOverlay(mode);
    }
  },

  /**
   * 把棋盘拆成四行，交给 HML 的 for 循环渲染。
   * 颜色和字号都预先拼成内联 style，避免 HML 里写复杂表达式。
   */
  refresh: function () {
    var metrics = this.metrics;
    var rows = [[], [], [], []];
    for (var r = 0; r < 4; r++) {
      for (var c = 0; c < 4; c++) {
        var value = this.game.board[r][c];
        rows[r].push({
          value: value,
          text: value > 0 ? String(value) : '',
          tileStyle: Layout.tileStyle(value, metrics),
          textStyle: Layout.textStyle(value, metrics)
        });
      }
    }

    // 固定四行，HML 用四个 for 分别渲染，避免依赖 flex-wrap 和嵌套循环。
    this.row0 = rows[0];
    this.row1 = rows[1];
    this.row2 = rows[2];
    this.row3 = rows[3];
    this.score = scoreText(this.game.score);
    this.best = scoreText(this.bestValue);
    this.canUndo = this.game.canUndo();
    this.newRecord = this.bestValue > 0 && this.game.score >= this.bestValue;

    this.bestStyle = this.statValueStyle + (this.newRecord ? ' color: #F2B179;' : ' color: #F5F7FA;');
    this.undoBtnStyle = this.btnStyle + (this.canUndo
      ? ' background-color: #1A202B; border-color: #323A48;'
      : ' background-color: #12161E; border-color: #1E232C; opacity: 0.55;');
    this.undoTextStyle = this.btnTextStyle + (this.canUndo ? ' color: #D7DDE7;' : ' color: #626A78;');
    this.restartBtnStyle = this.btnStyle + ' background-color: #1A202B; border-color: #323A48;';
    this.restartTextStyle = this.btnTextStyle + ' color: #D7DDE7;';
  },

  onSwipe: function (e) {
    if (!e || !e.direction) {
      return;
    }
    if (e.direction === 'left') {
      this.applyMove(Game2048.DIRECTION.LEFT);
    } else if (e.direction === 'right') {
      this.applyMove(Game2048.DIRECTION.RIGHT);
    } else if (e.direction === 'up') {
      this.applyMove(Game2048.DIRECTION.UP);
    } else if (e.direction === 'down') {
      this.applyMove(Game2048.DIRECTION.DOWN);
    }
  },

  applyMove: function (direction) {
    if (this.overlay !== OVERLAY_NONE || this.busy) {
      return;
    }

    var wonBefore = this.game.hasWon();
    var result = this.game.move(direction);
    if (!result.moved) {
      return;
    }

    var isNewBest = this.game.score > this.bestValue;
    if (isNewBest) {
      this.bestValue = this.game.score;
    }

    this.refresh();
    if (result.mergedCount > 0) {
      this.shortVibrate();
    }
    if (isNewBest) {
      this.saveBest();
    }
    this.saveState();

    var mode = this.endOverlayMode(wonBefore);
    if (mode !== OVERLAY_NONE) {
      this.busy = true;
      this.scheduleOverlay(mode);
    }
  },

  /**
   * 未确认的胜利优先于失败；都成立时先弹胜利，继续后再弹结束。
   */
  endOverlayMode: function (wonBefore) {
    if (!wonBefore && this.game.hasWon() && !this.winAck) {
      return OVERLAY_WIN;
    }
    if (this.game.isGameOver()) {
      return OVERLAY_OVER;
    }
    return OVERLAY_NONE;
  },

  scheduleOverlay: function (mode) {
    var self = this;
    this.clearPending();
    this.pendingTimer = setTimeout(function () {
      self.pendingTimer = -1;
      self.busy = false;
      self.showOverlay(mode);
      self.longVibrate();
    }, OVERLAY_DELAY);
  },

  clearPending: function () {
    if (this.pendingTimer !== -1) {
      clearTimeout(this.pendingTimer);
      this.pendingTimer = -1;
    }
  },

  showOverlay: function (mode) {
    this.overlay = mode;
    this.overlayVisible = mode !== OVERLAY_NONE;

    if (mode === OVERLAY_WIN) {
      this.overlayTitle = '2048 达成';
      this.overlayHint = '可以继续挑战更高分';
      this.overlayScore = scoreText(this.game.score);
      this.showScore = true;
      this.primaryLabel = '继续';
      this.secondaryLabel = '重开';
      this.primaryStyle = this.actionBaseStyle + ' background-color: #F2B179; border-color: #F2B179;';
      this.primaryTextStyle = this.actionTextBaseStyle + ' color: #201207;';
      this.secondaryStyle = this.actionBaseStyle + ' background-color: #232833; border-color: #3A4250;';
      this.secondaryTextStyle = this.actionTextBaseStyle + ' color: #D5DAE3;';
      this.secondaryDisabled = false;
    } else if (mode === OVERLAY_OVER) {
      this.overlayTitle = '本局结束';
      this.overlayHint = this.newRecord ? '刷新最佳成绩' : '没有可以移动的方块';
      this.overlayScore = scoreText(this.game.score);
      this.showScore = true;
      this.primaryLabel = '再来一局';
      this.secondaryLabel = '撤销';
      this.primaryStyle = this.actionBaseStyle + ' background-color: #F2B179; border-color: #F2B179;';
      this.primaryTextStyle = this.actionTextBaseStyle + ' color: #201207;';
      this.secondaryDisabled = !this.canUndo;
      this.secondaryStyle = this.actionBaseStyle + (this.secondaryDisabled
        ? ' background-color: #232833; border-color: #3A4250; opacity: 0.35;'
        : ' background-color: #232833; border-color: #3A4250;');
      this.secondaryTextStyle = this.actionTextBaseStyle + (this.secondaryDisabled
        ? ' color: #626A78;'
        : ' color: #D5DAE3;');
    } else if (mode === OVERLAY_RESTART) {
      this.overlayTitle = '重新开始？';
      this.overlayHint = '当前进度将被清空';
      this.overlayScore = '';
      this.showScore = false;
      this.primaryLabel = '开始';
      this.secondaryLabel = '取消';
      this.primaryStyle = this.actionBaseStyle + ' background-color: #F2B179; border-color: #F2B179;';
      this.primaryTextStyle = this.actionTextBaseStyle + ' color: #201207;';
      this.secondaryStyle = this.actionBaseStyle + ' background-color: #232833; border-color: #3A4250;';
      this.secondaryTextStyle = this.actionTextBaseStyle + ' color: #D5DAE3;';
      this.secondaryDisabled = false;
    } else {
      this.overlay = OVERLAY_NONE;
    }
  },

  onPrimary: function () {
    if (this.overlay === OVERLAY_WIN) {
      this.continueAfterWin();
    } else if (this.overlay === OVERLAY_OVER || this.overlay === OVERLAY_RESTART) {
      this.restart();
    }
  },

  onSecondary: function () {
    if (this.secondaryDisabled) {
      return;
    }
    if (this.overlay === OVERLAY_WIN) {
      this.restart();
    } else if (this.overlay === OVERLAY_OVER) {
      this.undo();
    } else if (this.overlay === OVERLAY_RESTART) {
      this.showOverlay(OVERLAY_NONE);
    }
  },

  onUndo: function () {
    if (!this.canUndo || this.busy || this.overlay !== OVERLAY_NONE) {
      return;
    }
    this.undo();
  },

  onRestartRequest: function () {
    if (this.busy) {
      return;
    }
    this.showOverlay(OVERLAY_RESTART);
  },

  undo: function () {
    if (this.busy) {
      return;
    }
    if (!this.game.undo()) {
      return;
    }
    this.clearPending();
    this.showOverlay(OVERLAY_NONE);
    this.refresh();
    this.saveState();
  },

  restart: function () {
    this.clearPending();
    this.busy = false;
    this.winAck = false;
    this.newRecord = false;
    this.game.newGame();
    this.refresh();
    this.showOverlay(OVERLAY_NONE);
    this.saveWinAck();
    this.saveState();
  },

  continueAfterWin: function () {
    this.winAck = true;
    this.saveWinAck();
    this.showOverlay(OVERLAY_NONE);
    if (this.game.isGameOver()) {
      this.busy = true;
      this.scheduleOverlay(OVERLAY_OVER);
    }
  },

  saveBest: function () {
    try {
      storage.set({ key: BEST_KEY, value: String(this.bestValue) });
    } catch (e) {
    }
  },

  saveState: function () {
    try {
      storage.set({ key: SAVED_KEY, value: this.game.serialize() });
    } catch (e) {
    }
  },

  saveWinAck: function () {
    try {
      storage.set({ key: WIN_ACK_KEY, value: this.winAck ? '1' : '0' });
    } catch (e) {
    }
  },

  shortVibrate: function () {
    this.vibrate('short');
  },

  longVibrate: function () {
    this.vibrate('long');
  },

  vibrate: function (mode) {
    try {
      vibrator.vibrate({ mode: mode });
    } catch (e) {
    }
  }
};
