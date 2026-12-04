import Phaser from 'phaser';
import { COLORS, FONT, SCOPE } from '../config.js';

const C = {
  panel: 0x03080d,
  edge: 0x2b4c55,
  accent: 0x9ff5d6,
  dim: 0x6fa094,
  danger: 0xff5c6b,
  warn: 0xffc857,
  success: 0x5ef2a8,
};
const hex = (n) => '#' + n.toString(16).padStart(6, '0');

/**
 * 自适应 HUD：
 * 竖屏（手机 / 平板竖放）时改为顶部堆叠布局，横屏 / 电脑为四角布局。
 * 所有坐标使用游戏内像素（= CSS 像素 × 设备像素比），根据窗口尺寸计算。
 */
export class Hud {
  constructor(scene, level, view) {
    this.scene = scene;
    this.level = level;
    this.view = view;
    this.layer = scene.add.container(0, 0).setDepth(100);
    this.uiAreas = [];
    this.touchVisible = false;
    this.lastTimer = '';
    this.bulletIcons = [];
    this.onFire = null;
    this.onZoom = null;

    this.portrait = view.cssH > view.cssW * 1.05;
    this.s = Math.max(0.8, Math.min(1.5, view.k * view.dpr * (this.portrait ? 0.92 : 1)));

    this._buildMission();
    this._buildStatus();
    this._buildTimer();
    this._buildBottom();
    this._buildTouch();
    this._buildToast();
  }

  _panel(x, y, w, h, radius = 10) {
    const g = this.scene.add.graphics();
    g.fillStyle(C.panel, 0.66);
    g.fillRoundedRect(x, y, w, h, radius);
    g.lineStyle(1.2, C.edge, 0.9);
    g.strokeRoundedRect(x, y, w, h, radius);
    g.lineStyle(2, C.accent, 0.3);
    const c = 10;
    g.beginPath();
    g.moveTo(x + 2, y + c + 2);
    g.lineTo(x + 2, y + 2);
    g.lineTo(x + c + 2, y + 2);
    g.moveTo(x + w - c - 2, y + h - 2);
    g.lineTo(x + w - 2, y + h - 2);
    g.lineTo(x + w - 2, y + h - c - 2);
    g.strokePath();
    this.layer.add(g);
    return g;
  }

  _text(x, y, str, size, color, opts = {}) {
    const t = this.scene.add.text(x, y, str, {
      fontFamily: FONT,
      fontSize: `${Math.round(size)}px`,
      color,
      fontStyle: opts.bold ? 'bold' : 'normal',
      align: opts.align ?? 'left',
      lineSpacing: opts.lineSpacing ?? 0,
      wordWrap: opts.wrap ? { width: opts.wrap, useAdvancedWrap: true } : undefined,
    });
    t.setOrigin(opts.ox ?? 0, opts.oy ?? 0);
    if (opts.shadow) t.setShadow(0, 2, '#000000', 5, false, true);
    this.layer.add(t);
    return t;
  }

  _buildMission() {
    const s = this.s;
    const v = this.view;
    const m = 14 * s;
    const pw = this.portrait ? v.w - m * 2 : Math.min(360 * s, v.w * 0.34);
    this.missionX = m;
    this.missionY = m;
    const px = this.missionX;
    const py = this.missionY;
    const pad = 14 * s;
    const nameSize = (this.portrait ? 20 : 21) * s;
    const bodySize = 13.5 * s;
    const clueSize = 13 * s;

    const clueCount = this.portrait ? 3 : 3;
    const h = pad * 2 + 12 * s + 8 * s + nameSize + 10 * s + bodySize + 8 * s + clueCount * (clueSize + 7 * s) + 2 * s;
    this.missionH = h;
    this._panel(px, py, pw, h, 12);

    let y = py + pad;
    this._text(px + pad, y, '星际狙击 · 伪装者', 11 * s, hex(C.dim));
    y += 16 * s;
    this._text(px + pad, y, this.level.name, nameSize, hex(C.accent), { bold: true });
    y += nameSize + 8 * s;
    this._text(px + pad, y, `目标：找出 ${this.level.targetCount} 个伪装的外星人`, bodySize, hex(0xd8fff2));
    y += bodySize + 9 * s;
    this.level.clues.forEach((clue, i) => {
      const yy = y + i * (clueSize + 7 * s);
      const dot = this.scene.add.graphics();
      dot.fillStyle(C.success, 0.8);
      dot.fillCircle(px + pad + 4 * s, yy + clueSize * 0.55, 2.6 * s);
      this.layer.add(dot);
      this._text(px + pad + 13 * s, yy, clue, clueSize, hex(0xbfe8dc), {
        wrap: pw - pad * 2 - 14 * s,
      });
    });
  }

  _buildStatus() {
    const s = this.s;
    const v = this.view;
    const m = 14 * s;
    const pw = this.portrait ? v.w - m * 2 : Math.min(232 * s, v.w * 0.23);
    const ph = this.portrait ? 62 * s : 124 * s;
    const px = this.portrait ? m : v.w - m - pw;
    const py = this.portrait ? this.missionY + this.missionH + 8 * s : m;
    this.statusX = px;
    this.statusY = py;
    this.statusW = pw;
    this.statusH = ph;
    this._panel(px, py, pw, ph, 12);

    const pad = 12 * s;
    if (this.portrait) {
      // 一行三列：目标 / 弹药 / 误伤
      const col = pw / 3;
      const tag = 10.5 * s;
      const val = 20 * s;
      this._text(px + pad, py + 8 * s, '目标', tag, hex(C.dim));
      this.targetText = this._text(px + pad, py + 20 * s, `0 / ${this.level.targetCount}`, val, hex(C.accent), { bold: true });

      this._text(px + col + pad * 0.4, py + 8 * s, '弹药', tag, hex(C.dim));
      this.ammoX = px + col + pad * 0.4;
      this.ammoY = py + 24 * s;
      this._buildBullets(this.ammoX, this.ammoY, pw * 0.3, 14 * s);

      this._text(px + col * 2 + pad * 0.4, py + 8 * s, '误伤', tag, hex(C.dim));
      this.injuryText = this._text(px + col * 2 + pad * 0.4, py + 20 * s, `0 / ${this.level.maxCivilianHits}`, val, hex(C.accent), { bold: true });
    } else {
      this._text(px + pad, py + 10 * s, '目标', 11 * s, hex(C.dim));
      this.targetText = this._text(px + pad, py + 24 * s, `0 / ${this.level.targetCount}`, 22 * s, hex(C.accent), { bold: true });
      this._text(px + pad, py + 56 * s, '弹药', 11 * s, hex(C.dim));
      this._buildBullets(px + pad, py + 76 * s, pw - pad * 2 - 20 * s, 18 * s);
      this._text(px + pad, py + 96 * s, '误伤', 11 * s, hex(C.dim));
      this.injuryText = this._text(px + pw - pad, py + 96 * s, `0 / ${this.level.maxCivilianHits}`, 15 * s, hex(C.accent), { bold: true, ox: 1 });
    }
    this.ammoCellW = 0;
  }

  _buildBullets(x, y, width, size) {
    const n = this.level.bullets;
    const step = Math.min(size * 1.5, width / n);
    const g = this.scene.add.graphics();
    this.layer.add(g);
    this.bulletG = g;
    this.bulletPos = { x, y, step, size };
    this.bulletCount = n;
  }

  _bulletDraw(remaining) {
    const { x, y, step, size } = this.bulletPos;
    const g = this.bulletG;
    g.clear();
    for (let i = 0; i < this.bulletCount; i++) {
      const on = i < remaining;
      const bx = x + i * step;
      g.fillStyle(on ? 0xf2e2b0 : 0x2a3238, 1);
      g.fillRoundedRect(bx, y + size * 0.25, size * 0.42, size * 0.85, size * 0.14);
      g.fillStyle(on ? 0xd9a441 : 0x1c2227, 1);
      g.fillRoundedRect(bx, y + size * 0.92, size * 0.42, size * 0.3, size * 0.08);
      if (on) {
        g.fillStyle(0xfff6d8, 0.75);
        g.fillRect(bx + size * 0.1, y + size * 0.32, size * 0.09, size * 0.6);
      }
    }
  }

  _buildTimer() {
    const s = this.s;
    const v = this.view;
    const w = 150 * s;
    const h = 70 * s;
    let x;
    let y;
    if (this.portrait) {
      x = (v.w - w) / 2;
      y = this.statusY + this.statusH + 8 * s;
    } else {
      x = (v.w - w) / 2;
      y = 14 * s;
    }
    this.timerX = x;
    this.timerY = y;
    this.timerW = w;
    this.timerH = h;
    this._panel(x, y, w, h, 12);
    this.timerLabel = this._text(x + w / 2, y + 10 * s, '剩余时间', 10.5 * s, hex(C.dim), { ox: 0.5 });
    this.timerText = this._text(x + w / 2, y + 26 * s, '02:30', 30 * s, hex(C.accent), {
      ox: 0.5, bold: true, shadow: true,
    });
  }

  _buildBottom() {
    const s = this.s;
    const v = this.view;
    const bottom = v.h - 12 * s;
    this.tips = this._text(
      16 * s,
      bottom,
      '移动鼠标瞄准 ｜ 滚轮缩放 ｜ 左键开火',
      12.5 * s,
      hex(C.dim),
      { oy: 1 }
    );
    this.zoomText = this._text(16 * s, bottom - 22 * s, '×1.0', 18 * s, hex(C.accent), {
      oy: 1, bold: true,
    });
    this.scoreText = this._text(16 * s, bottom - 46 * s, '评分 0', 13 * s, hex(0xbfe8dc), {
      oy: 1,
    });
  }

  _buildTouch() {
    this.touchLayer = this.scene.add.container(0, 0).setVisible(false);
    this.layer.add(this.touchLayer);
    const s = this.s;
    const v = this.view;
    const fx = v.w - 88 * s;
    const fy = v.h - 92 * s;
    this.fireR = 52 * s;
    this.firePos = { x: fx, y: fy };

    const ring = this.scene.add.graphics();
    ring.fillStyle(0x1a0d10, 0.5);
    ring.fillCircle(fx, fy, this.fireR);
    ring.lineStyle(2.4 * s, 0xff7b73, 0.85);
    ring.strokeCircle(fx, fy, this.fireR);
    ring.lineStyle(1.2 * s, 0xffb3ad, 0.3);
    ring.strokeCircle(fx, fy, this.fireR * 0.86);
    const cross = this.scene.add.graphics();
    cross.lineStyle(2.4 * s, 0xffdcd6, 0.85);
    const cl = 15 * s;
    cross.beginPath();
    cross.moveTo(fx, fy - cl);
    cross.lineTo(fx, fy - cl * 0.4);
    cross.moveTo(fx, fy + cl * 0.4);
    cross.lineTo(fx, fy + cl);
    cross.moveTo(fx - cl, fy);
    cross.lineTo(fx - cl * 0.4, fy);
    cross.moveTo(fx + cl * 0.4, fy);
    cross.lineTo(fx + cl, fy);
    cross.strokePath();
    const label = this._text(fx, fy + this.fireR * 0.55, '击发', 12.5 * s, '#ffd9d4', { ox: 0.5, oy: 0.5 });
    this.touchLayer.add([ring, cross]);
    this.touchLayer.add(label);

    const mkZoom = (x, y, text) => {
      const g = this.scene.add.graphics();
      g.fillStyle(0x081418, 0.72);
      g.fillCircle(x, y, 28 * s);
      g.lineStyle(1.6 * s, C.accent, 0.6);
      g.strokeCircle(x, y, 28 * s);
      const t = this._text(x, y, text, 22 * s, hex(C.accent), { ox: 0.5, oy: 0.5 });
      this.touchLayer.add(g);
      this.touchLayer.add(t);
      return { x, y, r: 32 * s };
    };
    this.zoomInPos = mkZoom(v.w - 46 * s, v.h - 292 * s, '+');
    this.zoomOutPos = mkZoom(v.w - 46 * s, v.h - 228 * s, '−');
  }

  _buildToast() {
    const s = this.s;
    const v = this.view;
    const w = Math.min(420 * s, v.w - 40 * s);
    this.toastX = v.w / 2;
    this.toastY = this.portrait ? this.timerY + 104 * s : 124 * s;
    this.toastW = w;
    this.toastBg = this.scene.add.graphics().setAlpha(0);
    this.toastBg.fillStyle(0x000000, 0.6);
    this.toastBg.fillRoundedRect(this.toastX - w / 2, this.toastY - 18 * s, w, 36 * s, 8 * s);
    this.toastBg.lineStyle(1, C.edge, 0.8);
    this.toastBg.strokeRoundedRect(this.toastX - w / 2, this.toastY - 18 * s, w, 36 * s, 8 * s);
    this.layer.add(this.toastBg);
    this.toastText = this._text(this.toastX, this.toastY, '', 14 * s, hex(C.warn), { ox: 0.5, oy: 0.5 });
    this.toastText.setAlpha(0);
  }

  /* ------------------------------------------------------------------ */

  setTouchMode(on) {
    this.touchVisible = on;
    this.touchLayer.setVisible(on);
    this.uiAreas = on
      ? [
          { type: 'fire', x: this.firePos.x, y: this.firePos.y, r: this.fireR * 1.15 },
          { type: 'zoomIn', x: this.zoomInPos.x, y: this.zoomInPos.y, r: this.zoomInPos.r },
          { type: 'zoomOut', x: this.zoomOutPos.x, y: this.zoomOutPos.y, r: this.zoomOutPos.r },
        ]
      : [];
    if (this.tips) {
      this.tips.setText(on ? '拖动屏幕瞄准 ｜ 双指缩放 ｜ 点击「击发」开火' : '移动鼠标瞄准 ｜ 滚轮缩放 ｜ 左键开火');
    }
  }

  hitUI(x, y) {
    for (const a of this.uiAreas) {
      if (Phaser.Math.Distance.Between(x, y, a.x, a.y) <= a.r) return a.type;
    }
    return null;
  }

  update(state) {
    const sec = Math.max(0, Math.ceil(state.timeLeft));
    const mm = String(Math.floor(sec / 60)).padStart(2, '0');
    const ss = String(sec % 60).padStart(2, '0');
    const str = `${mm}:${ss}`;
    if (str !== this.lastTimer) {
      this.lastTimer = str;
      this.timerText.setText(str);
      const low = sec <= 15;
      const mid = sec <= 30;
      this.timerText.setColor(low ? hex(C.danger) : mid ? hex(C.warn) : hex(C.accent));
      this.scene.tweens.killTweensOf(this.timerText);
      this.timerText.setScale(1);
      if (low) {
        this.scene.tweens.add({
          targets: this.timerText, scale: 1.07, duration: 240, yoyo: true, repeat: -1,
        });
      }
    }

    this._bulletDraw(state.bullets);
    this.targetText.setText(`${state.found} / ${this.level.targetCount}`);
    this.targetText.setColor(state.found >= this.level.targetCount ? hex(C.success) : hex(C.accent));
    this.injuryText.setText(`${state.civilianHits} / ${this.level.maxCivilianHits}`);
    this.injuryText.setColor(
      state.civilianHits >= this.level.maxCivilianHits ? hex(C.danger) : hex(C.accent)
    );
    this.zoomText.setText(`×${state.zoom.toFixed(1)}`);
    this.scoreText.setText(`评分 ${state.score}`);
  }

  toast(text, color = C.warn, duration = 1500) {
    this.toastText.setText(text).setColor(hex(color));
    this.scene.tweens.killTweensOf([this.toastText, this.toastBg]);
    this.toastText.setAlpha(1);
    this.toastBg.setAlpha(1);
    this.scene.tweens.add({
      targets: [this.toastText, this.toastBg],
      alpha: 0,
      delay: duration,
      duration: 400,
    });
  }

  destroy() {
    this.layer.destroy(true);
  }
}
