# 星际狙击：伪装者

**在线试玩：https://licmy.github.io/sniper-impostor/**（手机/平板/电脑直接打开）

一款可以分享给朋友的网页狙击游戏：外星人像变色龙一样伪装成街景的一部分（行道树、广告牌……），
玩家用狙击镜观察、放大、找出它们并开枪。纯前端静态站点，不需要服务器、账号或数据库。

- 技术栈：Phaser 3 + Vite + JavaScript
- 单机玩法，无后端
- 手机 / 平板 / 电脑自适应，横竖屏都能玩
- 所有场景与人物均为程序化实时绘制，没有用静态图片冒充游戏

## 运行

```bash
npm install
npm run dev        # 开发服务器 http://127.0.0.1:5175/ （仅本机可访问）
npm run build      # 生产构建到 dist/
npm run preview    # 预览构建产物 http://127.0.0.1:4175/
npm run test:e2e   # 真实浏览器端到端测试（需先启动 dev 或 preview 服务器）
```

> Windows 提示：部分环境不允许 esbuild 删除系统临时目录中的文件，
> 因此 `npm run build` 实际执行 `node scripts/build.mjs`，把临时目录指向项目内 `.tmp/`。

## 玩法（第一关 · 第七大道）

1. 开局先看到**完整街景**（全景模式），阅读目标与观察要点。
2. 点击屏幕进入狙击模式：圆形镜片跟随鼠标 / 手指，滚轮 / 双指 / 按钮放大（真实放大场景）。
3. 街上共有 22 个环境物件：树、广告牌、路灯、垃圾桶、长椅、灌木、花箱、消防栓、邮筒、
   雕塑、报刊亭、公交站、自行车、汽车，外加 3 名无辜市民。
4. 其中**2 个物件是外星人伪装**，破绽藏在物件本身：
   - 环境里不该出现的眼睛（纯黑、无高光，有时是第三只眼）；
   - 表面不自然的鳞片、裂缝或触须；
   - 放大后能看到极其缓慢的「呼吸」起伏。
5. 瞄准可疑物件点击开火：
   - 命中外星人：目标 +1、+500 分；两个都找到即通关（剩余时间换算奖励分）；
   - 射中普通物件：−3 秒、扣分，并提示那是什么；
   - 误伤市民：−8 秒、扣分，误伤 3 人任务失败；
   - 脱靶：−2 秒。
6. 6 发子弹、150 秒。时间耗尽或子弹耗尽且未找齐目标即失败。结算后可查看目标位置。

| 操作 | 桌面 | 手机 / 平板 |
| --- | --- | --- |
| 瞄准 | 移动鼠标，狙击镜跟随 | 手指拖动屏幕 |
| 缩放 | 鼠标滚轮 / `+` `-` | 双指缩放 / 右下角 `+` `−` |
| 开火 | 鼠标左键 | 「击发」按钮 或 轻点屏幕 |
| 重开 | `R` 键 / 结算按钮 | 结算按钮 |

放大后把准星移到屏幕边缘即可平移视野。

## 设备适配

- 画布始终铺满窗口，内部按 `CSS 像素 × 设备像素比（上限 2）` 渲染，高分屏更清晰。
- HUD 根据宽高比切换布局：竖屏为顶部堆叠，横屏 / 电脑为四角布局。
- **没有任何强制横屏 / 旋转提示**；手机竖屏、横屏、平板竖屏、横屏、电脑宽屏均可直接开玩。
- 鼠标与触屏事件同时支持（触屏轻点射击、拖动瞄准、双指缩放、按钮开火）。

## 项目结构

```
src/
  main.js                     入口：画布尺寸 = 窗口 CSS 尺寸 × DPR
  styles.css                  页面样式
  game/
    config.js                 世界尺寸 / 镜头参数 / 设备像素比 / 文案
    levels/level1.js          第一关数据：物件、伪装目标、市民、线索、限时与弹药
    entities/Citizen.js       无辜市民（行走、命中盒）
    entities/CamouflageProp.js可射击环境物件（伪装破绽、呼吸动画、命中盒、揭示）
    world/props.js            15 类环境物件的程序化绘制
    world/CityBackground.js   街景背景（烘焙为贴图）
    world/SceneBuilder.js     场景组装与前后遮挡排序
    ui/Scope.js               圆形镜片、真实放大、平移、准星、开火反馈
    ui/Hud.js                 自适应 HUD、弹药 / 目标 / 误伤 / 计时 / 触屏按钮
    ui/IntroPanel.js          全景简报与开始按钮
    ui/ResultPanel.js         成功 / 失败结算
    scenes/GameScene.js       流程、射击判定、惩罚、结算、窗口重排
    systems/Sfx.js            WebAudio 实时合成音效（无音频文件）
    systems/Save.js           localStorage 存档（最佳评分 / 通关次数）
tests/
  cdp.mjs                     极简 Chrome DevTools Protocol 客户端
  e2e.mjs                     55 项真实浏览器端到端测试
  smoke.mjs                   冒烟 + 截图
  inspect.mjs                 高倍镜视觉检查
  profile.mjs                 渲染开销测量
  serve-dist.mjs              本地静态服务器（模拟子路径部署）
scripts/build.mjs             构建包装（Windows 临时目录修正）
public/favicon.svg            站点图标
netlify.toml / vercel.json    部署配置
```

## 测试

`npm run test:e2e` 会启动无头 Chromium（默认本机 CentBrowser），真实发送鼠标移动、左键、滚轮、
触屏拖动 / 轻点 / 按钮事件，断言游戏状态并检查控制台错误。

覆盖 55 项：全景简报、进入狙击镜、鼠标瞄准、真实坐标命中、普通物件惩罚、滚动缩放的锚点、
边缘平移、两个目标逐个命中、通关结算、存档、再来一局、弹药耗尽、超时、查看目标、
手机竖屏 / 横屏、平板竖屏 / 横屏、无强制旋转提示、画布铺满、触屏射击与按钮。

环境变量：`BASE_URL`（默认 `http://127.0.0.1:5175/`）、`CHROME_EXE`。

调试接口 `window.__SNIPER__`：`state()`、`props()`、`civilians()`、`level()`、`buttons()`、`start()`、
`focus(x,y,zoom)`；`?time=秒数` 可改倒计时（5–900）用于测试超时流程，`?debug=1` 显示帧率。

## 部署成公网 HTTPS 网址

构建产物 `dist/` 是纯静态文件，`base` 使用相对路径，可直接部署到任何静态托管：

### 方式 A：Netlify（最快，推荐给“发给朋友就能玩”）

1. `npm run build` 生成 `dist/`。
2. 打开 <https://app.netlify.com/drop>，把 `dist` 文件夹整体拖进去。
3. 几秒后得到形如 `https://xxx-yyy.netlify.app` 的 HTTPS 网址，手机 / 微信 / QQ 直接打开即可。
4. 仓库里已提供 `netlify.toml`；也可以把项目推到 GitHub 后在 Netlify 连接仓库自动部署。

### 方式 B：Vercel

1. 把项目推到 GitHub（**需要你确认后**再创建公开仓库）。
2. <https://vercel.com/new> 导入仓库，框架会自动识别 Vite，构建命令 `npm run build`、输出目录 `dist`。
3. 部署完成后得到 `https://xxx.vercel.app` 的 HTTPS 网址。`vercel.json` 已写好。

### 方式 C：GitHub Pages（子路径部署）

1. 创建仓库并推送（**需要你确认**）。
2. 仓库已包含 `.github/workflows/deploy-pages.yml`：在仓库 Settings → Pages 选择 “GitHub Actions”，
   之后每次 push 到 `main` 都会自动构建并发布。
3. 网址形如 `https://<用户名>.github.io/<仓库名>/`，项目使用相对路径，放在子路径下也能正常加载。

### 本地验证构建产物（模拟子路径部署）

```bash
npm run build
node tests/serve-dist.mjs     # http://127.0.0.1:4180/sniper-impostor/
```

注意区分三种地址：
- `http://127.0.0.1:5175/`：只有本机能访问；
- `http://192.168.x.x:5175/`：同一局域网内可访问；
- 部署后得到的 `https://...`：任何网络下都能访问（朋友用手机流量也能玩）。

## 已知限制

- 目前只有第一关；场景为城市街道，后续可增加公园、商场、学校等不同布局。
- 无背景音乐；音效为程序合成。
- 无排行榜 / 账号（单机存档在浏览器 localStorage）。
- 高倍镜放大时远景背景为 1.5 倍烘焙贴图，会略有柔化；可交互物件保持矢量清晰。
