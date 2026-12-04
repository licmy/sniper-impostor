import Phaser from 'phaser';
import { COLORS, FONT } from '../config.js';

const hex = (n) => '#' + n.toString(16).padStart(6, '0');

/**
 * 开场简报：先让玩家看完整场景（全景模式），了解目标与观察要点后再进入狙击镜。
 * 整个屏幕都可以点击开始，避免小屏按钮难按。
 */
export class IntroPanel {
  constructor(scene, level, view) {
    this.scene = scene;
    this.view = view;
    this.layer = scene.add.container(0, 0).setDepth(200);
    const s = view.s;
    const v = view;
    const w = Math.min(v.w - 28 * s, 660 * s);
    const h = Math.min(v.h - 28 * s, (view.cssH > view.cssW * 1.05 ? 500 : 540) * s);
    const x = (v.w - w) / 2;
    const y = (v.h - h) / 2;
    this.rect = { x, y, w, h };

    const dim = scene.add.graphics();
    dim.fillStyle(0x02060a, 0.62);
    dim.fillRect(0, 0, v.w, v.h);
    this.layer.add(dim);

    const p = scene.add.graphics();
    p.fillStyle(0x061019, 0.96);
    p.fillRoundedRect(x, y, w, h, 16 * s);
    p.lineStyle(2 * s, 0x2f7d63, 0.95);
    p.strokeRoundedRect(x, y, w, h, 16 * s);
    p.lineStyle(1 * s, 0x9ff5d6, 0.15);
    p.strokeRoundedRect(x + 8 * s, y + 8 * s, w - 16 * s, h - 16 * s, 12 * s);
    this.layer.add(p);

    const cx = x + w / 2;
    const pad = 30 * s;
    let cy = y + 32 * s;
    const text = (str, size, color, opts = {}) => {
      const t = scene.add.text(cx, cy, str, {
        fontFamily: FONT,
        fontSize: `${Math.round(size)}px`,
        color,
        align: opts.align ?? 'center',
        wordWrap: { width: w - pad * 2, useAdvancedWrap: true },
        lineSpacing: opts.lineSpacing ?? 0,
        fontStyle: opts.bold ? 'bold' : 'normal',
      }).setOrigin(opts.ox ?? 0.5, opts.oy ?? 0);
      this.layer.add(t);
      return t;
    };

    text('星际狙击 · 伪装者', 12 * s, hex(COLORS.hudDim));
    cy += 24 * s;
    text(level.name, 30 * s, hex(COLORS.success), { bold: true, shadow: true });
    cy += 46 * s;
    text(level.brief, 15 * s, hex(0xd8fff2), { lineSpacing: 6 * s });
    cy += 66 * s;

    const listX = x + pad + 4 * s;
    const listT = scene.add.text(listX, cy, '观察要点', {
      fontFamily: FONT, fontSize: `${Math.round(13 * s)}px`, color: hex(COLORS.hudDim),
    });
    this.layer.add(listT);
    cy += 24 * s;
    level.clues.forEach((clue) => {
      const t = scene.add.text(listX, cy, '· ' + clue, {
        fontFamily: FONT, fontSize: `${Math.round(14 * s)}px`, color: hex(0xbfe8dc),
        wordWrap: { width: w - pad * 2, useAdvancedWrap: true },
      });
      this.layer.add(t);
      cy += 26 * s;
    });

    cy += 10 * s;
    text(`限时 ${level.timeLimit} 秒 ｜ 子弹 ${level.bullets} 发 ｜ 目标 ${level.targetCount} 个`, 13 * s, hex(0x9fc8bd));
    cy += 26 * s;
    text(level.tip, 11.5 * s, hex(0x5d9184), { lineSpacing: 4 * s });
    cy += 34 * s;

    // 开始按钮
    const bw = Math.min(260 * s, w - 60 * s);
    const bh = 52 * s;
    const bx = cx - bw / 2;
    const by = Math.min(cy, y + h - bh - 26 * s);
    const btn = scene.add.graphics();
    btn.fillStyle(0x1d5c4a, 0.98);
    btn.fillRoundedRect(bx, by, bw, bh, bh / 2);
    btn.lineStyle(2 * s, 0x7ef0c0, 0.95);
    btn.strokeRoundedRect(bx, by, bw, bh, bh / 2);
    this.layer.add(btn);
    const bt = scene.add.text(cx, by + bh / 2, '开始狙击', {
      fontFamily: FONT, fontSize: `${Math.round(19 * s)}px`, color: '#062018', fontStyle: 'bold',
    }).setOrigin(0.5);
    this.layer.add(bt);
    this.startBtn = { x: bx, y: by, w: bw, h: bh };

    const tip = scene.add.text(cx, by + bh + 14 * s, '也可以直接点击屏幕任意位置开始', {
      fontFamily: FONT, fontSize: `${Math.round(11 * s)}px`, color: hex(0x4f7d74),
    }).setOrigin(0.5);
    this.layer.add(tip);

    this.layer.setAlpha(0);
    // 先让玩家看清完整场景，再淡入简报面板
    scene.tweens.add({ targets: this.layer, alpha: 1, duration: 420, delay: 1300 });
  }

  hitStart(x, y) {
    return true; // 全屏可点
  }

  destroy() {
    this.layer.destroy(true);
  }
}
