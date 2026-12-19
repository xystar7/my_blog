# 法律博客|姚鑫淼个人博客

千禧年 PC（Windows XP Luna 风格）个人博客，银白 + 蓝主题。
Astro 纯静态输出，无后端，可直接部署到 GitHub Pages；配套一个纯前端管理后台，站长可以在网页里写文章、上传图片、改代码。

## 栏目

| 栏目 | 地址 | 说明 |
| --- | --- | --- |
| 导航页 | `/` | 首页，栏目入口 + 最新文章 |
| 个人简介 | `/about` | 自我介绍、技能、时间线 |
| 文章 | `/posts`、`/posts/<文件名>` | 列表支持搜索、分类、标签筛选 |
| 友情链接 | `/links` | 分组友链 |
| 留言板 | `/guestbook` | 已审核留言 + 提交表单 |
| 媒体浏览 | `/media` | 站点公开图片墙，点击查看大图、切换与打开原图 |
| 管理后台 | `/admin/` | 写文章、传图片、改代码、管理留言与友链 |

栏目通过窗口右上角的导航栏切换。

## 目录结构

```
astro.config.mjs          Astro 配置（site / base 支持环境变量）
src/
  content.config.ts       内容集合定义
  content/posts/*.md      文章（frontmatter + Markdown）
  data/site.json          站点配置：标题、导航、仓库信息、留言设置
  data/profile.json       个人简介
  data/links.json         友情链接
  data/guestbook.json     留言
  layouts/BaseLayout.astro  桌面 + 窗口 + 菜单栏 + 工具栏 + 任务栏
  components/             Icon / Navbar / Panel / PostRow
  pages/                  各栏目页面
  lib/                    路径与文章相关的工具函数
public/
  styles/xp.css           主题样式（纯 CSS，无图片素材）
  admin/                  管理后台（index.html / admin.js / admin.css）
  uploads/                上传的图片
.github/workflows/deploy.yml  自动构建并发布到 GitHub Pages
```

## 部署到 GitHub Pages

1. 在 GitHub 新建仓库（公开仓库才能免费使用 Pages），把本目录全部文件推送上去，分支用 `main`。
2. 仓库 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。
3. 推送后 Actions 会自动构建发布，地址为：
   - 仓库名是 `你的用户名.github.io`：`https://你的用户名.github.io/`
   - 其他仓库名：`https://你的用户名.github.io/仓库名/`（`base` 由 workflow 自动注入，无需手改）
4. 打开 `src/data/site.json`，把 `repo.owner`、`repo.name`、`siteUrl` 改成自己的，提交即可。

当前已绑定自定义域名 `https://yaoxinmiao.cn`：在仓库 **Settings → Pages → Custom domain** 填写 `yaoxinmiao.cn` 并保存，在域名服务商处把根域名 `@` 的 A 记录指向 GitHub Pages 的四个 IP、`www` 的 CNAME 指向 `xystar7.github.io`。代码里 `.github/workflows/deploy.yml` 的 `SITE_URL` 为 `https://yaoxinmiao.cn`、`BASE_PATH` 为 `/`，`src/data/site.json` 的 `siteUrl` 与 `basePath` 同步修改。本仓库通过 GitHub Actions 发布，不需要、也不应依赖 `public/CNAME` 文件。

## 管理后台怎么用

后台地址是站点的 `/admin/`。它是纯前端页面，直接调用 GitHub API 读写仓库，所以需要：

1. 在 GitHub 申请令牌：**Settings → Developer settings → Personal access tokens → Fine-grained tokens**，
   只授权博客仓库，权限勾选 **Contents: Read and write**、**Actions: Read-only**、**Issues: Read and write**。
2. 打开 `/admin/`，填写仓库所有者、仓库名、分支（`main`）和令牌，点「连接仓库」。
3. 令牌只保存在浏览器本地（localStorage / sessionStorage），不会上传到任何第三方服务器；公共电脑上请勾选「仅本次会话保存」。

后台功能：

- **文章**：新建、编辑、删除 Markdown 文章，带 Markdown 预览；
- **留言**：新增、回复、删除留言；一键从带 `guestbook` 标签的 GitHub Issue 导入并关闭 Issue；
- **友链**：分组增删改；
- **媒体**：拖拽上传图片到 `public/uploads/`，一键复制 Markdown 链接，或直接把某张图片设为个人简介头像；
- **站点数据**：表单化编辑 `src/data/*.json`；编辑「个人简介 profile.json」时可预览头像，点击「从媒体库选择」挑选图片，或清除头像后保存；
- **代码**：浏览仓库内文本文件并直接修改提交（样式、页面、布局、配置都可以）。

每次保存都是一次 Git 提交，随后 GitHub Actions 自动重新构建发布，一般 1–3 分钟后生效。

### 导入外部文件写文章

后台「文章 → 新建文章」右上角有「导入文件」按钮，支持选择 `.docx`、`.txt`、`.md` 和 `.html` 文件，单文件最大 20 MB。旧版 `.doc` 请先在 Word 中另存为 `.docx`。

- 导入在浏览器本地完成：会尽量读取标题、正文以及可识别的摘要、日期、分类、标签和草稿，并把内容填进当前文章表单；**导入不会直接发布**，检查无误后仍要点击「保存并提交」。
- `.txt` 支持 UTF-8、带 BOM 的 UTF-16 和常见的 GB18030 编码；`.md` 支持 YAML frontmatter；`.html` 会提取 `article` / `main` 正文并清理脚本、样式和危险链接。
- `.docx` 里的常见图片（PNG、JPEG、GIF、WebP、AVIF、BMP、SVG）会先变成正文中的临时标记，保存时自动上传到 `public/uploads/` 并替换成站内链接。复杂 Word 排版、文本框、艺术字等转换后可能变简单，请以预览结果为准。

## 媒体浏览与个人简介头像

- 媒体浏览页 `/media` 在构建时扫描 `public/uploads/` 中的图片（png / jpg / gif / webp / svg / avif / bmp），按文件名倒序展示；后台上传新图并完成部署后会自动出现。
- 个人简介头像保存在 `src/data/profile.json` 的 `avatarImage` 字段。它可以是 `/uploads/图片名` 站内路径或完整图片 URL；留空时继续显示 `avatarText` 文字头像。
- 设置头像有两种方式：在后台「媒体」里点某张图片的「设为头像」直接提交；或在「站点数据 → 个人简介 profile.json」中点击「从媒体库选择」，预览满意后点「保存并提交」。

## 留言板的提交方式

站点是纯静态的，访客没有令牌，无法直接写仓库，所以提供两种方式（在 `src/data/site.json` 的 `guestbook` 里配置）：

1. **默认**：访客提交时打开一个预填好的 GitHub Issue（自动带 `guestbook` 标签），站长在后台「从 Issue 导入」；
2. **表单接口**：配置 `guestbook.submitEndpoint`（任意支持 POST JSON 的表单服务），留言直接发到该地址，再由站长在后台录入。

## 本地预览（可选）

需要 Node.js 22.23.4 或更高版本。

```bash
npm install
npm run dev      # 本地预览，默认 http://localhost:4321
npm run build    # 构建静态文件到 dist/
npm run preview  # 预览构建结果
```

本地预览时后台同样可用（仍然通过 GitHub API 提交），也可以直接用编辑器改文件。

## 注意事项

- 文章文件名建议用英文小写加连字符，它会成为文章地址的一部分。
- 正文里的图片地址请用后台「复制链接」生成的带 `base` 前缀的绝对路径，否则项目站点下会失效。
- 草稿（`draft: true`）在正式构建时不会显示，只在 `npm run dev` 时可见。
