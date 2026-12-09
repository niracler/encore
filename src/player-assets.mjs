import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { escapeHtml } from './markdown.mjs'

const require = createRequire(import.meta.url)
const srcDir = dirname(fileURLToPath(import.meta.url))
const repoRoot = resolve(srcDir, '..')
const playerDir = join(repoRoot, 'player')
const mermaidFencePattern = /^[ \t>+]*`{3,}[ \t]*mermaid(?:\s|$)/im

export function sessionHasMermaid(session) {
  const items = session?.items
  if (!Array.isArray(items)) return false
  return items.some(item => (
    (typeof item?.text === 'string' && mermaidFencePattern.test(item.text))
    || (typeof item?.input === 'string' && mermaidFencePattern.test(item.input))
    || (typeof item?.output === 'string' && mermaidFencePattern.test(item.output))
    || (item?.type === 'compact' && typeof item?.summary === 'string' && mermaidFencePattern.test(item.summary))
  ))
}

export function resolveMermaidAssetPath() {
  return require.resolve('pele/global')
}

function stripModuleSyntax(code) {
  return code
    .replace(/^import\s+[\s\S]*?from\s+['"][^'"]+['"]\s*$/gm, '')
    .replace(/^export\s+(async\s+function|function|const|let|class)\b/gm, '$1')
    .replace(/\bescapeHtml\s+as\s+escape\b/g, '')
    .trim()
}

export function buildStandalonePlayerJs({ write = true } = {}) {
  const files = [
    'i18n.mjs',
    'markdown.mjs',
    'timeline.mjs',
    'attachment-reader.mjs',
    'render.mjs',
    'player-runtime.mjs',
  ]
  const chunks = files.map(name => {
    let raw = readFileSync(join(srcDir, name), 'utf8')
    if (name === 'render.mjs') {
      raw = raw.replace(/\bconst escape = escapeHtml\b/, '')
      raw = `const escape = escapeHtml\n${raw}`
    }
    return `// --- ${name} ---\n${stripModuleSyntax(raw)}`
  })

  const bundle = `// Encore Standalone Player (https://github.com/niracler/encore)
;(() => {
${chunks.join('\n\n')}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => autoMountEncorePlayers())
  } else {
    autoMountEncorePlayers()
  }
}
})()
`
  if (write) {
    try {
      mkdirSync(playerDir, { recursive: true })
      writeFileSync(join(playerDir, 'encore-player.js'), bundle, 'utf8')
    } catch {
      // Ignore write failures in read-only package caches (e.g. npx / Nix store)
    }
  }
  return bundle
}

export function renderIndexHtml({ title = 'Agent Session Replay', lang = 'auto', sessionSrc = './session.json' } = {}) {
  const htmlLang = lang === 'en' ? 'en' : 'zh-CN'
  const dataLangAttr = lang && lang !== 'auto' ? ` data-lang="${escapeHtml(lang)}"` : ''
  return `<!doctype html>
<html lang="${htmlLang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)} · Encore</title>
  <link rel="stylesheet" href="./encore-player.css">
</head>
<body class="encore-page">
  <div data-encore-player src="${escapeHtml(sessionSrc)}"${dataLangAttr}>
    <div class="encore-loading" role="status">${htmlLang === 'en' ? 'Loading replay…' : '正在加载回放…'}</div>
  </div>
  <script src="./encore-player.js" defer></script>
</body>
</html>
`
}

export function writePlayerAssets(targetDir, { title, lang = 'auto', sessionSrc = './session.json', mermaid = false } = {}) {
  mkdirSync(targetDir, { recursive: true })
  const bundle = buildStandalonePlayerJs({ write: false })
  writeFileSync(join(targetDir, 'encore-player.js'), bundle, 'utf8')
  copyFileSync(join(playerDir, 'encore-player.css'), join(targetDir, 'encore-player.css'))
  const mermaidDest = join(targetDir, 'encore-mermaid.js')
  let mermaidJs
  if (mermaid) {
    copyFileSync(resolveMermaidAssetPath(), mermaidDest)
    mermaidJs = mermaidDest
  } else {
    rmSync(mermaidDest, { force: true })
  }
  const html = renderIndexHtml({ title, lang, sessionSrc })
  writeFileSync(join(targetDir, 'index.html'), html, 'utf8')
  return {
    indexHtml: join(targetDir, 'index.html'),
    playerJs: join(targetDir, 'encore-player.js'),
    playerCss: join(targetDir, 'encore-player.css'),
    ...(mermaidJs ? { mermaidJs } : {}),
  }
}
