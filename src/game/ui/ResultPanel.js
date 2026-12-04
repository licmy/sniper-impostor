import Phaser from 'phaser';
import { COLORS, FONT } from '../config.js';

const hex = (n) => '#' + n.toString(16).padStart(6, '0');

/**
 * 结算面板（成功 / 失败）。按钮采用手动命中，避免不同设备上的输入差异。
 */
export class ResultPanel {
  constructor(scene, view) {
    this.scene = scene;
    this.view = view;
    this.layer = scene.add.container(0, 0).setDepth(300).setVisible(false);
    this.buttons = [];
    this.visible = false;
  }

  show({ success, reason, stats, onRestart }) {
    this.layer.removeAll(true);
    this.buttons = [];
    this.visible = true;
    const s = this.view.s;
    const v = this.view;

    const dim = this.scene.add.graphics();
    dim.fillStyle(0x02060a, 0.82);
    dim.fillRect(0, 0, v.w, v.h);
    this.layer.add(dim);

    const pw = Math.min(v.w - 24 * s, 620 * s);
    const ph = Math.min(v.h - 24 * s, 460 * s);
    const px = (v.w - pw) / 2;
    const py = (v.h - ph) / 2;
    const cx = v.w / 2;

    const panel = this.scene.add.graphics();
    panel.fillStyle(0x061019, 0.98);
    panel.fillRoundedRect(px, py, pw, ph, 16 * s);
    panel.lineStyle(2 * s, success ? 0x2f7d63 : 0x7a2b33, 0.95);
    panel.strokeRoundedRect(px, py, pw, ph, 16 * s);
    panel.lineStyle(1 * s, 0x9ff5d6, 0.15);
    panel.strokeRoundedRect(px + 8 * s, py + 8 * s, pw - 16 * s, ph - 16 * s, 12 * s);
    this.layer.add(panel);

    const bar = this.scene.add.graphics();
    bar.fillStyle(success ? 0x39d69c : 0xff5c6b, 1);
    bar.fillRoundedRect(px + 60 * s, py - 2 * s, pw - 120 * s, 4 * s, 2 * s);
    this.layer.add(bar);

    const title = this.scene.add.text(cx, py + 38 * s, success ? '任务成功' : '任务失败', {
      fontFamily: FONT, fontSize: `${Math.round(38 * s)}px`, fontStyle: 'bold',
      color: success ? hex(COLORS.success) : hex(COLORS.danger),
    }).setOrigin(0.5);
    title.setShadow(0, 0, success ? '#1d7f5b' : '#7a1f28', 18, false, true);
    this.layer.add(title);

    const sub = this.scene.add.text(cx, py + 82 * s, success ? '两只伪装者都被清除，街道恢复平静' : reason, {
      fontFamily: FONT, fontSize: `${Math.round(14 * s)}px`, color: hex(0xa9cfc6),
      align: 'center', wordWrap: { width: pw - 60 * s, useAdvancedWrap: true },
    }).setOrigin(0.5);
    this.layer.add(sub);

    const line = this.scene.add.graphics();
    line.lineStyle(1, 0x2b4c55, 0.9);
    line.beginPath();
    line.moveTo(px + 46 * s, py + 110 * s);
    line.lineTo(px + pw - 46 * s, py + 110 * s);
    line.strokePath();
    this.layer.add(line);

    const rows = [
      ['命中目标', `${stats.found} / ${stats.total}`],
      ['用时', `${stats.elapsed.toFixed(1)} 秒`],
      ['剩余弹药', `${stats.bullets} / ${stats.totalBullets}`],
      ['误伤市民', `${stats.civilianHits} 人`],
      ['任务评分', `${stats.score}`],
      ['历史最佳', `${stats.best}`],
    ];
    const rowSize = 14 * s;
    rows.forEach(([k, val], i) => {
      const y = py + 128 * s + i * 28 * s;
      const kt = this.scene.add.text(px + 70 * s, y, k, {
        fontFamily: FONT, fontSize: `${Math.round(rowSize)}px`, color: hex(0x6fa094),
      });
      const vt = this.scene.add.text(px + pw - 70 * s, y, val, {
        fontFamily: FONT, fontSize: `${Math.round(15 * s)}px`, color: hex(0xe8fff7), fontStyle: 'bold',
      }).setOrigin(1, 0);
      this.layer.add([kt, vt]);
    });

    const bw = Math.min(210 * s, (pw - 110 * s) / 2);
    const bh = 46 * s;
    const by = py + ph - bh - 34 * s;
    if (success) {
      this._button('restart', cx - bw / 2, by, bw, bh, '再来一局', true);
    } else {
      this._button('restart', px + 56 * s, by, bw, bh, '再来一局', true);
      this._button('reveal', px + pw - 56 * s - bw, by, bw, bh, '显示目标位置', false);
    }

    const tip = this.scene.add.text(cx, py + ph - 16 * s, success ? '按 R 键也可以重新开始' : '失败原因：' + (reason ?? ''), {
      fontFamily: FONT, fontSize: `${Math.round(11 * s)}px`, color: hex(0x4f7d74),
      align: 'center', wordWrap: { width: pw - 60 * s, useAdvancedWrap: true },
    }).setOrigin(0.5);
    this.layer.add(tip);

    this.layer.setVisible(true);
    this.layer.setAlpha(0);
    this.scene.tweens.add({ targets: this.layer, alpha: 1, duration: 260 });
  }

  _button(id, x, y, w, h, label, primary) {
    const s = this.view.s;
    const g = this.scene.add.graphics();
    g.fillStyle(primary ? 0x1d5c4a : 0x0d2228, primary ? 0.98 : 0.85);
    g.fillRoundedRect(x, y, w, h, h / 2);
    g.lineStyle(1.8 * s, primary ? 0x7ef0c0 : 0x3a616b, 0.95);
    g.strokeRoundedRect(x, y, w, h, h / 2);
    const t = this.scene.add.text(x + w / 2, y + h / 2, label, {
      fontFamily: FONT, fontSize: `${Math.round(16 * s)}px`,
      color: primary ? '#062018' : hex(0xbfe8dc),
      fontStyle: primary ? 'bold' : 'normal',
    }).setOrigin(0.5);
    this.layer.add([g, t]);
    this.buttons.push({ id, label, x, y, w, h });
  }

  hitButton(x, y) {
    for (const b of this.buttons) {
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id;
    }
    return null;
  }

  hide() {
    this.visible = false;
    this.layer.setVisible(false);
  }

  destroy() {
    this.layer.destroy(true);
  }
}
