/**
 * 极简 Chrome DevTools Protocol 客户端。
 * 直接启动本机 Chromium（CentBrowser）并通过 --remote-debugging-port 控制，
 * 用于真实浏览器中的鼠标 / 滚轮 / 触屏事件与截图验证。
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class CdpClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.id = 0;
    this.pending = new Map();
    this.handlers = new Map();
    this.closed = false;
  }

  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('WebSocket 连接超时')), 15000);
      this.ws.onopen = () => {
        clearTimeout(timer);
        resolve();
      };
      this.ws.onerror = (e) => {
        clearTimeout(timer);
        reject(new Error('WebSocket 连接失败: ' + (e?.message ?? 'unknown')));
      };
    });
    this.ws.onmessage = (ev) => this._onMessage(JSON.parse(ev.data));
    this.ws.onclose = () => {
      this.closed = true;
      for (const { reject } of this.pending.values()) reject(new Error('CDP 连接已关闭'));
      this.pending.clear();
    };
  }

  _onMessage(msg) {
    if (msg.id !== undefined && this.pending.has(msg.id)) {
      const { resolve, reject } = this.pending.get(msg.id);
      this.pending.delete(msg.id);
      if (msg.error) reject(new Error(`${msg.error.message} (${msg.error.code})`));
      else resolve(msg.result);
      return;
    }
    if (msg.method) {
      const list = this.handlers.get(msg.method) ?? [];
      for (const fn of list) {
        try {
          fn(msg.params);
        } catch (e) {
          console.error('handler error', e);
        }
      }
    }
  }

  send(method, params = {}, timeoutMs = 20000) {
    if (this.closed) return Promise.reject(new Error('CDP 已关闭'));
    const id = ++this.id;
    const payload = JSON.stringify({ id, method, params });
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP 超时: ${method}`));
      }, timeoutMs);
      this.pending.set(id, {
        resolve: (v) => {
          clearTimeout(timer);
          resolve(v);
        },
        reject: (e) => {
          clearTimeout(timer);
          reject(e);
        },
      });
      this.ws.send(payload);
    });
  }

  on(event, fn) {
    if (!this.handlers.has(event)) this.handlers.set(event, []);
    this.handlers.get(event).push(fn);
  }

  async eval(expression, { awaitPromise = true } = {}) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise,
      userGesture: true,
    });
    if (res.exceptionDetails) {
      const d = res.exceptionDetails;
      throw new Error(
        `页面脚本异常: ${d.text} ${d.exception?.description ?? ''}`.trim()
      );
    }
    return res.result?.value;
  }

  async waitFor(expression, timeoutMs = 15000, intervalMs = 120) {
    const start = Date.now();
    let last;
    while (Date.now() - start < timeoutMs) {
      try {
        last = await this.eval(expression);
        if (last) return last;
      } catch (e) {
        last = e.message;
      }
      await sleep(intervalMs);
    }
    throw new Error(`等待条件超时: ${expression} (最后一次: ${last})`);
  }

  async setViewport(width, height, { mobile = false, deviceScaleFactor = 1 } = {}) {
    await this.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor,
      mobile,
      screenWidth: width,
      screenHeight: height,
    });
  }

  async setTouch(enabled) {
    await this.send('Emulation.setTouchEmulationEnabled', {
      enabled,
      maxTouchPoints: enabled ? 5 : 1,
    });
  }

  async navigate(url) {
    const loaded = new Promise((resolve) => {
      const fn = () => resolve();
      this.on('Page.loadEventFired', fn);
      setTimeout(resolve, 12000);
    });
    await this.send('Page.navigate', { url });
    await loaded;
  }

  async screenshot(file) {
    const res = await this.send('Page.captureScreenshot', { format: 'png' });
    const buf = Buffer.from(res.data, 'base64');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, buf);
    return file;
  }

  async mouseMove(x, y) {
    await this.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved', x, y, button: 'none', buttons: 0,
    });
  }

  async mouseClick(x, y, button = 'left') {
    await this.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved', x, y, button: 'none', buttons: 0,
    });
    await sleep(40);
    await this.send('Input.dispatchMouseEvent', {
      type: 'mousePressed', x, y, button, buttons: 1, clickCount: 1,
    });
    await sleep(50);
    await this.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased', x, y, button, buttons: 0, clickCount: 1,
    });
  }

  async mouseWheel(x, y, deltaY) {
    await this.send('Input.dispatchMouseEvent', {
      type: 'mouseWheel', x, y, deltaX: 0, deltaY, button: 'none', buttons: 0,
    });
  }

  async touchStart(points) {
    await this.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: points.map((p) => ({ x: p.x, y: p.y, id: p.id ?? 0, radiusX: 6, radiusY: 6, force: 1 })),
    });
  }

  async touchMove(points) {
    await this.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: points.map((p) => ({ x: p.x, y: p.y, id: p.id ?? 0, radiusX: 6, radiusY: 6, force: 1 })),
    });
  }

  async touchEnd() {
    await this.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }

  close() {
    try {
      this.ws?.close();
    } catch {
      /* ignore */
    }
  }
}

async function fetchJson(url) {
  const res = await fetch(url);
  return res.json();
}

/**
 * 启动 Chromium 并返回页面级 CDP 客户端与清理函数。
 */
export async function launchChromium(exe, { headless = true, port = 9333, width = 1440, height = 900 } = {}) {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sniper-cdp-'));
  const args = [
    headless ? '--headless' : '--start-normal',
    '--remote-debugging-port=' + port,
    '--user-data-dir=' + userDataDir,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--disable-background-networking',
    '--disable-sync',
    '--ignore-gpu-blocklist',
    '--enable-gpu',
    '--enable-unsafe-swiftshader',
    '--use-angle=d3d11',
    '--hide-scrollbars',
    '--mute-audio',
    '--window-size=' + width + ',' + height,
    '--window-position=60,60',
    'about:blank',
  ];
  const child = spawn(exe, args, { stdio: 'ignore', windowsHide: true });
  child.on('error', (e) => console.error('浏览器启动错误:', e.message));

  let version = null;
  for (let i = 0; i < 100; i++) {
    try {
      version = await fetchJson(`http://127.0.0.1:${port}/json/version`);
      if (version?.webSocketDebuggerUrl) break;
    } catch {
      /* retry */
    }
    await sleep(150);
  }
  if (!version?.webSocketDebuggerUrl) {
    child.kill();
    throw new Error('无法连接到浏览器的调试端口');
  }

  let targets = [];
  for (let i = 0; i < 60; i++) {
    targets = await fetchJson(`http://127.0.0.1:${port}/json/list`);
    if (targets.some((t) => t.type === 'page')) break;
    await sleep(150);
  }
  const pageTarget = targets.find((t) => t.type === 'page');
  if (!pageTarget) {
    child.kill();
    throw new Error('浏览器没有可用的页面目标');
  }

  const client = new CdpClient(pageTarget.webSocketDebuggerUrl);
  await client.connect();
  await client.send('Page.enable');
  await client.send('Runtime.enable');
  await client.send('Log.enable');

  const errors = [];
  client.on('Runtime.exceptionThrown', (p) => {
    const d = p.exceptionDetails;
    errors.push({
      type: 'exception',
      text: d.exception?.description ?? d.text,
    });
  });
  client.on('Runtime.consoleAPICalled', (p) => {
    if (p.type === 'error') {
      errors.push({
        type: 'console',
        text: p.args.map((a) => a.value ?? a.description ?? a.type).join(' '),
      });
    }
  });
  client.on('Log.entryAdded', (p) => {
    if (p.entry.level === 'error') {
      errors.push({ type: 'log', text: p.entry.text, url: p.entry.url });
    }
  });

  const cleanup = async () => {
    client.close();
    try {
      child.kill();
    } catch {
      /* ignore */
    }
    await sleep(300);
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {
      /* ignore */
    }
  };

  return { client, child, errors, cleanup, version, port };
}

export { sleep };
