import Phaser from 'phaser';
import { DPR } from './game/config.js';
import { GameScene } from './game/scenes/GameScene.js';

// 以「CSS 像素 × 设备像素比」作为游戏内部分辨率：
// 画布按窗口等比铺满屏幕，UI 与场景都能根据宽高自适应，同时在高分屏上保持清晰。
const cssW = window.innerWidth;
const cssH = window.innerHeight;

const config = {
  type: Phaser.AUTO,
  parent: 'game-root',
  width: Math.round(cssW * DPR),
  height: Math.round(cssH * DPR),
  backgroundColor: '#05080e',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  render: {
    antialias: true,
    roundPixels: false,
    powerPreference: 'high-performance',
  },
  input: {
    activePointers: 3,
  },
  scene: [GameScene],
};

const game = new Phaser.Game(config);
window.__SNIPER_GAME__ = game;

game.events.on('contextlost', () => {
  console.warn('[sniper] WebGL context lost');
});
