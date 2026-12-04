# 部署说明（公网 HTTPS 永久地址）

构建产物在 `dist/`，纯静态、相对路径，已验证可放在域名根目录或子路径（如 GitHub Pages 的 `/仓库名/`）。

> 当前的线上临时地址（Netlify 匿名 Drop）**1 小时后自动失效**，只能用来预览，不适合分享。
> Vercel 账号被要求额外验证时无法自动部署，需要你本人完成账号恢复。

以下三种方式任选一种，得到的都是永久免费 HTTPS 地址，朋友用手机流量也能直接玩。

---

## 方式 1：GitHub Pages（无需 token 的手动版，约 2 分钟）

1. 打开 <https://github.com/new>，仓库名填 `sniper-impostor`，选 **Public**，不要勾选任何初始化文件，点 Create repository。
2. 在新仓库页面点 **uploading an existing file**，把 `dist` 文件夹里的**全部内容**拖进去：
   - `index.html`
   - `assets/` 整个文件夹
   - `favicon.svg`
   然后点 **Commit changes**。
3. 进入仓库 **Settings → Pages**：
   - Source 选 **Deploy from a branch**
   - Branch 选 **main**，目录选 **/(root)**，点 **Save**。
4. 等约 1 分钟，访问：

   `https://<你的 GitHub 用户名>.github.io/sniper-impostor/`

   如果 404，等 1–2 分钟再刷新；首次启用 Pages 需要一点时间。

---

## 方式 2：GitHub Pages（自动版，需要 Token）

1. 打开 <https://github.com/settings/tokens> → **Generate new token (classic)**：
   - Note 随意，Expiration 随意
   - 勾选 **repo** 和 **workflow**
2. 把 token 发给我，我会执行：

   ```bash
   node scripts/deploy-ghpages.mjs <token> sniper-impostor
   ```

   脚本会自动：建公开仓库 → 推送源码到 `main` → 把 `dist` 推到 `gh-pages` 分支 →
   开启 Pages → 等待构建 → 校验线上页面，最后输出 `https://<用户名>.github.io/sniper-impostor/`。
   完成后你可以随时在 GitHub 删除该 token。

---

## 方式 3：Netlify 正式账号（免费）

1. 打开 <https://app.netlify.com/signup> 注册/登录（邮箱或 GitHub）。
2. 登录后打开 <https://app.netlify.com/drop>，把项目根目录的 `sniper-impostor.zip`
   （或 `dist` 文件夹）拖进去。
3. 得到形如 `https://sniper-impostor.netlify.app` 的永久地址。

> 注意：未登录时的匿名 Drop 站点只有 1 小时有效期且带密码，登录后上传才是永久的。

---

## 本地验证构建产物

```bash
npm run build
node tests/serve-dist.mjs        # http://127.0.0.1:4180/sniper-impostor/
```

这个服务器模拟 GitHub Pages 的子路径部署，55 项端到端测试在该地址下全部通过。
