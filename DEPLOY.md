# 部署说明

## ✅ 已上线（永久 HTTPS 地址）

**https://licmy.github.io/sniper-impostor/**

- 托管：GitHub Pages（`gh-pages` 分支）
- 源码仓库：<https://github.com/licmy/sniper-impostor>
- 已用真实浏览器打开验证：桌面 1440×900、手机竖屏 390×844 均能正常加载与游玩
- 分享方式：直接把网址发到微信 / QQ，朋友用手机流量打开即可，无需安装、无需登录

## 以后更新线上版本

```bash
npm run build
# 把 dist 推到 gh-pages 分支（需要本机已通过 Git 授权登录 GitHub）
git -C .tmp/gh-pages push https://github.com/licmy/sniper-impostor.git HEAD:gh-pages --force
```

更简单的做法（与首次部署相同的脚本，token 可选）：

```bash
node scripts/deploy-ghpages.mjs <token> sniper-impostor
# 或手动：把 dist 的内容复制到 .tmp/gh-pages 后 commit + push
```

GitHub Pages 会在 30–60 秒内自动重新构建，刷新线上地址即可看到新版本。

## 为什么选 GitHub Pages

- 纯静态站点，`dist` 使用相对路径，放在 `/仓库名/` 子路径下也能正常加载
- 免费、永久、自动 HTTPS、不需要服务器/数据库
- 已在本机用 `node tests/serve-dist.mjs` 模拟子路径部署跑完全部 55 项端到端测试

## 其它可选托管

| 平台 | 说明 |
| --- | --- |
| Netlify | 登录后把 `sniper-impostor.zip` 拖到 <https://app.netlify.com/drop>，得到 `https://xxx.netlify.app` |
| Vercel | 导入 GitHub 仓库即可；注意账号可能需要额外验证 |

> Netlify 的**匿名** Drop（未登录）只有 1 小时有效期且带访问密码，不适合分享。

## 本地验证

```bash
npm run build
node tests/serve-dist.mjs        # http://127.0.0.1:4180/sniper-impostor/
npm run test:e2e                 # 真实浏览器 55 项端到端测试
```
