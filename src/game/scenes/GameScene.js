import Phaser from 'phaser';
import { COLORS, DPR, KIND_LABEL, SCOPE, WORLD } from '../config.js';
import { LEVEL1 } from '../levels/level1.js';
import { loadSave, saveResult } from '../systems/Save.js';
import { Sfx } from '../systems/Sfx.js';
import { Hud } from '../ui/Hud.js';
import { IntroPanel } from '../ui/IntroPanel.js';
import { ResultPanel } from '../ui/ResultPanel.js';
import { Scope } from '../ui/Scope.js';
import { buildScene } from '../world/SceneBuilder.js';

export class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
  }

  init(data) {
    this.autoStart = !!data?.autoStart;
  }

  create() {
    const params = new URLSearchParams(window.location.search);
    const override = parseFloat(params.get('time') ?? '');
    this.level = LEVEL1;
    this.timeLimit =
      Number.isFinite(override) && override >= 5 && override <= 900
        ? override
        : this.level.timeLimit;

    this.phase = 'briefing';
    this.timeLeft = this.timeLimit;
    this.bullets = this.level.bullets;
    this.found = 0;
    this.shots = 0;
    this.civilianHits = 0;
    this.elapsed = 0;
    this.score = 0;
    this.lastShotAt = -1000;
    this.lastWall = performance.now();
    this.lastTickSec = Math.ceil(this.timeLeft);
    this.touchStart = null;
    this.pinchStart = null;
    this.resultVisible = false;
    this._resultSaved = false;
    this.runId = (window.__SNIPER_RUN__ = (window.__SNIPER_RUN__ || 0) + 1);
    this.save = loadSave();
    this.sfx = new Sfx();
    this._resizeTimer = null;

    const coarse =
      (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
      /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    this.touchMode = !!coarse;

    document.body.classList.remove('show-cursor');
    this.view = this._computeView();

    this.worldRoot = this.add.container(0, 0).setDepth(10);
    const scene = buildScene(this, this.worldRoot, this.level);
    this.props = scene.props;
    this.civilians = scene.civilians;
    this.aliens = this.props.filter((p) => p.alien);

    this.scope = new Scope(this, this.worldRoot, WORLD);
    this.scope.layoutForSize(this.view.w, this.view.h, this.view.dpr);
    this.scope.setOverview();

    this.hud = new Hud(this, this.level, this.view);
    this.hud.layer.setVisible(false);
    this.hud.setTouchMode(this.touchMode);
    this.hud.onFire = () => this.shoot();
    this.hud.onZoom = (dir) => this.zoomBy(dir);

    this.intro = new IntroPanel(this, this.level, this.view);
    this.resultPanel = new ResultPanel(this, this.view);

    this._bindInput();
    this._bindResize();
    this._bindDebug();

    // 调试帧率
    this.debugText = null;
    if (params.get('debug') === '1') {
      this.debugText = this.add.text(8, 8, '', {
        fontFamily: 'Consolas, monospace', fontSize: '12px', color: '#7fffd4',
      }).setDepth(400);
    }

    this.events.once('shutdown', () => {
      window.removeEventListener('resize', this._onWindowResize);
      window.removeEventListener('orientationchange', this._onWindowResize);
      if (window.__SNIPER__) window.__SNIPER__ = null;
      document.body.classList.remove('show-cursor');
    });

    if (this.autoStart) {
      this.startGame();
    }
  }

  _computeView() {
    const w = this.scale.width;
    const h = this.scale.height;
    const dpr = DPR;
    const cssW = w / dpr;
    const cssH = h / dpr;
    const k = Math.max(0.8, Math.min(1.35, Math.min(cssW, cssH) / 720));
    return { w, h, dpr, cssW, cssH, k, s: dpr * k };
  }

  /* ------------------------------------------------------------------ */
  /* 输入                                                                */
  /* ------------------------------------------------------------------ */

  _bindInput() {
    this.input.on('pointermove', (p) => {
      if (this.phase !== 'playing' || this.resultVisible) return;
      if (p.wasTouch && !p.isDown) return;
      this.scope.setPointer(p.x, p.y);
      this._updatePinch();
    });

    this.input.on('pointerdown', (p) => {
      this.sfx.unlock();
      if (this.phase === 'briefing') {
        this.startGame();
        return;
      }
      if (this.phase !== 'playing') {
        if (this.resultVisible) this._handleResultClick(p.x, p.y);
        return;
      }
      if (this.resultVisible) return;

      // 双指缩放
      if (this.input.pointer1.isDown && this.input.pointer2.isDown) {
        this.pinchStart = {
          dist: Phaser.Math.Distance.Between(
            this.input.pointer1.x, this.input.pointer1.y,
            this.input.pointer2.x, this.input.pointer2.y
          ),
          zoom: this.scope.targetZoom,
        };
        this.touchStart = null;
        return;
      }

      const ui = this.hud.hitUI(p.x, p.y);
      if (ui) {
        this.touchStart = { x: p.x, y: p.y, t: performance.now(), onUI: true };
        if (ui === 'fire') this.shoot();
        else if (ui === 'zoomIn') this.zoomBy(1);
        else if (ui === 'zoomOut') this.zoomBy(-1);
        return;
      }

      this.scope.setPointer(p.x, p.y);
      if (p.wasTouch) {
        if (!this.touchMode) {
          this.touchMode = true;
          this.hud.setTouchMode(true);
        }
        this.touchStart = { x: p.x, y: p.y, t: performance.now(), onUI: false };
      } else if (p.leftButtonDown()) {
        this.shoot();
      }
    });

    this.input.on('pointerup', (p) => {
      if (this.phase !== 'playing' || this.resultVisible) return;
      const twoDown = this.input.pointer1.isDown || this.input.pointer2.isDown;
      if (!twoDown) this.pinchStart = null;
      if (p.wasTouch && this.touchStart && !this.touchStart.onUI) {
        const dx = p.x - this.touchStart.x;
        const dy = p.y - this.touchStart.y;
        const dt = performance.now() - this.touchStart.t;
        if (Math.hypot(dx, dy) < 18 * DPR && dt < 320) {
          this.scope.setPointer(p.x, p.y);
          this.shoot();
        }
      }
      this.touchStart = null;
    });

    this.input.on('wheel', (pointer, over, dx, dy) => {
      if (this.phase !== 'playing' || this.resultVisible || dy === 0) return;
      this.zoomBy(dy > 0 ? -1 : 1);
    });

    this.input.keyboard?.on('keydown-R', () => {
      if (this.resultVisible) this.restartGame();
    });
    this.input.keyboard?.on('keydown-PLUS', () => this.zoomBy(1));
    this.input.keyboard?.on('keydown-MINUS', () => this.zoomBy(-1));
  }

  _updatePinch() {
    const p1 = this.input.pointer1;
    const p2 = this.input.pointer2;
    if (!this.pinchStart || !p1.isDown || !p2.isDown) return;
    const dist = Phaser.Math.Distance.Between(p1.x, p1.y, p2.x, p2.y);
    if (dist < 10) return;
    this.scope.setZoom(this.pinchStart.zoom * (dist / this.pinchStart.dist));
  }

  _handleResultClick(x, y) {
    const btn = this.resultPanel.hitButton(x, y);
    if (!btn) return;
    if (btn === 'restart') this.restartGame();
    else if (btn === 'reveal') this.revealTarget();
  }

  zoomBy(dir) {
    if (this.phase !== 'playing' || this.resultVisible) return;
    if (this.scope.zoomBy(dir)) this.sfx.zoom();
  }

  /* ------------------------------------------------------------------ */
  /* 流程                                                                */
  /* ------------------------------------------------------------------ */

  startGame() {
    if (this.phase !== 'briefing') return;
    this.phase = 'playing';
    if (this.intro) {
      this.intro.destroy();
      this.intro = null;
    }
    this.scope.enterScope();
    this.hud.layer.setVisible(true);
    this.scope.setPointer(this.view.w / 2, this.view.h / 2);
    this.sfx.unlock();
    this.hud.toast('观察环境细节，找出伪装的外星人', COLORS.hud, 2400);
  }

  update() {
    const now = performance.now();
    const realDt = Math.min(0.5, Math.max(0, (now - this.lastWall) / 1000));
    this.lastWall = now;
    const dt = Math.min(0.05, realDt);

    if (this.phase === 'playing' && !this.resultVisible) {
      this.elapsed += realDt;
      this.timeLeft -= realDt;

      const sec = Math.ceil(this.timeLeft);
      if (sec <= 10 && sec !== this.lastTickSec && sec > 0) {
        this.lastTickSec = sec;
        this.sfx.tick();
      }
      if (this.timeLeft <= 0) {
        this.timeLeft = 0;
        this.fail('时间耗尽，外星人趁机溜走了');
      }
    }

    for (const c of this.civilians) {
      if (c.state === 'walk') c.update(this.phase === 'playing' ? realDt : 0, this.elapsed);
    }
    for (const p of this.props) p.update(dt, this.elapsed);
    this.scope.update(dt, this.phase === 'playing' && !this.resultVisible);
    this.hud.update({
      timeLeft: this.timeLeft,
      bullets: this.bullets,
      found: this.found,
      civilianHits: this.civilianHits,
      score: this.score,
      zoom: this.scope.zoom,
    });

    if (this.debugText) {
      const a = this.scope.aimWorld();
      this.debugText.setText(
        `FPS ${Math.round(this.game.loop.actualFps)} | ${this.phase} | view ${this.view.w}x${this.view.h}@${this.view.dpr} | zoom ${this.scope.zoom.toFixed(1)} | aim ${a.x.toFixed(0)},${a.y.toFixed(0)}`
      );
    }
  }

  /* ------------------------------------------------------------------ */
  /* 射击                                                                */
  /* ------------------------------------------------------------------ */

  shoot() {
    if (this.phase !== 'playing' || this.resultVisible) return;
    const now = this.time.now;
    if (now - this.lastShotAt < 300) return;
    if (this.bullets <= 0) {
      this.hud.toast('弹药耗尽', COLORS.danger);
      return;
    }
    this.lastShotAt = now;
    this.bullets -= 1;
    this.shots += 1;
    this.sfx.shot();
    this.scope.shake();
    this.scope.flashScreen();

    const aim = this.scope.aimWorld();
    const hit = this.pickTarget(aim.x, aim.y);

    if (!hit) {
      this.timeLeft -= this.level.missPenalty;
      this.sfx.miss();
      this.spawnImpact(aim.x, aim.y);
      this.hud.toast(`脱靶 −${this.level.missPenalty}s`, COLORS.warn);
      this._afterShot();
      return;
    }

    if (hit.type === 'civilian') {
      this.civilianHits += 1;
      this.timeLeft -= this.level.civilianPenalty;
      this.score = Math.max(0, this.score - this.level.civilianScorePenalty);
      hit.citizen.die();
      this.scope.showHitMarker();
      this.spawnBurst(aim.x, aim.y, 0xff6b6b);
      this.sfx.penalty();
      if (this.civilianHits >= this.level.maxCivilianHits) {
        this.hud.toast(`误伤市民 −${this.level.civilianPenalty}s`, COLORS.danger);
        this.fail('误伤平民过多，行动被中止');
        return;
      }
      this.hud.toast(
        `误伤市民 −${this.level.civilianPenalty}s（${this.civilianHits}/${this.level.maxCivilianHits}）`,
        COLORS.danger,
        1800
      );
      this._afterShot();
      return;
    }

    const prop = hit.prop;
    if (prop.alien) {
      this.found += 1;
      this.score += this.level.alienScore;
      prop.reveal();
      this.scope.showHitMarker();
      this.spawnBurst(aim.x, aim.y, 0x5ef2a8);
      this.sfx.hit();
      this.hud.toast(`确认目标！${this.found} / ${this.level.targetCount}`, COLORS.success, 1800);
      if (this.found >= this.level.targetCount) {
        this.win();
        return;
      }
      this._afterShot();
      return;
    }

    this.timeLeft -= this.level.objectPenalty;
    this.score = Math.max(0, this.score - this.level.objectScorePenalty);
    this.spawnImpact(aim.x, aim.y);
    this.sfx.miss();
    this.hud.toast(`只是${KIND_LABEL[prop.kind] ?? '普通物件'} −${this.level.objectPenalty}s`, COLORS.warn);
    this._afterShot();
  }

  _afterShot() {
    if (this.phase !== 'playing') return;
    if (this.timeLeft <= 0) {
      this.fail('时间耗尽，外星人趁机溜走了');
      return;
    }
    if (this.bullets <= 0 && this.found < this.level.targetCount) {
      this.fail('弹药耗尽，没能找出全部伪装者');
    }
  }

  pickTarget(wx, wy) {
    let best = null;
    for (const p of this.props) {
      if (p.hitTest(wx, wy)) {
        if (!best || p.y > best.depth) best = { type: 'prop', prop: p, depth: p.y };
      }
    }
    for (const c of this.civilians) {
      const r = c.hitTest(wx, wy);
      if (r) {
        if (!best || c.y > best.depth) best = { type: 'civilian', citizen: c, depth: c.y };
      }
    }
    return best;
  }

  win() {
    this.phase = 'won';
    this.score += Math.round(Math.max(0, this.timeLeft) * 5);
    this.timeLeft = Math.max(0, this.timeLeft);
    this.sfx.win();
    this.scope.setReticleAlpha(0.15);
    this._delay(800, () => this.showResult(true));
  }

  fail(reason) {
    if (this.phase !== 'playing') return;
    this.phase = 'lost';
    this.failReason = reason;
    this.sfx.lose();
    this.scope.setReticleAlpha(0.15);
    this._delay(850, () => this.showResult(false));
  }

  _delay(ms, fn) {
    const id = this.runId;
    setTimeout(() => {
      if (window.__SNIPER_RUN__ !== id) return;
      if (!this.sys || !this.sys.isActive()) return;
      fn();
    }, ms);
  }

  showResult(success) {
    if (this.resultVisible) return;
    this.resultVisible = true;
    this.resultPanel.hide();
    this.scope.setVisible(false);
    document.body.classList.add('show-cursor');
    if (!this._resultSaved) {
      this._resultSaved = true;
      this.save = saveResult({ success, score: this.score, elapsed: this.elapsed });
    }
    this._lastResultArgs = {
      success,
      reason: this.failReason,
      stats: {
        found: this.found,
        total: this.level.targetCount,
        elapsed: this.elapsed,
        bullets: this.bullets,
        totalBullets: this.level.bullets,
        civilianHits: this.civilianHits,
        score: this.score,
        best: this.save.bestScore,
      },
    };
    this.resultPanel.show(this._lastResultArgs);
  }

  revealTarget() {
    if (!this.resultVisible) return;
    this.resultVisible = false;
    this.resultPanel.hide();
    this.scope.setVisible(true);
    this.scope.setReticleAlpha(1);
    const target = this.aliens.find((p) => !p.revealed) ?? this.aliens[0];
    if (!target) return;
    const c = target.getCenterWorld();
    this.scope.focusOn(c.x, c.y, 2.8);

    const ring = this.add.graphics();
    ring.lineStyle(3, 0x5ef2a8, 1);
    ring.strokeCircle(0, 0, 46);
    ring.lineStyle(1.4, 0x5ef2a8, 0.5);
    ring.strokeCircle(0, 0, 62);
    ring.setPosition(c.x, c.y);
    this.worldRoot.add(ring);
    this.tweens.add({ targets: ring, scale: 1.3, alpha: 0.1, duration: 900, yoyo: true, repeat: 2 });

    const label = this.add.text(c.x, c.y - 90, '外星人', {
      fontFamily: '"Microsoft YaHei",sans-serif', fontSize: '20px', color: '#5ef2a8', fontStyle: 'bold',
    }).setOrigin(0.5);
    label.setShadow(0, 0, '#0a2a20', 8);
    this.worldRoot.add(label);

    this._delay(3000, () => {
      ring.destroy();
      label.destroy();
      this.resultVisible = true;
      this.showResult(false);
    });
  }

  restartGame() {
    document.body.classList.remove('show-cursor');
    this.scene.restart({ autoStart: true });
  }

  /* ------------------------------------------------------------------ */
  /* 自适应                                                              */
  /* ------------------------------------------------------------------ */

  _bindResize() {
    this._onWindowResize = () => {
      const dpr = DPR;
      const w = Math.round(window.innerWidth * dpr);
      const h = Math.round(window.innerHeight * dpr);
      if (this._resizeTimer) clearTimeout(this._resizeTimer);
      this._resizeTimer = setTimeout(() => {
        if (Math.abs(this.scale.width - w) > 1 || Math.abs(this.scale.height - h) > 1) {
          this.scale.setGameSize(w, h);
        }
        this.relayout(w, h);
      }, 80);
    };
    window.addEventListener('resize', this._onWindowResize);
    window.addEventListener('orientationchange', this._onWindowResize);
  }

  relayout(w, h) {
    this.view = this._computeView();
    this.scope.layoutForSize(this.view.w, this.view.h, this.view.dpr);
    const touch = this.touchMode;
    this.hud.destroy();
    this.hud = new Hud(this, this.level, this.view);
    this.hud.setTouchMode(touch);
    this.hud.onFire = () => this.shoot();
    this.hud.onZoom = (dir) => this.zoomBy(dir);
    this.hud.layer.setVisible(this.phase !== 'briefing');
    if (this.intro) {
      this.intro.destroy();
      this.intro = new IntroPanel(this, this.level, this.view);
    }
    if (this.resultVisible && this._lastResultArgs) {
      this.resultPanel.destroy();
      this.resultPanel = new ResultPanel(this, this.view);
      this.resultPanel.show(this._lastResultArgs);
    }
  }

  /* ------------------------------------------------------------------ */
  /* 特效                                                                */
  /* ------------------------------------------------------------------ */

  spawnImpact(wx, wy) {
    const g = this.add.graphics();
    g.setPosition(wx, wy);
    g.fillStyle(0x2b2a26, 0.9);
    g.fillCircle(0, 0, 3);
    g.lineStyle(1.6, 0xd9cfb6, 0.5);
    g.strokeCircle(0, 0, 6);
    this.worldRoot.add(g);
    const parts = [];
    for (let i = 0; i < 7; i++) {
      const p = this.add.graphics();
      p.setPosition(wx, wy);
      p.fillStyle(i % 2 ? 0xe8dcc0 : 0xb9a98c, 0.85);
      p.fillCircle(0, 0, 2.2);
      this.worldRoot.add(p);
      const a = Math.random() * Math.PI * 2;
      const d = 12 + Math.random() * 18;
      this.tweens.add({
        targets: p, x: wx + Math.cos(a) * d, y: wy + Math.sin(a) * d,
        alpha: 0, duration: 380 + Math.random() * 200, onComplete: () => p.destroy(),
      });
      parts.push(p);
    }
  }

  spawnBurst(wx, wy, color) {
    const burst = this.add.graphics();
    burst.setPosition(wx, wy);
    burst.lineStyle(2.6, color, 0.95);
    burst.strokeCircle(0, 0, 10);
    this.worldRoot.add(burst);
    this.tweens.add({
      targets: burst, scale: 3.4, alpha: 0, duration: 480, ease: 'Quad.easeOut',
      onComplete: () => burst.destroy(),
    });
    for (let i = 0; i < 12; i++) {
      const p = this.add.graphics();
      p.setPosition(wx, wy);
      p.fillStyle(color, 0.9);
      p.fillCircle(0, 0, 2 + Math.random() * 2.2);
      this.worldRoot.add(p);
      const a = Math.random() * Math.PI * 2;
      const d = 18 + Math.random() * 34;
      this.tweens.add({
        targets: p, x: wx + Math.cos(a) * d, y: wy + Math.sin(a) * d,
        alpha: 0, duration: 420 + Math.random() * 260, onComplete: () => p.destroy(),
      });
    }
  }

  /* ------------------------------------------------------------------ */
  /* 调试 / 自动化接口                                                    */
  /* ------------------------------------------------------------------ */

  _bindDebug() {
    const scene = this;
    window.__SNIPER__ = {
      ready: true,
      state: () => scene.debugState(),
      props: () => scene.debugProps(),
      civilians: () => scene.debugCivilians(),
      level: () => ({
        name: scene.level.name,
        timeLimit: scene.timeLimit,
        bullets: scene.level.bullets,
        targetCount: scene.level.targetCount,
        alienIds: scene.level.alienIds,
        propCount: scene.props.length,
        civilianCount: scene.civilians.length,
      }),
      buttons: () => scene.resultPanel?.buttons?.map((b) => ({ ...b })) ?? [],
      ui: () => ({
        touch: scene.hud.touchVisible,
        fire: { ...scene.hud.firePos, r: scene.hud.fireR },
        zoomIn: { ...scene.hud.zoomInPos },
        zoomOut: { ...scene.hud.zoomOutPos },
        widths: { mission: scene.hud.missionH, status: scene.hud.statusH },
      }),
      start: () => scene.startGame(),
      restart: () => scene.restartGame(),
      focus: (x, y, z) => scene.scope.focusOn(x, y, z),
      aimWorld: () => scene.scope.aimWorld(),
    };
  }

  debugState() {
    return {
      phase: this.phase,
      timeLeft: this.timeLeft,
      timeLimit: this.timeLimit,
      bullets: this.bullets,
      found: this.found,
      targetCount: this.level.targetCount,
      civilianHits: this.civilianHits,
      shots: this.shots,
      score: this.score,
      elapsed: this.elapsed,
      zoom: this.scope.zoom,
      targetZoom: this.scope.targetZoom,
      mode: this.scope.mode,
      reticle: { x: this.scope.reticleX, y: this.scope.reticleY },
      aim: this.scope.aimWorld(),
      view: { w: this.view.w, h: this.view.h, dpr: this.view.dpr, cssW: this.view.cssW, cssH: this.view.cssH },
      result: this.resultVisible ? { success: this.phase === 'won', reason: this.failReason } : null,
      touchMode: this.touchMode,
      bestScore: this.save?.bestScore ?? 0,
      wins: this.save?.wins ?? 0,
      intro: !!this.intro,
    };
  }

  debugProps() {
    return this.props.map((p) => {
      const c = p.getCenterWorld();
      return {
        id: p.propId,
        kind: p.kind,
        alien: p.alien,
        revealed: p.revealed,
        x: p.x,
        y: p.y,
        hit: p.getHitRectWorld(),
        center: c,
        screen: this.scope.worldToScreen(c.x, c.y),
      };
    });
  }

  debugCivilians() {
    return this.civilians.map((c) => {
      const head = c.getHeadWorld();
      return {
        id: c.citizenId, name: c.displayName, alive: c.state === 'walk',
        x: c.x, y: c.y, head, screen: this.scope.worldToScreen(head.x, head.y),
      };
    });
  }
}
