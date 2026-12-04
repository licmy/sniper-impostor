/** 视觉检查：高倍镜截取两个伪装目标，便于人工核对破绽是否可辨 */
import path from 'node:path';
import { launchChromium, sleep } from './cdp.mjs';

const EXE = process.env.CHROME_EXE || 'D:\\软件\\网络工具\\CentBrowser\\chrome.exe';
const URL = process.env.BASE_URL || 'http://127.0.0.1:5175/';
const out = (n) => path.resolve('artifacts', n);

const { client, errors, cleanup } = await launchChromium(EXE, {
  headless: true, port: 9356, width: 1440, height: 900,
});
try {
  await client.setViewport(1440, 900);
  await client.navigate(URL + '?debug=1');
  await client.waitFor('!!(window.__SNIPER__ && window.__SNIPER__.ready)', 20000);
  await sleep(600);
  await client.screenshot(out('inspect-overview.png'));

  await client.eval('__SNIPER__.start()');
  await sleep(700);

  const props = await client.eval('__SNIPER__.props()');
  const aliens = props.filter((p) => p.alien);
  for (const a of aliens) {
    await client.eval(`__SNIPER__.focus(${a.center.x}, ${a.center.y}, 3.4)`);
    await sleep(700);
    await client.screenshot(out(`inspect-${a.id}.png`));
  }
  // 对照：普通物件
  const normal = props.find((p) => p.kind === 'tree' && !p.alien);
  if (normal) {
    await client.eval(`__SNIPER__.focus(${normal.center.x}, ${normal.center.y}, 3.4)`);
    await sleep(700);
    await client.screenshot(out('inspect-normal-tree.png'));
  }
  console.log('aliens:', aliens.map((a) => `${a.id}:${a.kind}`).join(', '));
  console.log('errors:', JSON.stringify(errors.filter((e) => !/favicon|net::ERR_/i.test(e.text ?? ''))));
} catch (e) {
  console.error(e);
} finally {
  await cleanup();
}
