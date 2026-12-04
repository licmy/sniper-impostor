/**
 * 通过 GitHub REST + git 把项目发布到 GitHub Pages（永久免费）。
 * 用法：node scripts/deploy-ghpages.mjs <token> [仓库名]
 * token 需要 classic: repo + workflow；fine-grained: Contents/Administration/Pages 读写。
 *
 * 做的事：
 *  1. 用 token 识别账号，创建（或复用）公开仓库
 *  2. 推送源码到 main
 *  3. 把 dist 推到 gh-pages 分支
 *  4. 开启 GitHub Pages（gh-pages 根目录）
 *  5. 轮询构建完成，输出公网地址并做一次 HTTP 校验
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';

const token = process.env.GITHUB_TOKEN || process.argv[2];
const repoName = process.argv[3] || 'sniper-impostor';
if (!token) {
  console.error('缺少 GitHub Token：node scripts/deploy-ghpages.mjs <token> [repo]');
  process.exit(1);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const redact = (v) => String(v ?? '').split(token).join('***');
const H = {
  Authorization: `Bearer ${token}`,
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  'User-Agent': 'sniper-impostor-deploy',
};

async function api(url, init = {}) {
  const res = await fetch(`https://api.github.com${url}`, {
    ...init,
    headers: { ...H, ...(init.headers || {}) },
  });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* ignore */ }
  return { ok: res.ok, status: res.status, json, text };
}

function sh(args, opts = {}) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...opts });
}

let remoteAdded = false;
try {
  const me = await api('/user');
  if (!me.ok) throw new Error(`token 无效: ${me.status} ${me.text.slice(0, 200)}`);
  const login = me.json.login;
  console.log('账号:', login);

  // 1. 仓库
  let repo = await api(`/repos/${login}/${repoName}`);
  if (!repo.ok) {
    const created = await api('/user/repos', {
      method: 'POST',
      body: JSON.stringify({
        name: repoName,
        private: false,
        description: '星际狙击：伪装者 —— 用狙击镜在街景中找出伪装成环境物件的外星人',
        homepage: `https://${login}.github.io/${repoName}/`,
        has_issues: true,
        has_wiki: false,
      }),
    });
    if (!created.ok) throw new Error(`建仓库失败: ${created.status} ${created.text.slice(0, 300)}`);
    repo = created;
  } else {
    console.log('仓库已存在，复用');
  }
  const full = repo.json.full_name;
  const remote = `https://x-access-token:${token}@github.com/${full}.git`;

  // 2. 推送源码
  try { sh(['remote', 'remove', 'origin']); } catch { /* ignore */ }
  sh(['remote', 'add', 'origin', remote]);
  remoteAdded = true;
  sh(['push', 'origin', 'HEAD:main', '--force']);
  console.log('源码已推送到 main');

  // 3. 发布 dist 到 gh-pages
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gh-pages-'));
  const dist = path.resolve('dist');
  for (const entry of fs.readdirSync(dist, { withFileTypes: true })) {
    const src = path.join(dist, entry.name);
    const dst = path.join(tmp, entry.name);
    fs.cpSync(src, dst, { recursive: true });
  }
  fs.writeFileSync(path.join(tmp, '.nojekyll'), '');
  sh(['init', '-q'], { cwd: tmp });
  sh(['checkout', '-q', '-b', 'gh-pages'], { cwd: tmp });
  sh(['add', '-A'], { cwd: tmp });
  sh(
    ['-c', 'user.name=sniper-deploy', '-c', 'user.email=deploy@example.com', 'commit', '-q', '-m', 'deploy: 静态站点'],
    { cwd: tmp }
  );
  sh(['push', remote, 'HEAD:gh-pages', '--force'], { cwd: tmp });
  console.log('构建产物已推送到 gh-pages');
  fs.rmSync(tmp, { recursive: true, force: true });

  // 4. 开启 Pages
  const pagesBody = JSON.stringify({ source: { branch: 'gh-pages', path: '/' } });
  let pages = await api(`/repos/${full}/pages`);
  if (!pages.ok) {
    const created = await api(`/repos/${full}/pages`, { method: 'POST', body: pagesBody });
    if (!created.ok) throw new Error(`开启 Pages 失败: ${created.status} ${created.text.slice(0, 300)}`);
    pages = created;
  } else {
    await api(`/repos/${full}/pages`, { method: 'PUT', body: pagesBody });
  }
  const htmlUrl = pages.json?.html_url || `https://${login}.github.io/${repoName}/`;
  console.log('Pages 地址:', htmlUrl);

  // 5. 等构建完成并校验
  let ok = false;
  for (let i = 0; i < 40; i++) {
    await sleep(5000);
    const st = await api(`/repos/${full}/pages`);
    const status = st.json?.status;
    console.log(`  ${(i + 1) * 5}s: status=${status}`);
    if (status === 'built' || status === 'building') {
      try {
        const r = await fetch(htmlUrl + '?t=' + Date.now(), { redirect: 'follow' });
        if (r.ok) {
          const html = await r.text();
          if (html.includes('game-root') || html.includes('assets/')) { ok = true; break; }
        }
      } catch { /* retry */ }
    }
  }
  console.log(ok ? '线上页面校验通过' : '页面可能仍在构建，请稍后打开');

  fs.writeFileSync(
    path.resolve('artifacts/deploy-github-pages.json'),
    JSON.stringify({ repo: full, url: htmlUrl, verified: ok, at: new Date().toISOString() }, null, 2)
  );
  console.log('完成。把地址发给朋友即可：', htmlUrl);
} catch (e) {
  console.error('部署失败:', redact(e.message));
  process.exitCode = 1;
} finally {
  if (remoteAdded) { try { sh(['remote', 'remove', 'origin']); } catch { /* ignore */ } }
}
