/**
 * 全局配置。
 *
 * 世界使用固定设计尺寸（1600x1000），以世界坐标绘制；
 * 屏幕使用动态尺寸（随窗口变化，按设备像素比渲染），以保证
 * 手机竖屏、手机横屏、平板、电脑都能自适应。
 */
export const WORLD = { width: 1600, height: 1000 };

/** 设备像素比：上限 2，避免低端设备填充率过高 */
export const DPR = Math.min(Math.max(window.devicePixelRatio || 1, 1), 2);

export const SCOPE = {
  minZoom: 1,
  maxZoom: 4.2,
  step: 0.35,
  edgeZone: 90,
  edgeSpeed: 760,
  smoothing: 10,
  radiusRatio: 0.42,
  radiusMin: 130,
  radiusMax: 520,
};

export const COLORS = {
  bg: 0x05080e,
  hud: 0x9ff5d6,
  hudDim: 0x5d9184,
  hudLine: 0x2a4a52,
  danger: 0xff5c6b,
  warn: 0xffc857,
  success: 0x5ef2a8,
  panel: 0x061019,
  text: 0xe8fff7,
};

export const FONT =
  '"Microsoft YaHei","PingFang SC","Noto Sans SC","Hiragino Sans GB",sans-serif';

/** 命中部位显示 */
export const KIND_LABEL = {
  tree: '行道树',
  billboard: '广告牌',
  wallboard: '墙面海报',
  lamp: '路灯',
  bin: '垃圾桶',
  bench: '长椅',
  bush: '灌木',
  planter: '花箱',
  hydrant: '消防栓',
  mailbox: '邮筒',
  statue: '雕塑',
  newsstand: '报刊亭',
  busstop: '公交站',
  bike: '自行车',
  car: '汽车',
  civilian: '市民',
};
