import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildStandalonePlayerJs, resolveMermaidAssetPath } from '../src/player-assets.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const repoRoot = resolve(__dirname, '..')
const siteSrcDir = join(repoRoot, 'site')
const outDir = join(repoRoot, 'dist', 'site')

mkdirSync(outDir, { recursive: true })
mkdirSync(join(outDir, 'schema'), { recursive: true })

// Ensure standalone player bundle is fresh
const playerJs = buildStandalonePlayerJs({ write: true })
writeFileSync(join(outDir, 'encore-player.js'), playerJs, 'utf8')
copyFileSync(join(repoRoot, 'player', 'encore-player.css'), join(outDir, 'encore-player.css'))
copyFileSync(resolveMermaidAssetPath(), join(outDir, 'encore-mermaid.js'))
copyFileSync(join(siteSrcDir, 'CNAME'), join(outDir, 'CNAME'))
rmSync(join(outDir, 'session.json'), { force: true })
copyFileSync(join(siteSrcDir, 'showcase.js'), join(outDir, 'showcase.js'))
copyFileSync(join(repoRoot, 'schema', 'session.schema.json'), join(outDir, 'schema', 'session.schema.json'))

const demosSrcDir = join(siteSrcDir, 'demos')
const demosOutDir = join(outDir, 'demos')
if (existsSync(demosSrcDir)) {
  rmSync(demosOutDir, { recursive: true, force: true })
  cpSync(demosSrcDir, demosOutDir, { recursive: true })
}

for (const img of ['preview-zh.webp', 'preview-en.webp', 'social-preview.png']) {
  const srcImg = join(repoRoot, 'docs', img)
  if (existsSync(srcImg)) {
    copyFileSync(srcImg, join(outDir, img))
  }
}

const pkg = JSON.parse(readFileSync(join(repoRoot, 'package.json'), 'utf8'))

const demoIds = readdirSync(demosSrcDir, { withFileTypes: true })
  .filter(entry => entry.isDirectory() && existsSync(join(demosSrcDir, entry.name, 'session.json')))
  .map(entry => entry.name)

const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Encore — Shareable Interactive Replays for AI Agent Sessions</title>
  <meta name="description" content="Turn AI agent sessions (Codex, Claude Code, Antigravity, WorkBuddy, Claude.ai) into shareable interactive replays with a live context inspector.">
  <meta property="og:type" content="website">
  <meta property="og:url" content="https://encore.niracler.com/">
  <meta property="og:title" content="Encore — Shareable Interactive Replays for AI Agent Sessions">
  <meta property="og:description" content="See how an AI agent worked, how context grew, and what it delivered — without screen recordings or screenshot walls.">
  <meta property="og:image" content="https://encore.niracler.com/social-preview.png">
  <meta property="og:image:width" content="1280">
  <meta property="og:image:height" content="640">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="https://encore.niracler.com/social-preview.png">
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%230f172a'/%3E%3Ctext x='16' y='22' text-anchor='middle' font-family='ui-monospace,SFMono-Regular,Menlo,monospace' font-size='18' font-weight='700' fill='%23fb8f68'%3EE%3C/text%3E%3C/svg%3E">
  <script>
    const oldUrl = new URL(location.href)
    const demo = oldUrl.searchParams.get('demo')
    if (${JSON.stringify(demoIds)}.includes(demo)) {
      const replay = new URL('./demos/' + demo + '/', oldUrl)
      oldUrl.searchParams.delete('demo')
      replay.search = oldUrl.search
      replay.hash = oldUrl.hash
      location.replace(replay)
    }
  </script>
  <link rel="stylesheet" href="./encore-player.css">
  <style>
    .showcase-shell {
      display: flex;
      flex-direction: column;
      min-height: 100dvh;
      background: #f8fafc;
      color: #0f172a;
      font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Segoe UI", system-ui, sans-serif;
    }
    .showcase-hero {
      flex: none;
      border-bottom: 1px solid #e2e8f0;
      background: linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
      padding: 10px 20px;
    }
    .showcase-hero-inner {
      width: min(1360px, 100%);
      margin: 0 auto;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px 16px;
      flex-wrap: wrap;
    }
    .showcase-brand {
      display: flex;
      flex-direction: column;
      gap: 5px;
      min-width: 280px;
      flex: 1;
    }
    .showcase-title-row {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .showcase-logo {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 3px 9px;
      border-radius: 6px;
      background: #0f172a;
      color: #ffffff;
      font: 700 12px/1.3 ui-monospace, "SF Mono", Menlo, monospace;
      letter-spacing: 0.08em;
      text-decoration: none;
    }
    .showcase-version {
      font: 600 11px/1 ui-monospace, "SF Mono", Menlo, monospace;
      color: #64748b;
      background: #f1f5f9;
      border: 1px solid #e2e8f0;
      border-radius: 999px;
      padding: 3px 8px;
    }
    .showcase-tagline {
      margin: 0;
      font-size: 14.5px;
      font-weight: 600;
      color: #1e293b;
      line-height: 1.35;
    }
    .showcase-actions {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .showcase-cmd {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      height: 34px;
      padding: 0 6px 0 12px;
      border-radius: 8px;
      background: #0f172a;
      color: #f8fafc;
      font: 500 12.5px/1 ui-monospace, "SF Mono", Menlo, Consolas, monospace;
      border: 1px solid #1e293b;
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08);
    }
    .showcase-cmd-prompt {
      color: #fb8f68;
      user-select: none;
    }
    .showcase-copy-btn {
      height: 24px;
      padding: 0 8px;
      border-radius: 5px;
      border: 1px solid #334155;
      background: #1e293b;
      color: #e2e8f0;
      font: 600 11px/1 system-ui, sans-serif;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .showcase-copy-btn:hover {
      background: #334155;
      color: #ffffff;
    }
    .showcase-link {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      height: 34px;
      padding: 0 12px;
      border-radius: 8px;
      border: 1px solid #cbd5e1;
      background: #ffffff;
      color: #1e293b;
      font-size: 12.5px;
      font-weight: 600;
      text-decoration: none;
      transition: all 0.15s ease;
    }
    .showcase-link:hover {
      border-color: #94a3b8;
      background: #f1f5f9;
    }
    .showcase-directory {
      width: min(760px, calc(100% - 40px)); margin: clamp(32px, 8vh, 88px) auto;
    }
    .showcase-directory h1 { font-size: clamp(26px, 4vw, 38px); letter-spacing: -.035em; margin: 0 0 20px; }
    .showcase-list { border-top: 1px solid #cbd5e1; }
    .showcase-demo-tab {
      display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 16px;
      padding: 18px 8px; border-bottom: 1px solid #dbe3e7; color: inherit; text-decoration: none;
    }
    .showcase-directory .film-link { font-size: 13px; color: #315d73; }
    .showcase-case { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 16px; border-bottom: 1px solid #dbe3e7; }
    .showcase-case .showcase-demo-tab { border-bottom: 0; }
    .showcase-demo-tab:hover, .showcase-demo-tab:focus-visible { background: #edf2f4; }
    .showcase-demo-tab .showcase-agent-badge { grid-column: 2; grid-row: 1; }
    .showcase-demo-text { grid-column: 1; grid-row: 1; display: grid; gap: 3px; }
    .showcase-demo-text strong { font-size: 17px; }
    .showcase-demo-text small { color: #475569; font-size: 13px; }
    .showcase-agent-badge {
      flex: none;
      font: 600 10.5px/1 ui-monospace, "SF Mono", Menlo, monospace;
      padding: 3px 6px;
      border-radius: 5px;
      border: 1px solid transparent;
      white-space: nowrap;
    }
    .showcase-agent-badge.is-codex {
      background: #fff7ed;
      color: #c2410c;
      border-color: #fed7aa;
    }
    .showcase-agent-badge.is-claude-code {
      background: #eef2ff;
      color: #4338ca;
      border-color: #c7d2fe;
    }
    .showcase-agent-badge.is-claude-ai {
      background: #f0fdf4;
      color: #15803d;
      border-color: #bbf7d0;
    }
    .showcase-agent-badge.is-workbuddy {
      background: #f0f9ff;
      color: #0369a1;
      border-color: #bae6fd;
    }
    #showcase-language { cursor: pointer; }
  </style>
</head>
<body class="encore-page showcase-shell">
  <header class="showcase-hero">
    <div class="showcase-hero-inner">
      <div class="showcase-brand">
        <div class="showcase-title-row">
          <a class="showcase-logo" href="https://github.com/niracler/encore" target="_blank" rel="noopener">ENCORE</a>
          <span class="showcase-version">v${pkg.version}</span>
          <p class="showcase-tagline" data-text="tagline">Turn AI agent sessions into shareable interactive replays.</p>
        </div>
      </div>
      <div class="showcase-actions">
        <div class="showcase-cmd" role="region" aria-label="Quick start command" data-label="command">
          <span class="showcase-cmd-prompt">$</span>
          <code id="encore-cli-cmd">npx @niracler/encore@latest</code>
          <button type="button" class="showcase-copy-btn" id="encore-copy-btn" aria-label="Copy CLI command" data-label="copyCommand" data-text="copy">Copy</button>
        </div>
        <button type="button" id="showcase-language" class="showcase-link" lang="zh-CN">中文</button>
        <a class="showcase-link" href="https://github.com/niracler/encore" target="_blank" rel="noopener">GitHub ↗</a>
        <a class="showcase-link" href="https://www.npmjs.com/package/@niracler/encore" target="_blank" rel="noopener">npm ↗</a>
      </div>
    </div>
  </header>
  <main class="showcase-directory">
    <h1 data-text="cases">Live cases</h1>
    <nav class="showcase-list" aria-label="Live replay demos" data-label="cases">
      <div class="showcase-case">
        <a class="showcase-demo-tab" href="./demos/japan-trip/" data-case="japan-trip">
          <span class="showcase-agent-badge is-codex">Codex</span>
          <span class="showcase-demo-text"><strong data-text="japanTrip">Japan trip replay</strong><small data-text="japanMeta">Full session · Both films</small></span>
        </a>
        <a class="film-link" href="./demos/japan-trip/#film" data-text="film">Watch the film</a>
      </div>
        <a class="showcase-demo-tab" href="./demos/ai-tree-1014/" data-case="ai-tree-1014">
          <span class="showcase-agent-badge is-claude-ai">Claude.ai</span>
          <span class="showcase-demo-text"><strong data-text="first">70 Years of AI · First cut</strong><small data-text="firstMeta">From idea to preview</small></span>
        </a>
      <div class="showcase-case">
        <a class="showcase-demo-tab" href="./demos/ai-tree-1015/" data-case="ai-tree-1015">
          <span class="showcase-agent-badge is-claude-ai">Claude.ai</span>
          <span class="showcase-demo-text"><strong data-text="final">70 Years of AI · Final cut</strong><small data-text="finalMeta">Revising after feedback</small></span>
        </a>
        <a class="film-link" href="./demos/ai-tree-1015/#film" data-text="film">Watch the film</a>
      </div>
        <a class="showcase-demo-tab" href="./demos/lesson-00-buyers-codex/" data-case="lesson-00-buyers-codex">
          <span class="showcase-agent-badge is-codex">Codex</span>
          <span class="showcase-demo-text"><strong data-text="buyers">Overseas lighting buyers</strong><small data-text="codexBuyersMeta">Three markets · 26 leads</small></span>
        </a>
        <a class="showcase-demo-tab" href="./demos/lesson-00-buyers-workbuddy/" data-case="lesson-00-buyers-workbuddy">
          <span class="showcase-agent-badge is-workbuddy">WorkBuddy</span>
          <span class="showcase-demo-text"><strong data-text="buyers">Overseas lighting buyers</strong><small data-text="workbuddyBuyersMeta">Retrying tasks · 32 leads</small></span>
        </a>
    </nav>
  </main>
  <script type="module" src="./showcase.js"></script>
</body>
</html>
`

writeFileSync(join(outDir, 'index.html'), html, 'utf8')
for (const id of demoIds) {
  const replay = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Encore</title>
  <link rel="stylesheet" href="../../encore-player.css">
  <style>.session-topbar .session-model-pill { display: none; }</style>
</head>
<body class="encore-page">
  <main id="encore-showcase-player" data-case-id="${id}"></main>
  <script src="../../encore-player.js" defer></script>
  <script type="module" src="../../showcase.js"></script>
</body>
</html>`
  writeFileSync(join(demosOutDir, id, 'index.html'), replay)
}
console.log(`Built Encore showcase site in ${outDir}`)
