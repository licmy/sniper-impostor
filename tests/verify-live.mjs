/** 验证公网 GitHub Pages 上的游戏可正常加载与游玩 */
import path from 'node:path';
import fs from 'node:fs';
import { launchChromium, sleep } from './cdp.mjs';

const URL = process.argv[2] || 'https://licmy.github.io/sniper-impostor/';
const { client, errors, cleanup } = await launchChromium(
  process.env.CHROME_EXE || 'D:\\软件\\网络工具\\CentBrowser\\chrome.exe',
  { headless: true, port: 9370, width: 1440, height: 900 }
);
try {
  await client.setViewport(1440, 900);
  const res = await client.send('Page.navigate', { url: URL });
  console.log('navigate:', JSON.stringify(res));
  const ok = await client.waitFor('!!(window.__SNIPER__ && window.__SNIPER__.ready)', 30000).catch(() => false);
  console.log('ready:', ok);
  if (ok) {
    console.log('title:', await client.eval('document.title'));
    console.log('state:', JSON.stringify(await client.eval('__SNIPER__.state()')));
    console.log('level:', JSON.stringify(await client.eval('__SNIPER__.level()')));
    await client.screenshot(path.resolve('artifacts/live-desktop.png'));

    // 手机竖屏
    await client.setViewport(390, 844, { mobile: true, deviceScaleFactor: 2 });
    await client.navigate(URL);
    await client.waitFor('!!(window.__SNIPER__ && window.__SNIPER__.ready)', 30000);
    await sleep(800);
    console.log('mobile state:', JSON.stringify(await client.eval('__SNIPER__.state()')));
    await client.screenshot(path.resolve('artifacts/live-mobile.png'));
  } else {
    await client.screenshot(path.resolve('artifacts/live-fail.png'));
    console.log('page text:', JSON.stringify((await client.eval('document.body ? document.body.innerText.slice(0,300) : ""'))));
  }
  console.log('errors:', JSON.stringify(errors.filter((e) => !/favicon|net::ERR_/i.test(e.text ?? ''))));
  fs.writeFileSync(path.resolve('artifacts/live-result.json'), JSON.stringify({ url: URL, ready: ok, at: new Date().toISOString() }, null, 2));
} catch (e) {
  console.error('验证异常:', e.message);
} finally {
  await cleanup();
}
