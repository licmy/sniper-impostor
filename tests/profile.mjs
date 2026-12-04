/** 渲染性能采样：进入狙击模式后测量真实帧率 */
import { launchChromium, sleep } from './cdp.mjs';

const EXE = process.env.CHROME_EXE || 'D:\\软件\\网络工具\\CentBrowser\\chrome.exe';
const URL = process.env.BASE_URL || 'http://127.0.0.1:5175/';
const { client, cleanup } = await launchChromium(EXE, {
  headless: true, port: 9357, width: 1440, height: 900,
});
try {
  await client.setViewport(1440, 900);
  await client.navigate(URL + '?debug=1');
  await client.waitFor('!!(window.__SNIPER__ && window.__SNIPER__.ready)', 20000);
  await sleep(900);
  await client.eval('__SNIPER__.start()');
  await sleep(900);
  const measure = async (label) => {
    const f0 = await client.eval('__SNIPER_GAME__.loop.frame');
    await sleep(3000);
    const f1 = await client.eval('__SNIPER_GAME__.loop.frame');
    console.log(`${label}: ${((f1 - f0) / 3).toFixed(1)} fps`);
  };
  await measure('狙击模式 1x');
  await client.eval('__SNIPER__.focus(800, 500, 3.2)');
  await sleep(700);
  await measure('狙击模式 3.2x');
} finally {
  await cleanup();
}
