<p align="center">
  <img src="./docs/hero-zh.svg" alt="Encore · 把 AI Agent 会话导出成可分享的网页回放。" width="100%">
</p>

<p align="center">
  <a href="https://encore.niracler.com/?lang=zh"><strong>在线演示</strong></a> ·
  <a href="./README.md">English</a>
</p>

## 快速开始

```bash
# 选择本地会话，并在浏览器中打开回放
npx @niracler/encore@latest

# 将回放保存到指定目录（也可直接传入日志文件，如 Claude.ai 的 conversations.json）
npx @niracler/encore@latest -o ./my-replay

# 在局域网内临时分享回放
npx @niracler/encore@latest --lan
```

需要 Node.js 20.10+。全程在本地运行，不会上传日志。

[![课程海报设计回放：左侧是对话和草图，右侧是当时的上下文](./docs/preview-zh.webp)](https://encore.niracler.com/?lang=zh)

## 支持的 Agent

支持 **Codex**、**Claude Code**、**Antigravity（App / CLI）**、**WorkBuddy** 和 **Claude.ai**。所有 Agent 均可回放完整对话与工具调用；其中 Codex、Claude Code 和 Antigravity 还会同步展示每一步的上下文占用与压缩节点。

<details>
<summary>查看各 Agent 支持细节</summary>

<!-- adapter-matrix:start -->
| Agent | 初始上下文 | Token 与 7 色条 | 上下文压缩 | 子 Agent 报告 | Markdown 草稿卡 | 过程画面 | 隐私记忆脱敏 |
| --- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Codex | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Claude Code | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Antigravity（App / CLI） | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| WorkBuddy | — | — | — | — | ✅ | ✅ | — |
| Claude.ai | — | — | — | — | — | — | — |
<!-- adapter-matrix:end -->

`—` 表示对应 Agent 的原始日志不包含这项记录。

</details>

## 常见问题

<details>
<summary>日志会上传吗？公开分享前要检查什么？</summary>

不会，导出全程在本地完成。Encore 会自动隐藏 `session.json` 中的常见密钥、邮箱和本机路径，但公开前请自行检查对话正文、截图及原样复制的附件（PDF、表格等），确认不含项目代号或业务数据。

需要筛选截图、裁剪对话或写导读时，可安装 [Encore 技能](./skills/encore/SKILL.md)，然后告诉 Agent：「把我刚才的会话整理成可以分享的回放。」

```bash
npx skills add niracler/encore -g
```

</details>

<details>
<summary>怎样重新打开、托管或嵌入已保存的回放？</summary>

- **重新打开**：运行 `npx @niracler/encore@latest play ./my-replay`（直接双击 `index.html` 时，浏览器可能会拦截对 `session.json` 的读取）。
- **删除原始日志**：可以删除；保留整个回放目录即可（已收录的附件都在目录内，外部链接仍依赖原地址）。
- **静态托管或嵌入网页**：上传整个回放目录即可独立访问；嵌入已有页面只需引入目录中的三行代码：

```html
<link rel="stylesheet" href="./my-replay/encore-player.css">
<div data-encore-player src="./my-replay/session.json" data-lang="zh"></div>
<script src="./my-replay/encore-player.js" defer></script>
```

自定义回放数据可查阅 [JSON Schema](./schema/session.schema.json) 和 [TypeScript 类型](./src/index.d.ts)。

</details>

<details>
<summary>附件状态标签和 Token 数值代表什么？</summary>

- **附件状态**：提示「已核对为会话当时的版本」表示校验值一致；提示「已收录导出时的版本」表示从磁盘找到了文件，但无法确认与当时一致（或校验值已变化）；提示「未找到原文件」或「未收录」表示原文件缺失或不在资产根目录内（可用 `--asset-root` 补充目录）。
- **Token 数值**：用于观察上下文增长与压缩，不用于核对账单。日志记有实测总量时按记录值展示，分类占比按内容长度估算；缺少用量或窗口上限记录时直接标为未知，不编造默认值。

</details>

<details>
<summary>Encore 的内部处理流程是什么？</summary>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./docs/architecture-zh-dark.webp">
    <source media="(prefers-color-scheme: light)" srcset="./docs/architecture-zh-light.webp">
    <img src="./docs/architecture-zh-light.webp" alt="Encore 处理架构：从原始 Agent 日志与资产根目录内的本地文件，经 CLI 自动导出与可选的发布前整理，生成可独立托管的回放目录与零依赖播放器" width="100%">
  </picture>
</p>

</details>

[开发与贡献](./AGENTS.md) · [术语表](./GLOSSARY.md) · [npm](https://www.npmjs.com/package/@niracler/encore) · [MIT](./LICENSE)
