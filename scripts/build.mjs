/**
 * 构建包装脚本。
 * 部分 Windows 环境下 esbuild 无法删除系统临时目录中的文件（Access is denied），
 * 这里把 TEMP/TMP 指向项目内 .tmp 目录，保证 npm run build 稳定可用。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = path.join(root, '.tmp');
fs.mkdirSync(tmp, { recursive: true });
process.env.TEMP = tmp;
process.env.TMP = tmp;
process.env.TMPDIR = tmp;

const { build } = await import('vite');
await build({ root, configFile: path.join(root, 'vite.config.js') });
