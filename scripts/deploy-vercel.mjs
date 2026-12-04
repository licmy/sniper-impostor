/**
 * 通过 Vercel REST API 直接部署 dist（无需安装 Vercel CLI）。
 * 用法：
 *   node scripts/deploy-vercel.mjs <token>
 *   或设置环境变量 VERCEL_TOKEN
 */
import fs from 'node:fs';
import path from 'node:path';

const token = process.env.VERCEL_TOKEN || process.argv[2];
if (!token) {
  console.error('缺少 Vercel Token：node scripts/deploy-vercel.mjs <token>');
  process.exit(1);
}
const DIST = path.resolve('dist');
if (!fs.existsSync(path.join(DIST, 'index.html'))) {
  console.error('dist 不存在，请先 npm run build');
  process.exit(1);
}

const files = [];
function walk(dir, base = '') {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const rel = base ? `${base}/${entry.name}` : entry.name;
    if (entry.isDirectory()) walk(full, rel);
    else {
      files.push({
        file: rel,
        data: fs.readFileSync(full).toString('base64'),
        encoding: 'base64',
      });
    }
  }
}
walk(DIST);
console.log(`准备部署 ${files.length} 个文件（${(files.reduce((a, f) => a + f.data.length, 0) / 1024 / 1024).toFixed(2)} MB base64）`);

const H = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

async function api(url, init = {}) {
  const res = await fetch(`https://api.vercel.com${url}`, { ...init, headers: { ...H, ...(init.headers || {}) } });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* 非 JSON */ }
  if (!res.ok) {
    throw new Error(`Vercel API ${url} 失败: ${res.status} ${text.slice(0, 300)}`);
  }
  return json;
}

try {
  const body = {
    name: 'sniper-impostor',
    files,
    target: 'production',
    projectSettings: { framework: null },
  };
  const dep = await api('/v13/deployments?forceNew=1', { method: 'POST', body: JSON.stringify(body) });
  console.log('部署已创建:', dep.id, dep.url);

  let state = dep.readyState || 'QUEUED';
  for (let i = 0; i < 60 && state !== 'READY' && state !== 'ERROR'; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const d = await api(`/v13/deployments/${dep.id}`);
    state = d.readyState;
    console.log(`  ${i * 2 + 2}s: ${state}`);
  }
  if (state !== 'READY') throw new Error('部署未就绪: ' + state);

  let prodUrl = dep.alias?.[0] ? `https://${dep.alias[0]}` : null;
  try {
    const project = await api('/v9/projects/sniper-impostor');
    if (project?.alias?.length) prodUrl = `https://${project.alias[0]}`;
    else if (project?.latestDeployments?.length) {
      const latest = project.latestDeployments[0];
      prodUrl = `https://${latest.alias?.[0] || latest.url}`;
    }
  } catch (e) {
    console.log('读取项目别名失败（可忽略）:', e.message);
  }
  if (!prodUrl) prodUrl = `https://${dep.url}`;
  console.log('永久地址:', prodUrl);

  const direct = `https://${dep.url}`;
  const r = await fetch(direct, { redirect: 'follow' });
  console.log('直连检查:', direct, r.status);

  fs.writeFileSync(
    path.resolve('artifacts/deploy-vercel.json'),
    JSON.stringify({ deploymentId: dep.id, url: direct, prodUrl, state, at: new Date().toISOString() }, null, 2)
  );
  console.log('已写入 artifacts/deploy-vercel.json');
} catch (e) {
  console.error('部署失败:', e.message);
  process.exit(1);
}
