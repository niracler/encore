<p align="center">
  <img src="./docs/hero-en.svg" alt="Encore · Turn AI agent sessions into shareable interactive replays." width="100%">
</p>

<p align="center">
  <a href="https://encore.niracler.com/?lang=en"><strong>Live Demo</strong></a> ·
  <a href="./README.zh-CN.md">简体中文</a>
</p>

## Quick Start

```bash
# Pick a local session and open the replay in your browser
npx @niracler/encore@latest

# Save a portable replay folder (or pass a log file like Claude.ai conversations.json)
npx @niracler/encore@latest -o ./my-replay

# Share the replay on your local network
npx @niracler/encore@latest --lan
```

Requires Node.js 20.10+. Runs locally — nothing is uploaded.

[![Course poster replay with the conversation, a sketch and the context at that step](./docs/preview-en.webp)](https://encore.niracler.com/?lang=en)

## Supported agents

Works with **Codex**, **Claude Code**, **Antigravity (App / CLI)**, **WorkBuddy**, and **Claude.ai**. Every agent replays full conversations and tool calls; Codex, Claude Code, and Antigravity also include live context-window metrics and compaction tracking.

<details>
<summary>Compare per-agent details</summary>

<!-- adapter-matrix:start -->
| Agent | Opening context | Token & 7-color bar | Compaction | Sub-agent reports | Markdown drafts | Media frames | Memory redaction |
| --- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Codex | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Claude Code | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Antigravity (App / CLI) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| WorkBuddy | — | — | — | — | ✅ | ✅ | — |
| Claude.ai | — | — | — | — | — | — | — |
<!-- adapter-matrix:end -->

`—` means the source log format does not record that signal.

</details>

## How it works

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./docs/architecture-en-dark.webp">
    <source media="(prefers-color-scheme: light)" srcset="./docs/architecture-en-light.webp">
    <img src="./docs/architecture-en-light.webp" alt="Encore pipeline: from raw Agent logs (Codex, Claude Code, Antigravity, WorkBuddy, Claude.ai) and referenced local files in Asset Roots, through local CLI export and optional pre-publish Curation, to a self-contained Replay for local/LAN preview or static web embedding" width="100%">
  </picture>
</p>

## FAQ

<details>
<summary>Does Encore upload my logs? What should I check before sharing?</summary>

No — export runs locally. Encore redacts common secrets, emails, and home paths in `session.json`, but review conversation text, screenshots, and copied attachments (PDFs, spreadsheets) for internal project names or figures before publishing.

To curate frames, trim off-topic turns, or write an opening guide, install the [Encore skill](./skills/encore/SKILL.md) and ask your agent to prepare your latest session for sharing:

```bash
npx skills add niracler/encore -g
```

</details>

<details>
<summary>How do I reopen or share a saved replay?</summary>

- **Reopen locally:** run `npx @niracler/encore@latest play ./my-replay` (opening `index.html` directly can block reading `session.json`).
- **Delete the original log:** safe to do — keep the whole replay folder, which includes collected attachments (external URLs still depend on their hosts).
- **Host or embed on your site:** upload the replay folder to any static host, or embed it in an existing page with three lines:

```html
<link rel="stylesheet" href="./my-replay/encore-player.css">
<div data-encore-player src="./my-replay/session.json" data-lang="en"></div>
<script src="./my-replay/encore-player.js" defer></script>
```

For custom data, see the [JSON Schema](./schema/session.schema.json) and [TypeScript types](./src/index.d.ts).

</details>

<details>
<summary>What do attachment labels and token numbers mean?</summary>

- **Attachment labels:** **Verified** matches the checksum recorded in the log; **Export-time copy** was found on disk but could not be verified against the session; **Missing / excluded** could not be found or sat outside allowed folders (use `--asset-root` to include another directory).
- **Token counts:** Built to spot context growth and compaction, not to reconcile billing. Recorded totals are used when available; logs without usage data show as unknown instead of guessing.

</details>

[Contributing](./AGENTS.md) · [Glossary](./GLOSSARY.md) · [npm](https://www.npmjs.com/package/@niracler/encore) · [MIT](./LICENSE)
