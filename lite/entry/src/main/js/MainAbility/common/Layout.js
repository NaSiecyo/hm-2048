/**
 * 布局尺寸与方块样式。
 *
 * 单独成模块，好处有两个：
 * 1. index.js 只关心玩法，尺寸计算不混在页面逻辑里；
 * 2. 可以用 Node 直接跑尺寸断言，不用启动 Lite 运行时。
 *
 * Lite HML 的 class 不支持数据绑定，所以宽高、字号、圆角最终都由
 * 这里算好，再拼成内联 style 字符串。
 */

var TILE_COLORS = {
  2: '#EEE4DA',
  4: '#EDE0C8',
  8: '#F2B179',
  16: '#F59563',
  32: '#F67C5F',
  64: '#F65E3B',
  128: '#EDCF72',
  256: '#EDCC61',
  512: '#EDC850',
  1024: '#EDC53F',
  2048: '#EDC22E'
};
var SUPER_COLOR = '#3C3A32';
var DARK_TEXT = '#3B342B';
var LIGHT_TEXT = '#FFF9F0';

/**
 * 两套尺寸：
 * - normal：454/466 圆表、480x408 方表（Fit 3）
 * - compact：456x280 的 Fit 2，以及 360/390 这类矮屏
 */
function metricsFor(compact) {
  if (compact) {
    return {
      board: 204,
      boardPadding: 2,
      boardRadius: 16,
      cell: 46,
      cellMargin: 2,
      cellRadius: 6,
      tileRadius: 6,
      headerW: 300,
      headerH: 30,
      brandTitle: 14,
      brandSub: 6,
      statW: 48,
      statLabel: 7,
      statValue: 12,
      footerW: 300,
      footerH: 30,
      btnW: 142,
      btnH: 26,
      btnFont: 12,
      btnRadius: 13,
      panelW: 260,
      panelPad: 14,
      panelRadius: 26,
      titleFont: 18,
      hintFont: 10,
      scoreFont: 26,
      labelFont: 9,
      actionW: 108,
      actionH: 34,
      actionFont: 12,
      actionRadius: 17,
      gap: 4
    };
  }
  return {
    board: 286,
    boardPadding: 3,
    boardRadius: 22,
    cell: 64,
    cellMargin: 3,
    cellRadius: 9,
    tileRadius: 9,
    headerW: 220,
    headerH: 44,
    brandTitle: 20,
    brandSub: 8,
    statW: 62,
    statLabel: 9,
    statValue: 17,
    footerW: 220,
    footerH: 44,
    btnW: 104,
    btnH: 38,
    btnFont: 15,
    btnRadius: 19,
    panelW: 300,
    panelPad: 22,
    panelRadius: 38,
    titleFont: 27,
    hintFont: 12,
    scoreFont: 38,
    labelFont: 11,
    actionW: 124,
    actionH: 44,
    actionFont: 15,
    actionRadius: 22,
    gap: 8
  };
}

/**
 * 内容总高：顶栏 + 间距 + 棋盘 + 间距 + 底栏。
 * 用来确认紧凑布局能否塞进 280px 的 Fit 2。
 */
function contentHeight(metrics) {
  return metrics.headerH + metrics.gap * 2 + metrics.board + metrics.footerH;
}

/**
 * 棋盘一行能放下的宽度：4 个格子加上各自的左右 margin。
 * 必须等于棋盘去掉 padding 后的内容宽度，否则会换行或留缝。
 */
function rowWidth(metrics) {
  return (metrics.cell + metrics.cellMargin * 2) * 4;
}

function boardContentWidth(metrics) {
  return metrics.board - metrics.boardPadding * 2;
}

function tileStyle(value, metrics) {
  var color = TILE_COLORS[value];
  if (!color) {
    color = SUPER_COLOR;
  }
  return 'background-color: ' + color + '; width: ' + metrics.cell + 'px; height: '
    + metrics.cell + 'px; border-radius: ' + metrics.tileRadius + 'px;';
}

function textStyle(value, metrics) {
  var cell = metrics.cell;
  var size;
  if (value >= 10000) {
    size = Math.round(cell * 0.19);
  } else if (value >= 1000) {
    size = Math.round(cell * 0.235);
  } else if (value >= 100) {
    size = Math.round(cell * 0.30);
  } else if (value >= 10) {
    size = Math.round(cell * 0.36);
  } else {
    size = Math.round(cell * 0.41);
  }
  var color = value <= 4 ? DARK_TEXT : LIGHT_TEXT;
  return 'width: ' + metrics.cell + 'px; color: ' + color + '; font-size: ' + size + 'px;';
}

export default {
  metricsFor: metricsFor,
  contentHeight: contentHeight,
  rowWidth: rowWidth,
  boardContentWidth: boardContentWidth,
  tileStyle: tileStyle,
  textStyle: textStyle
};
