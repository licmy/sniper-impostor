import Phaser from 'phaser';
import { DPR, SCOPE, WORLD } from '../config.js';

const clamp = Phaser.Math.Clamp;

/**
 * 狙击镜。
 *
 * - 世界容器被圆形几何遮罩裁切，只有镜片内可见；
 * - 镜片中心跟随鼠标 / 手指，滚轮 / 双指 / 按钮缩放（真实放大场景，不是换图）；
 * - 放大后把准星移到屏幕边缘可平移视野；
 * - 世界坐标与屏幕坐标双向换算，射击判定全部基于世界坐标；
 * - 支持「全景」模式：完整展示整个场景，不需要旋转屏幕。
 */
export class Scope {
  constructor(scene, worldRoot, world = WORLD) {
    this.scene = scene;
    this.worldRoot = worldRoot;
    this.world = world;

    this.w = 1;
    this.h = 1;
    this.dpr = DPR;
    this.mode = 'overview';
    this.zoom = 1;
    this.targetZoom = 1;
    this.baseScale = 1;
    this.radius = 300;
    this.reticleX = 0;
    this.reticleY = 0;
    this.rootX = 0;
    this.rootY = 0;
    this.recoil = 0;
    this.reticleAlpha = 1;

    this._ensureTextures();
    this.backdrop = scene.add.image(0, 0, 'scope-backdrop').setOrigin(0).setDepth(1);

    this.maskShape = scene.make.graphics({ add: false });
    this.maskShape.fillStyle(0xffffff, 1);
    this.maskShape.fillCircle(0, 0, 300);
    this.mask = this.maskShape.createGeometryMask();

    this.lens = scene.add.image(0, 0, 'scope-lens-tex').setDepth(20);
    this.reticle = scene.add.container(0, 0).setDepth(30);
    this._buildReticle();

    this.flash = scene.add.graphics();
    this.flash.fillStyle(0xfff6df, 1);
    this.flash.fillRect(0, 0, 4, 4);
    this.flash.setAlpha(0).setDepth(45);
  }

  _ensureTextures() {
    const scene = this.scene;
    if (!scene.textures.exists('scope-backdrop')) {
      const tex = scene.textures.createCanvas('scope-backdrop', 512, 512);
      const ctx = tex.getContext();
      const g = ctx.createRadialGradient(256, 256, 30, 256, 256, 330);
      g.addColorStop(0, '#0d1a22');
      g.addColorStop(0.55, '#081017');
      g.addColorStop(1, '#03060a');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 512);
      // 细网格
      ctx.strokeStyle = 'rgba(120,220,200,0.05)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= 512; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, 512);
        ctx.stroke();
      }
      for (let y = 0; y <= 512; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(512, y + 0.5);
        ctx.stroke();
      }
      tex.refresh();
    }

    if (!scene.textures.exists('scope-lens-tex')) {
      const R = 300;
      const pad = 78;
      const size = (R + pad) * 2;
      const tex = scene.textures.createCanvas('scope-lens-tex', size, size);
      const ctx = tex.getContext();
      const c = size / 2;
      const circle = (r, a, b) => {
        ctx.beginPath();
        ctx.arc(c, c, r, a ?? 0, b ?? Math.PI * 2);
      };
      // 外光晕
      const glow = ctx.createRadialGradient(c, c, R - 4, c, c, R + pad);
      glow.addColorStop(0, 'rgba(89,230,192,0.20)');
      glow.addColorStop(0.2, 'rgba(89,230,192,0.09)');
      glow.addColorStop(0.6, 'rgba(89,230,192,0.025)');
      glow.addColorStop(1, 'rgba(89,230,192,0)');
      ctx.fillStyle = glow;
      circle(R + pad);
      ctx.fill();
      // 镜圈
      ctx.lineWidth = 14;
      ctx.strokeStyle = 'rgba(4,8,12,0.96)';
      circle(R + 6);
      ctx.stroke();
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#22343a';
      circle(R + 5);
      ctx.stroke();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = 'rgba(111,232,196,0.5)';
      circle(R + 1.4);
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(10,15,20,0.9)';
      circle(R - 1.2);
      ctx.stroke();
      // 内阴影
      ctx.lineWidth = 18;
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      circle(R - 9);
      ctx.stroke();
      ctx.lineWidth = 34;
      ctx.strokeStyle = 'rgba(0,0,0,0.1)';
      circle(R - 22);
      ctx.stroke();
      // 反光
      ctx.lineWidth = 26;
      ctx.strokeStyle = 'rgba(191,234,255,0.05)';
      circle(R - 42, Math.PI * 1.08, Math.PI * 1.42);
      ctx.stroke();
      // 刻度
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(143,240,216,0.32)';
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        const r1 = R - 6;
        const r2 = R - (i % 3 === 0 ? 18 : 12);
        ctx.beginPath();
        ctx.moveTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1);
        ctx.lineTo(c + Math.cos(a) * r2, c + Math.sin(a) * r2);
        ctx.stroke();
      }
      tex.refresh();
    }
  }

  _buildReticle() {
    const g = this.scene.add.graphics();
    const R = 300;
    const color = 0x9ff5d6;

    const cross = () => {
      g.beginPath();
      g.moveTo(-(R - 16), 0);
      g.lineTo(-30, 0);
      g.moveTo(30, 0);
      g.lineTo(R - 16, 0);
      g.moveTo(0, -(R - 16));
      g.lineTo(0, -30);
      g.moveTo(0, 30);
      g.lineTo(0, R - 16);
      g.strokePath();
    };
    g.lineStyle(4, 0x001814, 0.6);
    cross();
    g.lineStyle(1.7, color, 1);
    cross();

    for (let p = 60; p <= R - 30; p += 40) {
      g.fillStyle(0x001814, 0.5);
      g.fillCircle(p, 0, 2.6);
      g.fillCircle(-p, 0, 2.6);
      g.fillCircle(0, p, 2.6);
      g.fillCircle(0, -p, 2.6);
      g.fillStyle(color, 0.9);
      g.fillCircle(p, 0, 1.4);
      g.fillCircle(-p, 0, 1.4);
      g.fillCircle(0, p, 1.4);
      g.fillCircle(0, -p, 1.4);
    }

    g.lineStyle(1.4, color, 0.45);
    g.strokeCircle(0, 0, 9);
    g.fillStyle(0xff4d4d, 0.95);
    g.fillCircle(0, 0, 2.1);
    g.lineStyle(1, 0x000000, 0.5);
    g.strokeCircle(0, 0, 2.1);

    this.reticle.add(g);

    this.hitMarker = this.scene.add.graphics();
    this.hitMarker.lineStyle(2.6, 0xff6b6b, 1);
    this.hitMarker.beginPath();
    this.hitMarker.moveTo(-10, -10);
    this.hitMarker.lineTo(-4, -4);
    this.hitMarker.moveTo(10, -10);
    this.hitMarker.lineTo(4, -4);
    this.hitMarker.moveTo(-10, 10);
    this.hitMarker.lineTo(-4, 4);
    this.hitMarker.moveTo(10, 10);
    this.hitMarker.lineTo(4, 4);
    this.hitMarker.strokePath();
    this.hitMarker.setAlpha(0);
    this.reticle.add(this.hitMarker);

    this.reticle.setVisible(false);
    this.lens.setVisible(false);
  }

  /* ------------------------------------------------------------------ */
  /* 尺寸与模式                                                          */
  /* ------------------------------------------------------------------ */

  layoutForSize(w, h, dpr = DPR) {
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.radius = clamp(Math.min(w, h) * SCOPE.radiusRatio, SCOPE.radiusMin, SCOPE.radiusMax);

    this.backdrop.setDisplaySize(w, h);
    this.flash.clear();
    this.flash.fillStyle(0xfff6df, 1);
    this.flash.fillRect(0, 0, w, h);

    this.lens.setScale(this.radius / 300);
    this.reticle.setScale(this.radius / 300);
    this.maskShape.clear();
    this.maskShape.fillStyle(0xffffff, 1);
    this.maskShape.fillCircle(0, 0, this.radius);
    this.reticleX = clamp(this.reticleX > 4 ? this.reticleX : w / 2, 4, w - 4);
    this.reticleY = clamp(this.reticleY > 4 ? this.reticleY : h / 2, 4, h - 4);
    this.layoutUI();

    if (this.mode === 'overview') this.setOverview();
    else this._applyScope();
  }

  setOverview() {
    this.mode = 'overview';
    this.worldRoot.setMask(null);
    const scale = Math.min(this.w / this.world.width, this.h / this.world.height);
    const sw = this.world.width * scale;
    const sh = this.world.height * scale;
    this.worldRoot.setScale(scale);
    this.worldRoot.setPosition((this.w - sw) / 2, (this.h - sh) / 2);
    this.reticle.setVisible(false);
    this.lens.setVisible(false);
  }

  enterScope() {
    this.mode = 'scope';
    this.zoom = 1;
    this.targetZoom = 1;
    this.reticleX = this.w / 2;
    this.reticleY = this.h / 2;
    this.baseScale = Math.max(this.w / this.world.width, this.h / this.world.height, 1);
    this.worldRoot.setMask(this.mask);
    this.reticle.setVisible(true);
    this.lens.setVisible(true);
    this._centerOn(this.world.width / 2, this.world.height * 0.45);
  }

  /** 把镜头对准世界坐标（结算查看 / 调试） */
  focusOn(wx, wy, zoom = 2.4) {
    this.mode = 'scope';
    this.worldRoot.setMask(this.mask);
    this.reticle.setVisible(true);
    this.lens.setVisible(true);
    this.baseScale = Math.max(this.w / this.world.width, this.h / this.world.height, 1);
    this.zoom = clamp(zoom, SCOPE.minZoom, SCOPE.maxZoom);
    this.targetZoom = this.zoom;
    this.reticleX = this.w / 2;
    this.reticleY = this.h / 2;
    this._centerOn(wx, wy);
  }

  _centerOn(wx, wy) {
    const scale = this.baseScale * this.zoom;
    this.rootX = this.reticleX - wx * scale;
    this.rootY = this.reticleY - wy * scale;
    this._clampRoot();
    this._applyScope();
    this.layoutUI();
  }

  /* ------------------------------------------------------------------ */
  /* 坐标换算                                                            */
  /* ------------------------------------------------------------------ */

  get scale() {
    return this.baseScale * this.zoom;
  }

  aimWorld() {
    const s = this.scale;
    return { x: (this.reticleX - this.rootX) / s, y: (this.reticleY - this.rootY) / s };
  }

  worldToScreen(wx, wy) {
    const s = this.scale;
    return { x: wx * s + this.rootX, y: wy * s + this.rootY };
  }

  screenToWorld(sx, sy) {
    const s = this.scale;
    return { x: (sx - this.rootX) / s, y: (sy - this.rootY) / s };
  }

  /* ------------------------------------------------------------------ */
  /* 交互                                                                */
  /* ------------------------------------------------------------------ */

  setPointer(x, y) {
    this.reticleX = clamp(x, 4, this.w - 4);
    this.reticleY = clamp(y, 4, this.h - 4);
    this.layoutUI();
  }

  zoomBy(steps) {
    return this.setZoom(this.targetZoom + steps * SCOPE.step);
  }

  setZoom(z) {
    const next = clamp(z, SCOPE.minZoom, SCOPE.maxZoom);
    if (Math.abs(next - this.targetZoom) < 0.0001) return false;
    this.targetZoom = next;
    return true;
  }

  _clampRoot() {
    const s = this.scale;
    const sw = this.world.width * s;
    const sh = this.world.height * s;
    this.rootX = sw > this.w ? clamp(this.rootX, this.w - sw, 0) : (this.w - sw) / 2;
    this.rootY = sh > this.h ? clamp(this.rootY, this.h - sh, 0) : (this.h - sh) / 2;
  }

  _applyScope() {
    const s = this.scale;
    this.worldRoot.setScale(s);
    this.worldRoot.setPosition(this.rootX, this.rootY);
  }

  /** 同步镜片 / 准星位置（不改变世界） */
  layoutUI() {
    if (this.mode !== 'scope') return;
    this.lens.setPosition(this.reticleX, this.reticleY);
    this.reticle.setPosition(this.reticleX, this.reticleY);
    this.maskShape.setPosition(this.reticleX, this.reticleY);
  }

  update(dt, active = true) {
    if (this.mode !== 'scope') return;

    if (Math.abs(this.targetZoom - this.zoom) > 0.002) {
      const aim = this.aimWorld();
      const k = 1 - Math.exp(-SCOPE.smoothing * dt);
      this.zoom += (this.targetZoom - this.zoom) * k;
      if (Math.abs(this.targetZoom - this.zoom) < 0.004) this.zoom = this.targetZoom;
      const s = this.scale;
      this.rootX = this.reticleX - aim.x * s;
      this.rootY = this.reticleY - aim.y * s;
      this._clampRoot();
      this._applyScope();
    }

    // 边缘平移：放大后准星靠近屏幕边缘即可拖动视野
    if (active) {
      const s = this.scale;
      const canPanX = this.world.width * s > this.w + 1;
      const canPanY = this.world.height * s > this.h + 1;
      const ez = Math.min(SCOPE.edgeZone, Math.min(this.w, this.h) * 0.22);
      let vx = 0;
      let vy = 0;
      if (canPanX) {
        if (this.reticleX < ez) vx = 1 - this.reticleX / ez;
        else if (this.reticleX > this.w - ez) vx = -(1 - (this.w - this.reticleX) / ez);
      }
      if (canPanY) {
        if (this.reticleY < ez) vy = 1 - this.reticleY / ez;
        else if (this.reticleY > this.h - ez) vy = -(1 - (this.h - this.reticleY) / ez);
      }
      if (vx || vy) {
        this.rootX += vx * SCOPE.edgeSpeed * dt * (this.dpr ? 1 : 1);
        this.rootY += vy * SCOPE.edgeSpeed * dt;
        this._clampRoot();
        this._applyScope();
      }
    }

    if (this.recoil > 0.01) {
      this.recoil *= Math.exp(-dt * 9);
      const jx = (Math.random() - 0.5) * this.recoil;
      const jy = (Math.random() - 0.5) * this.recoil;
      this.reticle.setPosition(this.reticleX + jx, this.reticleY + jy);
      this.lens.setPosition(this.reticleX + jx * 0.6, this.reticleY + jy * 0.6);
    } else if (this.recoil !== 0) {
      this.recoil = 0;
      this.layoutUI();
    }
  }

  /* ------------------------------------------------------------------ */
  /* 反馈                                                                */
  /* ------------------------------------------------------------------ */

  shake() {
    this.recoil = 6;
  }

  flashScreen() {
    this.scene.tweens.killTweensOf(this.flash);
    this.flash.setAlpha(0.16);
    this.scene.tweens.add({ targets: this.flash, alpha: 0, duration: 130 });
  }

  showHitMarker() {
    this.scene.tweens.killTweensOf(this.hitMarker);
    this.hitMarker.setAlpha(0);
    this.scene.tweens.add({
      targets: this.hitMarker,
      alpha: 1,
      duration: 70,
      yoyo: true,
      hold: 240,
    });
  }

  setVisible(v) {
    this.reticle.setVisible(v);
    this.lens.setVisible(v);
  }

  setReticleAlpha(a) {
    this.reticleAlpha = a;
    this.reticle.setAlpha(a);
  }

  destroy() {
    this.backdrop.destroy();
    this.lens.destroy();
    this.reticle.destroy();
    this.flash.destroy();
    this.mask?.destroy();
    this.maskShape?.destroy();
  }
}
