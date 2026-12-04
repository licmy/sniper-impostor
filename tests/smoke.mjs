/** 冒烟检查：打开游戏，截图全景与狙击镜，打印状态 */
import path from 'node:path';
import { launchChromium, sleep } from './cdp.mjs';

const EXE = process.env.CHROME_EXE || 'D:\\软件\\网络工具\\CentBrowser\\chrome.exe';
const URL = process.argv[2] || 'http://127.0.0.1:5175/';
const out = (n) => path.resolve('artifacts', n);

const { client, errors, cleanup } = await launchChromium(EXE, {
  headless: true, port: 9350, width: 1440, height: 900,
});
try {
  await client.setViewport(1440, 900);
  await client.navigate(URL);
  await client.waitFor('!!(window.__SNIPER__ && window.__SNIPER__.ready)', 20000);
  await sleep(800);
  console.log('state:', JSON.stringify(await client.eval('__SNIPER__.state()')));
  console.log('level:', JSON.stringify(await client.eval('__SNIPER__.level()')));
  console.log('props:', (await client.eval('__SNIPER__.props()')).length);
  await client.screenshot(out('new-01-intro.png'));

  // 点击开始（真实鼠标）
  const rect = await client.eval(`(() => { const r = document.querySelector('canvas').getBoundingClientRect(); return {left:r.left, top:r.top, width:r.width, height:r.height}; })()`);
  const g = await client.eval('__SNIPER_GAME__.scale.width');
  const toCss = (gx, gy) => ({ x: rect.left + (gx / g) * rect.width, y: rect.top + (gy / g) * rect.height });
  const c = toCss(g / 2, (await client.eval('__SNIPER_GAME__.scale.height')) / 2);
  await client.mouseClick(c.x, c.y);
  await sleep(900);
  console.log('after start:', JSON.stringify(await client.eval('__SNIPER__.state()')));
  await client.screenshot(out('new-02-scope.png'));

  // 缩放
  for (let i = 0; i < 3; i++) {
    await client.mouseWheel(c.x, c.y, -240);
    await sleep(160);
  }
  await sleep(700);
  console.log('zoomed:', JSON.stringify(await client.eval('__SNIPER__.state()')));
  await client.screenshot(out('new-03-zoom.png'));
  console.log('errors:', JSON.stringify(errors.filter((e) => !/favicon|net::ERR_/i.test(e.text ?? ''))));
} catch (e) {
  console.error('smoke failed:', e);
  try { await client.screenshot(out('new-99-error.png')); } catch {}
  console.log('errors:', JSON.stringify(errors));
} finally {
  await cleanup();
}
