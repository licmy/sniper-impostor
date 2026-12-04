/**
 * 极简 WebAudio 音效合成器：不依赖任何外部音频文件。
 * 首次用户手势后才创建 AudioContext，避免浏览器自动播放策略报错。
 */
export class Sfx {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
    this._ready = false;
  }

  unlock() {
    if (!this.enabled) return;
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) {
          this.enabled = false;
          return;
        }
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.5;
        this.master.connect(this.ctx.destination);
        this._ready = true;
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch (err) {
      this.enabled = false;
    }
  }

  _now() {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  _noise(duration, gain, filterFreq, type = 'lowpass') {
    const ctx = this.ctx;
    const len = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, this._now());
    g.gain.exponentialRampToValueAtTime(0.0001, this._now() + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start();
    src.stop(this._now() + duration + 0.02);
  }

  _tone(freq, duration, gain, type = 'sine', slideTo = null) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, this._now());
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, this._now() + duration);
    g.gain.setValueAtTime(0.0001, this._now());
    g.gain.exponentialRampToValueAtTime(gain, this._now() + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, this._now() + duration);
    osc.connect(g);
    g.connect(this.master);
    osc.start();
    osc.stop(this._now() + duration + 0.02);
  }

  shot() {
    if (!this._ready) return;
    try {
      this._noise(0.22, 0.9, 1400);
      this._tone(110, 0.18, 0.55, 'triangle', 42);
    } catch (e) {
      /* 音效失败不影响游戏 */
    }
  }

  hit() {
    if (!this._ready) return;
    try {
      this._tone(880, 0.09, 0.25, 'square');
      this._tone(1320, 0.12, 0.18, 'square');
    } catch (e) {
      /* ignore */
    }
  }

  miss() {
    if (!this._ready) return;
    try {
      this._noise(0.08, 0.25, 600);
    } catch (e) {
      /* ignore */
    }
  }

  penalty() {
    if (!this._ready) return;
    try {
      this._tone(220, 0.28, 0.3, 'sawtooth', 110);
    } catch (e) {
      /* ignore */
    }
  }

  win() {
    if (!this._ready) return;
    try {
      const base = 523.25;
      [0, 4, 7, 12].forEach((semi, i) => {
        const ctx = this.ctx;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = base * Math.pow(2, semi / 12);
        const t = this._now() + i * 0.11;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.3, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
        osc.connect(g);
        g.connect(this.master);
        osc.start(t);
        osc.stop(t + 0.45);
      });
    } catch (e) {
      /* ignore */
    }
  }

  lose() {
    if (!this._ready) return;
    try {
      this._tone(330, 0.5, 0.3, 'sawtooth', 110);
    } catch (e) {
      /* ignore */
    }
  }

  tick() {
    if (!this._ready) return;
    try {
      this._tone(1200, 0.04, 0.1, 'square');
    } catch (e) {
      /* ignore */
    }
  }

  zoom() {
    if (!this._ready) return;
    try {
      this._tone(660, 0.06, 0.06, 'sine', 780);
    } catch (e) {
      /* ignore */
    }
  }
}
