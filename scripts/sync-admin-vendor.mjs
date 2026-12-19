import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const vendorDir = path.join(rootDir, 'public', 'admin', 'vendor');

await mkdir(vendorDir, { recursive: true });

await copyFile(
  path.join(rootDir, 'node_modules', 'mammoth', 'mammoth.browser.min.js'),
  path.join(vendorDir, 'mammoth.browser.min.js'),
);
await copyFile(
  path.join(rootDir, 'node_modules', 'turndown', 'dist', 'turndown.js'),
  path.join(vendorDir, 'turndown.js'),
);

const gfmPath = path.join(
  rootDir,
  'node_modules',
  '@joplin',
  'turndown-plugin-gfm',
  'lib',
  'turndown-plugin-gfm.cjs.js',
);
const gfmSource = await readFile(gfmPath, 'utf8');
const gfmBundle = [
  '/* turndown-plugin-gfm 1.0.71 (MIT) - browser wrapper */',
  '(function (root) {',
  "  'use strict';",
  '  var exports = {};',
  gfmSource,
  '  root.turndownPluginGfm = exports;',
  "})(typeof globalThis !== 'undefined' ? globalThis : window);",
  '',
].join('\n');
await writeFile(path.join(vendorDir, 'turndown-plugin-gfm.js'), gfmBundle, 'utf8');

await copyFile(
  path.join(rootDir, 'node_modules', 'mammoth', 'LICENSE'),
  path.join(vendorDir, 'LICENSE-mammoth.txt'),
);
await copyFile(
  path.join(rootDir, 'node_modules', 'turndown', 'LICENSE'),
  path.join(vendorDir, 'LICENSE-turndown.txt'),
);
await copyFile(
  path.join(rootDir, 'node_modules', '@joplin', 'turndown-plugin-gfm', 'LICENSE'),
  path.join(vendorDir, 'LICENSE-turndown-plugin-gfm.txt'),
);

console.log('已更新 public/admin/vendor/ 下的浏览器依赖。');
