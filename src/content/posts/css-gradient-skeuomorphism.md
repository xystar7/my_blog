---
title: "CSS 渐变做拟物界面的几个技巧"
description: "不借助图片素材，只用渐变、边框和阴影做出千禧年桌面质感。"
pubDate: 2026-11-08
category: "技术"
tags: ["CSS", "设计"]
---

做复古界面最省事的办法是找素材图，但图片一多就难以统一，也不方便在后台直接改。纯 CSS 反而更可控。

## 技巧一：竖向渐变 + 顶部高光

老界面的按钮、标题栏几乎都是「上亮下暗」。一条三段式渐变就能出效果：

```css
background: linear-gradient(180deg, #ffffff 0%, #e6ecf7 45%, #cfd9ec 100%);
border: 1px solid #7f9db9;
box-shadow: inset 0 1px 0 #fff;
```

`inset` 阴影负责那一条高光边，它比多写一个伪元素更省事。

## 技巧二：蓝色只留给交互

银白是底色，蓝色是信号：当前选中、悬停、可点击的链接。颜色一旦有了分工，层级自然清楚。

## 技巧三：边框要有内外两层

老界面的立体感来自双层边框：外层深色描边，内层浅色高光。任务栏按钮按下时，把内高光换成内阴影，就有了「陷下去」的手感。

## 技巧四：滚动条也要换

系统默认滚动条会瞬间打破气氛。用 `::-webkit-scrollbar` 换成蓝色滑块加银白轨道，成本很低：

```css
::-webkit-scrollbar-thumb {
  background: linear-gradient(90deg, #cfe0fb, #9dbdf3);
  border: 1px solid #6b93d6;
}
```

## 技巧五：字体回退要老实

界面字体用 `Tahoma`，中文回退到「微软雅黑」和「宋体」。不要为了复古硬上像素字体，正文会很难读。
