import Phaser from 'phaser';
import { PROP_TYPES } from '../world/props.js';

const hash = (str) => {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return Math.abs(h);
};

/**
 * 可被射击的环境物件。
 * 外星人伪装的物件会带上“破绽层”：不该出现的眼睛、鳞片、触须，
 * 以及极缓慢的呼吸起伏——需要放大才能看清。
 */
export class CamouflageProp extends Phaser.GameObjects.Container {
  constructor(scene, cfg, alien) {
    super(scene, cfg.x, cfg.y);
    scene.add.existing(this);

    this.propId = cfg.id;
    this.kind = cfg.kind;
    this.alien = !!alien;
    this.cfg = cfg;
    this.scaleFactor = cfg.scale ?? 1;
    this.setScale(this.scaleFactor);

    const type = PROP_TYPES[cfg.kind];
    if (!type) throw new Error('未知物件类型: ' + cfg.kind);
    this.hit = { ...type.hit };
    this.seed = (hash(cfg.id) % 1000) / 1000;
    this.phase = this.seed * Math.PI * 2;
    this.revealed = false;

    this.art = scene.add.graphics();
    type.draw(this.art, { alien: this.alien, variant: cfg.variant ?? 0 });
    this.add(this.art);

    if (this.alien && type.tells) {
      this.tellG = scene.add.graphics();
      type.tells(this.tellG);
      this.tellG.setAlpha(0.95);
      this.add(this.tellG);

      // 微弱的绿色呼吸光（只有放大后才明显）
      this.aura = scene.add.graphics();
      this.aura.lineStyle(1.2, 0x6ff2b0, 1);
      this.aura.strokeEllipse(0, this.hit.y + this.hit.h * 0.5, this.hit.w * 0.55, this.hit.h * 0.6);
      this.aura.setAlpha(0.06);
      this.addAt(this.aura, 0);
    }
  }

  /** 世界坐标命中判定（真实物件几何） */
  hitTest(wx, wy) {
    if (this.revealed) return false;
    const s = this.scaleFactor;
    const lx = (wx - this.x) / s;
    const ly = (wy - this.y) / s;
    const h = this.hit;
    return lx >= h.x && lx <= h.x + h.w && ly >= h.y && ly <= h.y + h.h;
  }

  /** 命中矩形中心（世界坐标） */
  getCenterWorld() {
    return {
      x: this.x + (this.hit.x + this.hit.w / 2) * this.scaleFactor,
      y: this.y + (this.hit.y + this.hit.h / 2) * this.scaleFactor,
    };
  }

  getHitRectWorld() {
    return {
      x: this.x + this.hit.x * this.scaleFactor,
      y: this.y + this.hit.y * this.scaleFactor,
      w: this.hit.w * this.scaleFactor,
      h: this.hit.h * this.scaleFactor,
    };
  }

  update(dt, t) {
    if (this.revealed) return;
    if (!this.alien) return;
    // 呼吸：树干 / 广告牌极其缓慢地起伏
    const breathe = Math.sin(t * 1.15 + this.phase);
    this.art.scaleY = 1 + breathe * 0.006;
    this.art.scaleX = 1 - breathe * 0.004;
    if (this.tellG) this.tellG.setAlpha(0.82 + 0.18 * (0.5 + 0.5 * Math.sin(t * 2.2 + this.phase)));
    if (this.aura) this.aura.setAlpha(0.04 + 0.05 * (0.5 + 0.5 * Math.sin(t * 1.7 + this.phase)));
  }

  /** 被击中：伪装被撕开 */
  reveal() {
    this.revealed = true;
    const s = this.scene;
    s.tweens.add({
      targets: this.art,
      scaleX: 1.06,
      scaleY: 0.94,
      duration: 180,
      yoyo: true,
      repeat: 2,
    });
    s.tweens.add({
      targets: this.art,
      alpha: 0.55,
      duration: 600,
      delay: 380,
    });
    if (this.tellG) {
      s.tweens.add({
        targets: this.tellG,
        alpha: 0,
        duration: 700,
        delay: 500,
      });
    }
    // 露出的外星人本体（绿色小生物）
    const cre = s.add.graphics();
    cre.fillStyle(0x3fae78, 1);
    cre.fillEllipse(0, -40, 44, 56);
    cre.fillCircle(0, -78, 22);
    cre.fillStyle(0x0b0d10, 1);
    cre.fillEllipse(-8, -82, 9, 11);
    cre.fillEllipse(8, -82, 9, 11);
    cre.lineStyle(3, 0x2f8a5e, 1);
    for (let i = 0; i < 4; i++) {
      cre.beginPath();
      cre.moveTo(-18 + i * 12, -20);
      cre.lineTo(-26 + i * 16, 4);
      cre.strokePath();
    }
    cre.setAlpha(0);
    cre.setScale(0.5);
    this.add(cre);
    s.tweens.add({
      targets: cre,
      alpha: 1,
      scale: 1,
      duration: 260,
      ease: 'Back.easeOut',
    });
    s.tweens.add({
      targets: cre,
      alpha: 0,
      y: 20,
      duration: 700,
      delay: 1200,
    });
  }
}
