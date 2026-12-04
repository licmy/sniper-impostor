import Phaser from 'phaser';

const OUTLINE = 0x1b2430;
const SKIN_SHADE = -0.14;

/** 颜色明暗调整，amt 为正变亮、为负变暗 */
export function shade(color, amt) {
  const r = (color >> 16) & 0xff;
  const g = (color >> 8) & 0xff;
  const b = color & 0xff;
  const f = (v) =>
    Math.max(
      0,
      Math.min(255, Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt)))
    );
  return (f(r) << 16) | (f(g) << 8) | f(b);
}

/**
 * 市民 / 外星人。
 * 坐标原点在“双脚中心”，局部坐标向上为负。
 * 命中盒基于真实人物坐标（头部圆 + 躯干矩形 + 腿部矩形）。
 */
export class Citizen extends Phaser.GameObjects.Container {
  constructor(scene, cfg, { isAlien = false } = {}) {
    super(scene, cfg.x, cfg.y);
    scene.add.existing(this);

    this.cfg = cfg;
    this.citizenId = cfg.id;
    this.displayName = cfg.name;
    this.isAlien = isAlien;
    this.baseScale = cfg.scale ?? 1;
    this.dir = cfg.dir ?? 1;
    this.speed = cfg.speed ?? 15;
    this.patrol = cfg.patrol ?? [cfg.x - 40, cfg.x + 40];
    this.minX = this.patrol[0];
    this.maxX = this.patrol[1];
    this.phase = cfg.phase ?? Math.random() * Math.PI * 2;
    this.animT = this.phase;
    this.wait = 0;
    this.state = 'walk';
    this.look = cfg.look;
    this._headBob = 0;

    this.setScale(this.dir * this.baseScale, this.baseScale);

    // 地面阴影（不随身体起伏）
    this.shadow = scene.add.graphics();
    this.shadow.fillStyle(0x04070b, 0.22);
    this.shadow.fillEllipse(0, 0, 34, 9);
    this.add(this.shadow);

    // 身体骨架（整体上下起伏）
    this.rig = scene.add.container(0, 0);
    this.add(this.rig);

    this._buildBody();
    this._buildAlienTells();

    this.headTop = -95;
  }

  /* ------------------------------------------------------------------ */
  /* 绘制                                                                */
  /* ------------------------------------------------------------------ */

  _buildBody() {
    const look = this.look;
    const scene = this.scene;

    // 背包 / 大衣下摆等需要画在身体后面的元素
    if (look.accessory === 'backpack') {
      const bg = scene.add.graphics();
      bg.fillStyle(look.accColor ?? 0x3a4a60, 1);
      bg.fillRoundedRect(-21, -62, 16, 34, 7);
      bg.lineStyle(1.4, OUTLINE, 0.4);
      bg.strokeRoundedRect(-21, -62, 16, 34, 7);
      bg.fillStyle(0xffffff, 0.12);
      bg.fillRoundedRect(-19, -58, 4, 20, 2);
      this.rig.add(bg);
    }

    // 后腿
    this.legBack = scene.add.container(-4, -32);
    this._buildLeg(this.legBack, shade(look.bottom, -0.16));
    this.rig.add(this.legBack);

    // 后臂
    this.armBack = scene.add.container(-12, -58);
    this._buildArm(this.armBack, shade(look.top, -0.16), look.skin);
    this.rig.add(this.armBack);

    // 前腿
    this.legFront = scene.add.container(4, -32);
    this._buildLeg(this.legFront, look.bottom);
    this.rig.add(this.legFront);

    // 躯干
    this.torso = scene.add.graphics();
    this._buildTorso(this.torso, look);
    this.rig.add(this.torso);

    // 前臂
    this.armFront = scene.add.container(12, -58);
    this._buildArm(this.armFront, look.top, look.skin);
    this.rig.add(this.armFront);

    // 头部
    this.head = scene.add.container(0, -79);
    this._buildHead(this.head, look);
    this.rig.add(this.head);
  }

  _buildLeg(container, color) {
    const g = this.scene.add.graphics();
    g.fillStyle(color, 1);
    g.fillRoundedRect(-5, 0, 10, 28, 4);
    g.lineStyle(1.3, OUTLINE, 0.35);
    g.strokeRoundedRect(-5, 0, 10, 28, 4);
    // 鞋
    g.fillStyle(this.look.shoes ?? 0x222222, 1);
    g.fillRoundedRect(-6, 25, 16, 7, 3);
    g.lineStyle(1.3, OUTLINE, 0.4);
    g.strokeRoundedRect(-6, 25, 16, 7, 3);
    g.fillStyle(0xffffff, 0.18);
    g.fillRect(-4, 27, 9, 1.4);
    container.add(g);
  }

  _buildArm(container, color, skin) {
    const g = this.scene.add.graphics();
    g.fillStyle(color, 1);
    g.fillRoundedRect(-4.2, 0, 8.4, 21, 4);
    g.lineStyle(1.3, OUTLINE, 0.32);
    g.strokeRoundedRect(-4.2, 0, 8.4, 21, 4);
    // 手
    g.fillStyle(skin, 1);
    g.fillCircle(0, 23, 4.2);
    g.lineStyle(1.2, shade(skin, SKIN_SHADE), 0.8);
    g.strokeCircle(0, 23, 4.2);
    container.add(g);
  }

  _buildTorso(g, look) {
    const top = look.top;
    const style = look.topStyle ?? 'tee';
    const bottom = look.bottom;
    const shoulderY = -60;

    // 脖子
    g.fillStyle(look.skin, 1);
    g.fillRoundedRect(-5, -70, 10, 10, 3);

    if (style === 'dress') {
      // 连衣裙：上身 + 裙摆
      g.fillStyle(top, 1);
      g.fillRoundedRect(-13, -62, 26, 24, 8);
      g.beginPath();
      g.moveTo(-13, -40);
      g.lineTo(13, -40);
      g.lineTo(19, -14);
      g.lineTo(-19, -14);
      g.closePath();
      g.fillPath();
      g.lineStyle(1.4, OUTLINE, 0.35);
      g.strokePath();
      g.fillStyle(shade(top, -0.12), 1);
      g.fillRoundedRect(-14, -44, 28, 4, 2);
      g.fillStyle(0xffffff, 0.16);
      g.fillRect(-8, -38, 3, 18);
    } else if (style === 'coat') {
      // 长风衣
      g.fillStyle(top, 1);
      g.fillRoundedRect(-16, -63, 32, 30, 8);
      g.fillRoundedRect(-16, -38, 32, 22, 6);
      g.lineStyle(1.5, OUTLINE, 0.4);
      g.strokeRoundedRect(-16, -63, 32, 30, 8);
      g.strokeRoundedRect(-16, -38, 32, 22, 6);
      g.lineStyle(1.2, shade(top, -0.25), 0.9);
      g.beginPath();
      g.moveTo(0, -63);
      g.lineTo(0, -16);
      g.strokePath();
      g.fillStyle(shade(top, -0.18), 1);
      g.fillRoundedRect(-16, -36, 32, 4, 2);
      // 领口
      g.fillStyle(shade(top, 0.12), 1);
      g.fillTriangle(-10, -64, -2, -64, -7, -54);
      g.fillTriangle(10, -64, 2, -64, 7, -54);
    } else if (style === 'raincoat') {
      g.fillStyle(top, 1);
      g.fillRoundedRect(-16, -63, 32, 36, 9);
      g.lineStyle(1.4, OUTLINE, 0.4);
      g.strokeRoundedRect(-16, -63, 32, 36, 9);
      g.fillStyle(shade(top, -0.15), 1);
      g.fillRoundedRect(-4, -63, 8, 34, 2);
      g.fillStyle(0xf4f7f8, 0.85);
      g.fillCircle(-2, -47, 1.6);
      g.fillCircle(-2, -36, 1.6);
    } else if (style === 'chef') {
      g.fillStyle(top, 1);
      g.fillRoundedRect(-16, -62, 32, 34, 8);
      g.lineStyle(1.4, OUTLINE, 0.35);
      g.strokeRoundedRect(-16, -62, 32, 34, 8);
      // 围裙
      g.fillStyle(0xf7f3e6, 1);
      g.fillRoundedRect(-11, -52, 22, 28, 4);
      g.lineStyle(1.2, 0xd8d2c2, 1);
      g.strokeRoundedRect(-11, -52, 22, 28, 4);
      g.fillStyle(0xd9d2bf, 1);
      g.fillRect(-11, -46, 22, 2);
    } else if (style === 'hoodie') {
      g.fillStyle(top, 1);
      g.fillRoundedRect(-16, -62, 32, 36, 9);
      g.lineStyle(1.4, OUTLINE, 0.4);
      g.strokeRoundedRect(-16, -62, 32, 36, 9);
      // 帽子
      g.fillStyle(shade(top, -0.18), 1);
      g.fillRoundedRect(-13, -66, 26, 12, 6);
      g.lineStyle(1.2, shade(top, -0.3), 1);
      g.beginPath();
      g.moveTo(-7, -58);
      g.lineTo(-3, -46);
      g.moveTo(7, -58);
      g.lineTo(3, -46);
      g.strokePath();
      // 口袋
      g.fillStyle(shade(top, -0.1), 1);
      g.fillRoundedRect(-13, -36, 26, 8, 4);
    } else if (style === 'sweater') {
      g.fillStyle(top, 1);
      g.fillRoundedRect(-16, -62, 32, 34, 9);
      g.lineStyle(1.4, OUTLINE, 0.38);
      g.strokeRoundedRect(-16, -62, 32, 34, 9);
      g.fillStyle(shade(top, -0.12), 1);
      g.fillRoundedRect(-10, -64, 20, 6, 3);
      // 针织纹
      g.lineStyle(1, shade(top, -0.22), 0.65);
      for (let i = -12; i <= 12; i += 6) {
        g.beginPath();
        g.moveTo(i, -56);
        g.lineTo(i, -30);
        g.strokePath();
      }
    } else if (style === 'jacket') {
      g.fillStyle(top, 1);
      g.fillRoundedRect(-16, -62, 32, 35, 9);
      g.lineStyle(1.5, OUTLINE, 0.42);
      g.strokeRoundedRect(-16, -62, 32, 35, 9);
      g.fillStyle(shade(top, -0.18), 1);
      g.fillRoundedRect(-4, -62, 8, 35, 2);
      g.fillStyle(0xd9e0e6, 1);
      g.fillCircle(0, -55, 1.3);
      g.fillCircle(0, -47, 1.3);
      g.fillCircle(0, -39, 1.3);
      // 翻领
      g.fillStyle(shade(top, 0.14), 1);
      g.fillTriangle(-13, -63, -2, -63, -8, -50);
      g.fillTriangle(13, -63, 2, -63, 8, -50);
    } else {
      // T 恤
      g.fillStyle(top, 1);
      g.fillRoundedRect(-15, -61, 30, 31, 8);
      g.lineStyle(1.4, OUTLINE, 0.38);
      g.strokeRoundedRect(-15, -61, 30, 31, 8);
      g.fillStyle(look.skin, 1);
      g.fillRoundedRect(-8, -64, 16, 7, 3);
      g.fillStyle(shade(top, -0.12), 1);
      g.fillRect(-12, -36, 24, 2);
    }

    // 躯干描边高光
    g.fillStyle(0xffffff, 0.1);
    g.fillRoundedRect(-12, -58, 3, 24, 2);

    // 腰带
    if (style !== 'dress' && style !== 'raincoat') {
      g.fillStyle(shade(bottom, -0.1), 1);
      g.fillRoundedRect(-15, -33, 30, 5, 2);
    }

    // 围巾
    if (look.accessory === 'scarf') {
      g.fillStyle(look.accColor ?? 0xb3464c, 1);
      g.fillRoundedRect(-10, -68, 20, 8, 4);
      g.fillRoundedRect(2, -62, 7, 16, 3);
      g.lineStyle(1.2, shade(look.accColor ?? 0xb3464c, -0.25), 0.9);
      g.strokeRoundedRect(-10, -68, 20, 8, 4);
    }

    // 相机
    if (look.accessory === 'camera') {
      g.lineStyle(1.6, 0x2a2a2e, 0.9);
      g.beginPath();
      g.moveTo(-8, -64);
      g.lineTo(-10, -40);
      g.moveTo(8, -64);
      g.lineTo(10, -40);
      g.strokePath();
      g.fillStyle(look.accColor ?? 0x1e1e22, 1);
      g.fillRoundedRect(-8, -44, 16, 11, 3);
      g.fillStyle(0x6fd0e0, 0.9);
      g.fillCircle(0, -38.5, 3.2);
      g.fillStyle(0x20262e, 1);
      g.fillCircle(0, -38.5, 1.6);
    }

    // 手提包 / 手提箱
    if (look.accessory === 'bag' || look.accessory === 'case') {
      const isCase = look.accessory === 'case';
      const w = isCase ? 18 : 14;
      const h = isCase ? 13 : 16;
      const x = 18;
      const y = -26;
      g.fillStyle(look.accColor ?? 0x76502f, 1);
      g.fillRoundedRect(x - w / 2, y - h / 2, w, h, 3);
      g.lineStyle(1.3, OUTLINE, 0.45);
      g.strokeRoundedRect(x - w / 2, y - h / 2, w, h, 3);
      g.lineStyle(1.6, shade(look.accColor ?? 0x76502f, -0.3), 1);
      g.beginPath();
      g.arc(x, y - h / 2, 4, Math.PI, Math.PI * 2, false);
      g.strokePath();
      if (isCase) {
        g.fillStyle(0xf2c14e, 1);
        g.fillRect(x - 2, y - 2, 4, 3);
      }
    }

  }

  _buildHead(container, look) {
    const g = this.scene.add.graphics();

    // 耳朵
    if (this.isAlien) {
      g.fillStyle(shade(look.skin, -0.04), 1);
      g.fillTriangle(-13, 4, -21, -6, -12, -5);
      g.fillTriangle(13, 4, 21, -6, 12, -5);
      g.lineStyle(1.1, shade(look.skin, -0.32), 0.9);
      g.strokeTriangle(-13, 4, -21, -6, -12, -5);
      g.strokeTriangle(13, 4, 21, -6, 12, -5);
    } else {
      g.fillStyle(shade(look.skin, -0.03), 1);
      g.fillCircle(-14, 1, 3.9);
      g.fillCircle(14, 1, 3.9);
    }

    // 头
    g.fillStyle(look.skin, 1);
    g.fillCircle(0, 0, 14.5);
    g.lineStyle(1.4, shade(look.skin, -0.3), 0.75);
    g.strokeCircle(0, 0, 14.5);

    // 脸颊阴影
    g.fillStyle(shade(look.skin, SKIN_SHADE), 0.35);
    g.fillEllipse(0, 7, 18, 9);

    // 头发
    g.fillStyle(look.hair, 1);
    const style = look.hairStyle ?? 'short';
    if (style !== 'bald') {
      g.slice(0, 0, 15.2, Math.PI * 0.94, Math.PI * 2.06, false);
      g.fillPath();
      g.fillRoundedRect(-14.5, -9, 29, 7.5, 3.5);
    }
    if (style === 'long') {
      g.fillRoundedRect(-17, -4, 7, 30, 3.5);
      g.fillRoundedRect(10, -4, 7, 30, 3.5);
      g.fillStyle(shade(look.hair, 0.12), 1);
      g.fillRect(-16, 4, 2, 16);
    } else if (style === 'bun') {
      g.fillCircle(0, -17, 6.2);
      g.fillStyle(shade(look.hair, 0.12), 1);
      g.fillCircle(-2, -19, 2.6);
    } else if (style === 'curly') {
      g.fillCircle(-9, -13, 5);
      g.fillCircle(0, -16, 5.6);
      g.fillCircle(9, -13, 5);
    } else if (style === 'ponytail') {
      g.fillRoundedRect(11, -12, 7, 8, 3);
      g.fillRoundedRect(13, -8, 6, 22, 3);
      g.fillStyle(0xd14f72, 1);
      g.fillRoundedRect(12, -10, 6, 4, 2);
    } else if (style === 'buzz') {
      g.fillStyle(0x000000, 0.06);
      g.slice(0, 0, 15.2, Math.PI * 0.94, Math.PI * 2.06, false);
      g.fillPath();
    }
    if (style !== 'bald' && style !== 'buzz') {
      g.fillStyle(shade(look.hair, 0.28), 0.55);
      g.fillRoundedRect(-11, -13, 12, 3, 1.5);
    }

    // 眉毛
    g.lineStyle(1.5, shade(look.hair, -0.1), 0.9);
    g.beginPath();
    g.moveTo(-9, -4.6);
    g.lineTo(-3.4, -4.9);
    g.moveTo(3.4, -4.9);
    g.lineTo(9, -4.6);
    g.strokePath();

    // 眼睛
    if (this.isAlien) {
      // 外星人：没有眼白，纯黑瞳孔
      g.fillStyle(0x0a0d10, 1);
      g.fillEllipse(-5.2, -0.6, 6.2, 6.8);
      g.fillEllipse(5.2, -0.6, 6.2, 6.8);
      g.fillStyle(0x63f0b0, 0.95);
      g.fillCircle(-6.5, -2.2, 0.85);
      g.fillCircle(3.9, -2.2, 0.85);
    } else {
      g.fillStyle(0xf8fbff, 1);
      g.fillEllipse(-5.2, -0.8, 5.6, 5.2);
      g.fillEllipse(5.2, -0.8, 5.6, 5.2);
      g.fillStyle(0x232a33, 1);
      g.fillCircle(-5, -0.6, 1.7);
      g.fillCircle(5.4, -0.6, 1.7);
      g.fillStyle(0xffffff, 0.95);
      g.fillCircle(-5.8, -1.4, 0.75);
      g.fillCircle(4.6, -1.4, 0.75);
    }

    // 鼻子
    g.lineStyle(1.1, shade(look.skin, -0.35), 0.75);
    g.beginPath();
    g.moveTo(0.6, 3.2);
    g.lineTo(-0.6, 5.2);
    g.strokePath();

    // 嘴
    g.lineStyle(1.3, 0x7a3f3f, 0.8);
    if (look.beard) {
      g.beginPath();
      g.moveTo(-3.4, 8.2);
      g.lineTo(3.4, 8.2);
      g.strokePath();
    } else {
      g.beginPath();
      g.arc(0, 6.2, 3.2, 0.25 * Math.PI, 0.75 * Math.PI, false);
      g.strokePath();
    }

    // 胡须（画在脸部，确保下巴上可见）
    if (look.beard) {
      g.fillStyle(look.hair, 0.92);
      g.fillEllipse(-4.8, 3.9, 6.2, 2.6);
      g.fillEllipse(4.8, 3.9, 6.2, 2.6);
      g.fillRoundedRect(-5.4, 11.4, 10.8, 3.4, 1.7);
    }

    // 眼镜
    if (look.accessory === 'glasses') {
      g.lineStyle(1.6, look.accColor ?? 0x22232a, 1);
      g.strokeCircle(-5.4, -0.8, 4.6);
      g.strokeCircle(5.4, -0.8, 4.6);
      g.beginPath();
      g.moveTo(-1, -0.9);
      g.lineTo(1, -0.9);
      g.moveTo(-10, -1.2);
      g.lineTo(-14, -2.4);
      g.moveTo(10, -1.2);
      g.lineTo(14, -2.4);
      g.strokePath();
      g.fillStyle(0xcfe8ff, 0.12);
      g.fillCircle(-5.4, -0.8, 4.4);
      g.fillCircle(5.4, -0.8, 4.4);
    }

    // 耳机
    if (look.accessory === 'headphones') {
      g.lineStyle(2.2, look.accColor ?? 0x222831, 1);
      g.beginPath();
      g.arc(0, 0, 16.5, Math.PI * 1.08, Math.PI * 1.92, false);
      g.strokePath();
      g.fillStyle(look.accColor ?? 0x222831, 1);
      g.fillRoundedRect(-20, -2, 7, 12, 3);
      g.fillRoundedRect(13, -2, 7, 12, 3);
    }

    // 帽子
    if (look.accessory === 'cap') {
      g.fillStyle(look.accColor ?? 0xcf5544, 1);
      g.slice(0, 0, 16.4, Math.PI * 0.96, Math.PI * 2.04, false);
      g.fillPath();
      g.fillRoundedRect(-16, -9.6, 32, 5, 2.5);
      g.fillStyle(shade(look.accColor ?? 0xcf5544, -0.2), 1);
      g.fillRoundedRect(-1, -8.6, 16, 3, 1.5);
    } else if (look.accessory === 'strawhat') {
      g.fillStyle(look.accColor ?? 0xe8d9a8, 1);
      g.fillEllipse(0, -7, 48, 12);
      g.fillStyle(shade(look.accColor ?? 0xe8d9a8, -0.08), 1);
      g.slice(0, -2, 17, Math.PI * 0.99, Math.PI * 2.01, false);
      g.fillPath();
      g.fillStyle(0xd9756b, 1);
      g.fillRect(-14, -7, 28, 4);
      g.lineStyle(1.2, 0xb9a97c, 0.9);
      g.strokeEllipse(0, -7, 48, 12);
    } else if (look.accessory === 'chefhat') {
      g.fillStyle(look.accColor ?? 0xfbfbf8, 1);
      g.fillRoundedRect(-12, -30, 24, 18, 5);
      g.fillCircle(-8, -30, 8);
      g.fillCircle(0, -34, 9);
      g.fillCircle(8, -30, 8);
      g.lineStyle(1.2, 0xd8d8d0, 0.9);
      g.strokeRoundedRect(-12, -30, 24, 18, 5);
    }

    container.add(g);
  }

  _buildAlienTells() {
    // 绿色微光轮廓（只在放大后较明显）
    this.alienAura = this.scene.add.graphics();
    this.alienAura.lineStyle(1.2, 0x6ff2b0, 1);
    this.alienAura.strokeEllipse(0, -48, 56, 104);
    this.alienAura.setAlpha(this.isAlien ? 0.12 : 0);
    this.alienAura.setVisible(this.isAlien);
    this.addAt(this.alienAura, 0);

    // 脖子上的绿色静脉
    if (!this.isAlien) return;
    const veins = this.scene.add.graphics();
    veins.lineStyle(1.1, 0x6ff2b0, 0.9);
    veins.beginPath();
    veins.moveTo(-5, 12);
    veins.lineTo(-6.5, 20);
    veins.lineTo(-4, 27);
    veins.moveTo(5, 12);
    veins.lineTo(6.5, 19);
    veins.lineTo(4.5, 27);
    veins.moveTo(-2, 14);
    veins.lineTo(-1, 22);
    veins.strokePath();
    veins.setAlpha(0.85);
    this.head.add(veins);
    this.veins = veins;
  }

  /* ------------------------------------------------------------------ */
  /* 行为与判定                                                          */
  /* ------------------------------------------------------------------ */

  update(dt, t) {
    if (this.state === 'down') return;

    if (this.wait > 0) {
      this.wait -= dt;
      this.animT += dt * 0.5;
    } else {
      this.x += this.dir * this.speed * dt;
      this.animT += dt * (0.6 + this.speed / 26);
      if (this.x <= this.minX) {
        this.x = this.minX;
        this.dir = 1;
        this.wait = 0.9 + (this.phase % 1.5);
      } else if (this.x >= this.maxX) {
        this.x = this.maxX;
        this.dir = -1;
        this.wait = 0.9 + (this.phase % 1.5);
      }
    }

    this.setScale(this.dir * this.baseScale, this.baseScale);

    const moving = this.wait <= 0;
    const swingBase = moving ? 1 : 0.16;
    const swing =
      Math.sin(this.animT * 6.2) * 0.42 * swingBase * (this.isAlien ? 0.55 : 1);
    this.legFront.rotation = swing;
    this.legBack.rotation = -swing;
    this.armFront.rotation = -swing * 0.8;
    this.armBack.rotation = swing * 0.8;

    const bob = moving ? Math.abs(Math.sin(this.animT * 6.2)) * 1.7 : 0;
    this.rig.y = -bob;

    // 外星人：脖子更僵硬，头部会缓慢“扫描”
    const headTurn = this.isAlien
      ? Math.sin(this.animT * 0.9 + this.phase) * 0.22
      : Math.sin(this.animT * 0.5 + this.phase) * 0.035;
    this.head.rotation = headTurn;

    if (this.isAlien) {
      const pulse = 0.035 + 0.06 * (0.5 + 0.5 * Math.sin(t * 1.7 + this.phase));
      this.alienAura.setAlpha(pulse);
      if (this.veins) this.veins.setAlpha(0.55 + 0.35 * (0.5 + 0.5 * Math.sin(t * 2.3)));
    }
  }

  /** 子弹命中判定：世界坐标 -> 局部坐标 -> 头部/躯干/腿 */
  hitTest(wx, wy) {
    if (this.state !== 'walk') return null;
    const s = this.baseScale;
    const lx = (wx - this.x) / (this.dir * s);
    const ly = (wy - this.y) / s;

    const hx = 0;
    const hy = -79 + this.rig.y / s;
    const headR = 16.5;
    if ((lx - hx) * (lx - hx) + (ly - hy) * (ly - hy) <= headR * headR) {
      return { part: 'head', lx, ly };
    }
    if (lx >= -17 && lx <= 17 && ly >= -67 && ly <= -26) {
      return { part: 'body', lx, ly };
    }
    if (lx >= -14 && lx <= 14 && ly >= -27 && ly <= 2) {
      return { part: 'body', lx, ly };
    }
    return null;
  }

  /** 头部中心的世界坐标（用于测试与调试） */
  getHeadWorld() {
    return { x: this.x, y: this.y - 79 * this.baseScale + this.rig.y };
  }

  getBodyWorld() {
    return { x: this.x, y: this.y - 45 * this.baseScale + this.rig.y };
  }

  die() {
    if (this.state === 'down') return;
    this.state = 'down';
    this.scene.tweens.add({
      targets: this.rig,
      rotation: this.dir * 1.35,
      y: 4,
      duration: 520,
      ease: 'Cubic.easeIn',
    });
    this.scene.tweens.add({
      targets: this.rig,
      alpha: 0.55,
      duration: 520,
    });
    this.scene.tweens.add({
      targets: this.shadow,
      alpha: 0.1,
      duration: 520,
    });
  }
}
