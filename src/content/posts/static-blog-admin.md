---
title: "静态博客怎么拥有管理后台"
description: "没有服务器、没有数据库，一个纯静态站点如何让站长上传文章、修改代码。"
pubDate: 2026-12-06
category: "技术"
tags: ["Astro", "GitHub", "静态站点"]
---

静态站点的优点很干脆：便宜、快、不会被数据库拖垮。缺点同样干脆——没有后端，就没有「后台」。

但只要把 GitHub 当成存储层，后台就成立了。

## 思路：浏览器直接向仓库提交

GitHub 提供了一套内容 API：

| 操作 | 接口 |
| --- | --- |
| 读取文件 | `GET /repos/{owner}/{repo}/contents/{path}` |
| 写入文件 | `PUT /repos/{owner}/{repo}/contents/{path}` |
| 删除文件 | `DELETE /repos/{owner}/{repo}/contents/{path}` |
| 列出目录 | `GET /repos/{owner}/{repo}/contents/{dir}` |

管理后台是一个纯前端页面，站长在里面填一个 GitHub 令牌，后台就用上面这几个接口读写仓库。提交之后，GitHub Actions 自动重新构建并发布。

整个过程没有任何服务器参与。

## 令牌怎么存

令牌只保存在浏览器本地存储里，不上传任何第三方。申请令牌时建议用细粒度令牌（Fine-grained PAT），只授权这一个仓库的「Contents: 读写」权限。

## 内容存在哪

- 文章：`src/content/posts/*.md`，带 frontmatter；
- 站点信息、简介、友链、留言：`src/data/*.json`；
- 图片：`public/uploads/`；
- 样式与页面代码：`src/styles/`、`src/pages/`、`src/layouts/`。

后台的「代码」页可以浏览并直接修改上面这些文件，改完提交即可。

## 留言板怎么办

访客没有令牌，不能直接写仓库。所以留言走两条路：

1. 如果配置了表单端点，留言直接 POST 过去；
2. 否则生成一个预填好的 GitHub Issue 链接，访客点一下就能提交。

站长在后台点「从 Issue 导入」，留言就进了 `guestbook.json`，重新部署后全站可见。

## 小结

静态不等于简陋。把 Git 当数据库，把 API 当后端，一个纯静态博客也能有完整的内容管理。
