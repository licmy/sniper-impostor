/**
 * 通过 Netlify Drop（无需账号）上传 dist 的 zip，并验证公网地址。
 * 做法：点击页面上的“choose a file”，用 CDP 拦截文件选择器并注入 zip。
 * 用法：node scripts/deploy-netlify.mjs [zip路径]
 */
import path from 'node:path';
import fs from 'node:fs';
import { launchChromium, sleep } from '../tests/cdp.mjs';

const EXE = process.env.CHROME_EXE || 'D:\\软件\\网络工具\\CentBrowser\\chrome.exe';
const ZIP = path.resolve(process.argv[2] || 'sniper-impostor.zip');

if (!fs.existsSync(ZIP)) {
  console.error('找不到 zip:', ZIP);
  process.exit(1);
}
console.log('上传文件:', ZIP, (fs.statSync(ZIP).size / 1024).toFixed(0) + ' KB');

const { client, errors, cleanup } = await launchChromium(EXE, {
  headless: true,
  port: 9363,
  width: 1440,
  height: 900,
});
const log = (...a) => console.log(...a);

try {
  await client.setViewport(1440, 900);
  await client.send('Page.setInterceptFileChooserDialog', { enabled: true });
  let chooser = null;
  client.on('Page.fileChooserOpened', (ev) => { chooser = ev; });

  await client.navigate('https://app.netlify.com/drop');
  await client.waitFor(`document.body.innerText.includes('Drop here')`, 30000);
  await sleep(800);

  const diag = await client.eval(`(() => {
    const inputs = [...document.querySelectorAll('input')].map(i => ({type:i.type, accept:i.accept, dir:i.webkitdirectory, id:i.id, cls:i.className}));
    const cands = [];
    for (const el of document.querySelectorAll('*')) {
      const t = (el.textContent || '').trim();
      if (t.length > 0 && t.length < 40 && /choose a file|^file$|choose a folder|^folder$/i.test(t)) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) cands.push({tag: el.tagName, text: t, x: r.x + r.width/2, y: r.y + r.height/2});
      }
    }
    return { inputs, cands: cands.slice(0, 12) };
  })()`);
  log('inputs:', JSON.stringify(diag.inputs));
  log('cands:', JSON.stringify(diag.cands));

  // 点击“choose a file”
  const cand = diag.cands.find((c) => /choose a file/i.test(c.text)) || diag.cands.find((c) => /^file$/i.test(c.text));
  if (!cand) throw new Error('找不到“选择文件”入口');
  log('点击:', JSON.stringify(cand));
  await client.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cand.x, y: cand.y });
  await sleep(120);
  await client.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: cand.x, y: cand.y, button: 'left', buttons: 1, clickCount: 1 });
  await client.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: cand.x, y: cand.y, button: 'left', buttons: 0, clickCount: 1 });
  await sleep(1500);
  log('chooser:', chooser ? JSON.stringify(chooser) : 'null');

  if (chooser && chooser.backendNodeId) {
    await client.send('DOM.setFileInputFiles', { backendNodeId: chooser.backendNodeId, files: [ZIP] });
    log('已注入 zip');
  } else {
    const doc = await client.send('DOM.getDocument', { depth: -1 });
    const q = await client.send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: 'input[type=file]' });
    log('fallback input nodeId:', q.nodeId);
    if (q.nodeId) await client.send('DOM.setFileInputFiles', { nodeId: q.nodeId, files: [ZIP] });
    else throw new Error('没有可用的文件输入框');
    log('已通过 input 注入 zip');
  }

  let url = null;
  let lastText = '';
  for (let i = 0; i < 90; i++) {
    await sleep(1000);
    const info = await client.eval(`(() => {
      const text = document.body ? document.body.innerText : '';
      const m = text.match(/https:\\/\\/[a-z0-9-]+\\.netlify\\.app/i);
      return { href: location.href, url: m ? m[0] : null, text: text.slice(0, 600) };
    })()`);
    lastText = info.text;
    if (info.url) { url = info.url; break; }
    if (i % 6 === 0) log(`等待部署… ${i}s`, info.href, '|', JSON.stringify(info.text.slice(0, 140)));
  }
  log('部署 URL:', url);
  log('页面文本:', JSON.stringify(lastText.slice(0, 500)));
  await client.screenshot(path.resolve('artifacts/deploy-netlify.png'));

  if (url) {
    await client.navigate(url);
    await sleep(3500);
    const ready = await client.eval('!!(window.__SNIPER__ && window.__SNIPER__.ready)');
    log('公网游戏 ready =', ready);
    await client.screenshot(path.resolve('artifacts/deploy-live.png'));
    fs.writeFileSync(path.resolve('artifacts/deploy-result.json'), JSON.stringify({ url, ready, at: new Date().toISOString() }, null, 2));
  } else {
    fs.writeFileSync(path.resolve('artifacts/deploy-result.json'), JSON.stringify({ url: null, text: lastText, at: new Date().toISOString() }, null, 2));
  }
  log('页面错误:', JSON.stringify(errors.filter((e) => !/favicon|net::ERR_|Content Security Policy/i.test(e.text ?? ''))));
} catch (e) {
  console.error('部署脚本异常:', e.message);
  try { await client.screenshot(path.resolve('artifacts/deploy-error.png')); } catch {}
} finally {
  await cleanup();
}
