// Astro 配置 —— 法律博客|姚鑫淼个人博客
// site / base 支持两种方式（优先级从高到低）：
//   1. 环境变量 SITE_URL / BASE_PATH（GitHub Actions 自动注入）
//   2. src/data/site.json 里的 siteUrl / basePath（可在管理后台直接改）
import { defineConfig } from 'astro/config';
import { readFileSync } from 'node:fs';

const siteConfig = JSON.parse(
  readFileSync(new URL('./src/data/site.json', import.meta.url), 'utf8')
);

const site = process.env.SITE_URL || siteConfig.siteUrl || 'https://example.github.io';
const base = process.env.BASE_PATH || siteConfig.basePath || '/';

export default defineConfig({
  site,
  base,
  output: 'static',
  // 部署到 GitHub Pages 项目站点时，base 必须与仓库名一致，见 README
  trailingSlash: 'ignore',
  // Astro 7 默认 'jsx' 会吞掉行内元素之间的空格，这里保持经典行为
  compressHTML: true,
  build: {
    format: 'directory'
  }
});
