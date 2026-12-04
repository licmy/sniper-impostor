/**
 * 《星际狙击：伪装者》端到端测试（真实浏览器 + 真实鼠标 / 滚轮 / 触屏事件）。
 *
 * 覆盖：
 *  - 全景简报 → 狙击镜
 *  - 真实坐标瞄准、缩放锚点、边缘平移
 *  - 射击普通物件惩罚、命中外星人、双目标通关
 *  - 结算、存档、再来一局
 *  - 弹药耗尽失败、超时失败、查看目标
 *  - 手机竖屏 / 横屏、平板竖屏 / 横屏（无强制旋转）
 *  - 生产构建 + 子路径部署
 */
import fs from 'node:fs';
import path from 'node:path';
import { launchChromium, sleep } from './cdp.mjs';

const EXE = process.env.CHROME_EXE || 'D:\\软件\\网络工具\\CentBrowser\\chrome.exe';
const BASE = process.env.BASE_URL || 'http://127.0.0.1:5175/';
const ART = path.resolve('artifacts');
fs.mkdirSync(ART, { recursive: true });

const results = [];
let failed = 0;
const check = (name, cond, detail = '') => {
  const ok = !!cond;
  results.push({ name, ok, detail });
  if (!ok) failed++;
  console.log(`${ok ? '  ✅ PASS' : '  ❌ FAIL'}  ${name}${detail ? `  —  ${detail}` : ''}`);
};
const approx = (a, b, tol) => Math.abs(a - b) <= tol;
const state = (c) => c.eval('__SNIPER__.state()');
const props = (c) => c.eval('__SNIPER__.props()');

async function canvasInfo(client) {
  return client.eval(`(() => {
    const c = document.querySelector('canvas');
    if (!c) return null;
    const r = c.getBoundingClientRect();
    const s = __SNIPER_GAME__.scale;
    return { left: r.left, top: r.top, width: r.width, height: r.height, gw: s.width, gh: s.height, cssW: innerWidth, cssH: innerHeight };
  })()`);
}
const toCss = (info, gx, gy) => ({
  x: info.left + (gx / info.gw) * info.width,
  y: info.top + (gy / info.gh) * info.height,
});

async function startGame(client, info) {
  const p = toCss(info, info.gw / 2, info.gh / 2);
  await client.mouseClick(p.x, p.y);
  await sleep(700);
}

async function main() {
  const { client, errors, cleanup, version } = await launchChromium(EXE, {
    headless: true, port: 9352, width: 1440, height: 900,
  });
  try {
    console.log('浏览器:', version?.Browser ?? 'unknown');
    await client.setViewport(1440, 900);
    await client.navigate(BASE);
    await client.waitFor('!!(window.__SNIPER__ && window.__SNIPER__.ready)', 25000);
    await sleep(700);

    /* ---------------- 可部署性 / 基础 ---------------- */
    check('无强制旋转提示（DOM 中不存在）', await client.eval(`!document.getElementById('rotate-hint')`));
    const rect = await canvasInfo(client);
    check('画布铺满窗口', rect && approx(rect.width, rect.cssW, 2) && approx(rect.height, rect.cssH, 2),
      JSON.stringify(rect));

    const level = await client.eval('__SNIPER__.level()');
    console.log('  关卡:', JSON.stringify(level));
    check('第一关有 2 个伪装目标', level.targetCount === 2);
    check('环境物件 ≥ 15', level.propCount >= 15, `${level.propCount} 个`);
    check('弹药有限（6 发）', level.bullets === 6);
    check('倒计时 150 秒', level.timeLimit === 150);
    check('存在无辜市民', level.civilianCount >= 2, `${level.civilianCount} 人`);

    const allProps = await props(client);
    check('外星人伪装物件唯一且为 2 个', allProps.filter((p) => p.alien).length === 2,
      allProps.filter((p) => p.alien).map((p) => `${p.id}:${p.kind}`).join(','));
    check('物件种类丰富', new Set(allProps.map((p) => p.kind)).size >= 8,
      [...new Set(allProps.map((p) => p.kind))].join(','));

    const s0 = await state(client);
    check('开局为全景简报', s0.phase === 'briefing' && s0.mode === 'overview' && s0.intro === true);
    await client.screenshot(path.join(ART, 'n01-intro.png'));

    /* ---------------- 进入狙击镜 ---------------- */
    await startGame(client, rect);
    const s1 = await state(client);
    check('点击开始进入狙击模式', s1.phase === 'playing' && s1.mode === 'scope', `${s1.phase}/${s1.mode}`);
    check('计时开始走动', s1.timeLeft < 150 && s1.timeLeft > 140, s1.timeLeft.toFixed(1));
    check('开局子弹为 6', s1.bullets === 6);
    await client.screenshot(path.join(ART, 'n02-scope.png'));

    /* ---------------- 鼠标瞄准 ---------------- */
    const bench = (await props(client)).find((p) => p.id === 'bench-1');
    let p = toCss(rect, bench.screen.x, bench.screen.y);
    await client.mouseMove(p.x, p.y);
    await sleep(200);
    const aim = await state(client);
    check('鼠标移动后准星跟随', approx(aim.reticle.x, bench.screen.x, 3) && approx(aim.reticle.y, bench.screen.y, 3),
      `准星 ${aim.reticle.x.toFixed(0)},${aim.reticle.y.toFixed(0)} / 物件 ${bench.screen.x.toFixed(0)},${bench.screen.y.toFixed(0)}`);
    check('瞄准点对应真实世界坐标', approx(aim.aim.x, bench.center.x, 8) && approx(aim.aim.y, bench.center.y, 8),
      `aim ${aim.aim.x.toFixed(0)},${aim.aim.y.toFixed(0)} / 物件 ${bench.center.x.toFixed(0)},${bench.center.y.toFixed(0)}`);

    /* ---------------- 射击普通物件 ---------------- */
    const before = await state(client);
    p = toCss(rect, bench.screen.x, bench.screen.y);
    await client.mouseClick(p.x, p.y);
    await sleep(500);
    const afterObj = await state(client);
    check('射击扣除子弹', afterObj.bullets === before.bullets - 1, `${before.bullets} -> ${afterObj.bullets}`);
    check('射中普通物件扣时间', before.timeLeft - afterObj.timeLeft >= 2.8,
      `${(before.timeLeft - afterObj.timeLeft).toFixed(2)}s`);
    check('射中普通物件不算命中目标', afterObj.found === 0);

    /* ---------------- 缩放 ---------------- */
    const center = toCss(rect, rect.gw / 2, rect.gh / 2);
    await client.mouseMove(center.x, center.y);
    await sleep(150);
    const z0 = await state(client);
    for (let i = 0; i < 4; i++) {
      await client.mouseWheel(center.x, center.y, -240);
      await sleep(120);
    }
    await sleep(800);
    const z1 = await state(client);
    check('滚轮放大生效', z1.zoom > z0.zoom + 0.6, `${z0.zoom.toFixed(2)} -> ${z1.zoom.toFixed(2)}`);
    check('放大锚点不跳变', approx(z1.aim.x, z0.aim.x, 8) && approx(z1.aim.y, z0.aim.y, 8),
      `aim ${z1.aim.x.toFixed(0)},${z1.aim.y.toFixed(0)}`);

    // 边缘平移
    const edge = toCss(rect, 12, rect.gh / 2);
    await client.mouseMove(edge.x, edge.y);
    await sleep(900);
    const pan = await state(client);
    check('准星靠近边缘时视野平移', Math.abs(pan.aim.x - z1.aim.x) > 5,
      `x ${z1.aim.x.toFixed(0)} -> ${pan.aim.x.toFixed(0)}`);

    /* ---------------- 命中外星人 1 ---------------- */
    const alienTree = (await props(client)).find((q) => q.alien && q.kind === 'tree');
    await client.eval(`__SNIPER__.focus(${alienTree.center.x}, ${alienTree.center.y}, 2.6)`);
    await sleep(600);
    const f1 = await state(client);
    check(
      '查看目标时准星落在伪装物件命中框内',
      f1.aim.x >= alienTree.hit.x && f1.aim.x <= alienTree.hit.x + alienTree.hit.w &&
        f1.aim.y >= alienTree.hit.y && f1.aim.y <= alienTree.hit.y + alienTree.hit.h,
      `aim ${f1.aim.x.toFixed(0)},${f1.aim.y.toFixed(0)} / 目标中心 ${alienTree.center.x.toFixed(0)},${alienTree.center.y.toFixed(0)}`
    );
    await client.screenshot(path.join(ART, 'n03-alien-tree.png'));

    p = toCss(rect, f1.reticle.x, f1.reticle.y);
    await client.mouseClick(p.x, p.y);
    await sleep(700);
    const hit1 = await state(client);
    check('命中外星人计数 +1', hit1.found === 1, String(hit1.found));
    check('命中后仍继续游戏', hit1.phase === 'playing');
    check('外星人已揭示', (await props(client)).find((q) => q.id === alienTree.id).revealed === true);

    /* ---------------- 命中外星人 2 → 通关 ---------------- */
    const alienBoard = (await props(client)).find((q) => q.alien && q.kind === 'billboard');
    await client.eval(`__SNIPER__.focus(${alienBoard.center.x}, ${alienBoard.center.y}, 2.8)`);
    await sleep(600);
    await client.screenshot(path.join(ART, 'n04-alien-board.png'));
    const f2 = await state(client);
    p = toCss(rect, f2.reticle.x, f2.reticle.y);
    await client.mouseClick(p.x, p.y);
    await client.waitFor('__SNIPER__.state().phase === "won"', 5000);
    await client.waitFor('__SNIPER__.state().result', 6000);
    await sleep(600);
    const win = await state(client);
    check('找齐 2 个目标后通关', win.phase === 'won' && win.found === 2);
    check('结算界面出现', !!win.result && win.result.success === true);
    check('通关写入存档', win.bestScore > 0 && win.bestScore === win.score, `best=${win.bestScore}`);
    check('评分包含时间奖励', win.score > 1000, String(win.score));
    const winBtns = await client.eval('__SNIPER__.buttons()');
    check('结算提供“再来一局”', winBtns.some((b) => b.id === 'restart'));
    await client.screenshot(path.join(ART, 'n05-victory.png'));

    /* ---------------- 再来一局 ---------------- */
    const rb = winBtns.find((b) => b.id === 'restart');
    p = toCss(rect, rb.x + rb.w / 2, rb.y + rb.h / 2);
    await client.mouseClick(p.x, p.y);
    await sleep(1500);
    const again = await state(client);
    check('再来一局直接重开且状态重置', again.phase === 'playing' && again.bullets === 6 && again.found === 0,
      `${again.phase} bullets=${again.bullets}`);
    check('重新开始后计时重置', again.timeLeft > 145, again.timeLeft.toFixed(1));

    /* ---------------- 弹药耗尽失败 ---------------- */
    const sky = toCss(rect, rect.gw * 0.5, rect.gh * 0.12);
    for (let i = 0; i < 6; i++) {
      await client.mouseClick(sky.x, sky.y);
      await sleep(420);
    }
    await client.waitFor('__SNIPER__.state().phase === "lost"', 6000);
    await client.waitFor('__SNIPER__.state().result', 6000);
    await sleep(400);
    const lose = await state(client);
    check('弹药耗尽触发失败', lose.phase === 'lost' && lose.bullets === 0);
    check('失败原因为弹药', /弹药/.test(lose.result?.reason ?? ''), lose.result?.reason ?? '');
    const loseBtns = await client.eval('__SNIPER__.buttons()');
    check('失败结算提供查看目标', loseBtns.some((b) => b.id === 'reveal'));
    await client.screenshot(path.join(ART, 'n06-defeat.png'));

    /* ---------------- 查看目标位置 ---------------- */
    const rev = loseBtns.find((b) => b.id === 'reveal');
    p = toCss(rect, rev.x + rev.w / 2, rev.y + rev.h / 2);
    await client.mouseClick(p.x, p.y);
    await sleep(800);
    const reveal = await state(client);
    check('查看目标时面板收起并放大', !reveal.result && reveal.zoom > 2, `zoom=${reveal.zoom.toFixed(2)}`);
    await client.screenshot(path.join(ART, 'n07-reveal.png'));
    await sleep(3000);
    check('查看目标后回到结算', !!(await state(client)).result);

    /* ---------------- 超时失败 ---------------- */
    await client.navigate(BASE + '?time=6');
    await client.waitFor('!!(window.__SNIPER__ && window.__SNIPER__.ready)', 20000);
    await sleep(500);
    const shortLevel = await client.eval('__SNIPER__.level()');
    check('测试用时间参数生效', shortLevel.timeLimit === 6, String(shortLevel.timeLimit));
    const rect2 = await canvasInfo(client);
    await startGame(client, rect2);
    await client.waitFor('__SNIPER__.state().phase === "lost"', 12000);
    await sleep(1200);
    const timeout = await state(client);
    check('倒计时归零触发失败', timeout.phase === 'lost');
    check('失败原因为超时', /时间/.test(timeout.result?.reason ?? ''), timeout.result?.reason ?? '');
    await client.screenshot(path.join(ART, 'n08-timeout.png'));

    /* ---------------- 手机竖屏 ---------------- */
    await client.setViewport(390, 844, { mobile: true, deviceScaleFactor: 2 });
    await client.setTouch(true);
    await client.navigate(BASE);
    await client.waitFor('!!(window.__SNIPER__ && window.__SNIPER__.ready)', 20000);
    await sleep(800);
    const mrect = await canvasInfo(client);
    check('手机竖屏：画布铺满且无旋转提示', mrect && approx(mrect.width, 390, 2) && approx(mrect.height, 844, 2) &&
      (await client.eval(`!document.getElementById('rotate-hint')`)), JSON.stringify(mrect));
    check('手机竖屏：内部按设备像素比渲染', mrect.gw === 780 && mrect.gh === 1688, `${mrect.gw}x${mrect.gh}`);
    await client.screenshot(path.join(ART, 'n09-mobile-portrait-intro.png'));

    // 触摸点击开始
    const mc = toCss(mrect, mrect.gw / 2, mrect.gh / 2);
    await client.touchStart([{ x: mc.x, y: mc.y }]);
    await sleep(60);
    await client.touchEnd();
    await sleep(900);
    const ms = await state(client);
    check('手机竖屏：触摸开始游戏', ms.phase === 'playing' && ms.mode === 'scope');
    const ui = await client.eval('__SNIPER__.ui()');
    check('手机竖屏：显示触屏开火 / 缩放按钮', ui.touch === true);

    // 拖动瞄准
    const startP = toCss(mrect, mrect.gw * 0.5, mrect.gh * 0.5);
    await client.touchStart([{ x: startP.x, y: startP.y }]);
    await sleep(60);
    await client.touchMove([{ x: startP.x - 50, y: startP.y + 40 }]);
    await sleep(80);
    await client.touchEnd();
    await sleep(300);
    const drag = await state(client);
    check('手机竖屏：拖动移动狙击镜', Math.abs(drag.reticle.x - mrect.gw / 2) > 50,
      `reticle x=${drag.reticle.x.toFixed(0)}`);

    // 轻点开火
    const skyTouch = toCss(mrect, mrect.gw * 0.5, mrect.gh * 0.14);
    const b0 = await state(client);
    await client.touchStart([{ x: skyTouch.x, y: skyTouch.y }]);
    await sleep(60);
    await client.touchEnd();
    await sleep(500);
    const b1 = await state(client);
    check('手机竖屏：轻点屏幕射击', b1.bullets === b0.bullets - 1, `${b0.bullets} -> ${b1.bullets}`);

    // 开火按钮
    const fire = toCss(mrect, ui.fire.x, ui.fire.y);
    const b2 = await state(client);
    await client.touchStart([{ x: fire.x, y: fire.y }]);
    await sleep(70);
    await client.touchEnd();
    await sleep(500);
    const b3 = await state(client);
    check('手机竖屏：开火按钮可用', b3.bullets === b2.bullets - 1, `${b2.bullets} -> ${b3.bullets}`);

    // 缩放按钮
    const zi = toCss(mrect, ui.zoomIn.x, ui.zoomIn.y);
    const zA = (await state(client)).zoom;
    await client.touchStart([{ x: zi.x, y: zi.y }]);
    await sleep(70);
    await client.touchEnd();
    await sleep(500);
    const zB = await state(client);
    check('手机竖屏：缩放按钮可用', zB.zoom > zA + 0.1, `${zA.toFixed(2)} -> ${zB.zoom.toFixed(2)}`);
    await client.screenshot(path.join(ART, 'n10-mobile-portrait.png'));

    /* ---------------- 手机横屏 ---------------- */
    await client.setViewport(844, 390, { mobile: true, deviceScaleFactor: 2 });
    await client.navigate(BASE);
    await client.waitFor('!!(window.__SNIPER__ && window.__SNIPER__.ready)', 20000);
    await sleep(700);
    const lrect = await canvasInfo(client);
    check('手机横屏：画布铺满', lrect && approx(lrect.width, 844, 2) && approx(lrect.height, 390, 2), JSON.stringify(lrect));
    const lc = toCss(lrect, lrect.gw / 2, lrect.gh / 2);
    await client.touchStart([{ x: lc.x, y: lc.y }]);
    await sleep(60);
    await client.touchEnd();
    await sleep(800);
    check('手机横屏：触摸开始游戏', (await state(client)).phase === 'playing');
    await client.screenshot(path.join(ART, 'n11-mobile-landscape.png'));

    /* ---------------- 平板竖屏 / 横屏 ---------------- */
    for (const [w, h, name] of [[820, 1180, 'tablet-portrait'], [1180, 820, 'tablet-landscape']]) {
      await client.setViewport(w, h, { mobile: true, deviceScaleFactor: 2 });
      await client.navigate(BASE);
      await client.waitFor('!!(window.__SNIPER__ && window.__SNIPER__.ready)', 20000);
      await sleep(700);
      const tr = await canvasInfo(client);
      check(`平板 ${w}x${h}：画布铺满`, tr && approx(tr.width, w, 2) && approx(tr.height, h, 2), JSON.stringify(tr));
      const tc = toCss(tr, tr.gw / 2, tr.gh / 2);
      await client.touchStart([{ x: tc.x, y: tc.y }]);
      await sleep(60);
      await client.touchEnd();
      await sleep(800);
      check(`平板 ${w}x${h}：可开始游戏`, (await state(client)).phase === 'playing');
      await client.screenshot(path.join(ART, `n12-${name}.png`));
    }

    /* ---------------- 控制台 ---------------- */
    const realErrors = errors.filter((e) => !/favicon|ERR_ABORTED|net::ERR_/i.test(e.text ?? ''));
    check('浏览器控制台无 JS 错误', realErrors.length === 0, JSON.stringify(realErrors.slice(0, 4)));
  } catch (err) {
    console.error('\n测试执行异常:', err);
    failed++;
    try { await client.screenshot(path.join(ART, 'n99-error.png')); } catch {}
  } finally {
    await cleanup();
  }

  const passed = results.filter((r) => r.ok).length;
  console.log(`\n总计 ${results.length} 项，通过 ${passed} 项，失败 ${failed} 项`);
  fs.writeFileSync(
    path.join(ART, 'report.json'),
    JSON.stringify({ at: new Date().toISOString(), results }, null, 2)
  );
  process.exit(failed > 0 ? 1 : 0);
}

main();
