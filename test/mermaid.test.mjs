import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { PeleError, render as renderPele } from 'pele'
import {
  buildReplay,
  buildStandalonePlayerJs,
  renderMarkdown,
  renderPlayerWidget,
  sessionHasMermaid,
  timeline,
  writePlayerAssets,
} from '../src/index.mjs'
import { resolveMermaidAssetPath } from '../src/player-assets.mjs'

const CHINESE_FLOWCHART = `flowchart LR
    R1["已完成 · 调研构建规范与工程骨架"] --> D1["待拍板 · 核心骨架与技术栈取舍"]
    R1 --> D2["待拍板 · 编码规范、Linter 与 CI"]
    D1 --> W1(("第一波交接\\n/plan → /build"))
    D2 --> W1

    R3["已完成 · 调研工具抽离与协作同步"] --> D3["待拍板 · 独立工具包与接口同步"]

    R2["已完成 · 调研原始需求与 12 项任务"] --> D4["待拍板 · 消息队列选型与动态鉴权"]
    D4 --> T1["待执行 · 环境、运行时与服务部署"]
    R2 --> D5["待拍板 · 核心领域边界、术语与架构"]
    D1 --> D5
    D5 --> W2(("展开迷雾区 → 第二波交付"))`

test('renderMarkdown wraps non-empty mermaid fences with fallback pre/code and leaves other fences intact', () => {
  const html = renderMarkdown([
    '路线图如下：',
    '',
    '```Mermaid',
    'flowchart LR',
    '  A["<script>"] --> B',
    '```',
    '',
    '```mermaid',
    '   ',
    '```',
    '',
    '````markdown',
    '```mermaid',
    'flowchart TD',
    '  X --> Y',
    '```',
    '````',
  ].join('\n'))

  const blocks = html.match(/data-mermaid-block/g) || []
  assert.equal(blocks.length, 1, 'only non-empty top-level mermaid fence should be marked')
  assert.match(html, /<div class="encore-mermaid" data-mermaid-block><pre><code class="language-mermaid">flowchart LR\n  A\[&quot;&lt;script&gt;&quot;\] --&gt; B<\/code><\/pre><\/div>/)
  assert.doesNotMatch(html, /<script>/)
  assert.match(html, /<pre><code class="language-markdown">```mermaid\nflowchart TD\n  X --&gt; Y\n```<\/code><\/pre>/)
})

test('pele renders the Chinese flowchart LR diagram cleanly and throws PeleError on invalid syntax', () => {
  const result = renderPele(CHINESE_FLOWCHART, { images: false, linkRel: 'noopener noreferrer' })
  assert.equal(result.type, 'flowchart')
  assert.ok(result.width > 0 && result.height > 0)
  assert.match(result.svg, /^<svg\b/)
  const plainSvgText = result.svg.replace(/<[^>]+>/g, '')
  assert.match(plainSvgText, /已完成 · 调研构建规范\s*与工程骨架|已完成 · 调研构建规范与工程骨架/)
  assert.match(plainSvgText, /展开迷雾区 → 第二波交\s*付|展开迷雾区 → 第二波交付/)

  assert.throws(
    () => renderPele('not a valid diagram\n  --> ???'),
    err => err instanceof PeleError
  )
})

test('sessionHasMermaid detects mermaid fences in replies, plans, and apply_patch diffs', () => {
  assert.equal(sessionHasMermaid({ items: [{ type: 'assistant', text: '普通文本' }] }), false)
  assert.equal(sessionHasMermaid({
    items: [{ type: 'assistant', text: '```mermaid\nflowchart LR\nA-->B\n```' }],
  }), true)
  assert.equal(sessionHasMermaid({
    items: [{
      type: 'tool',
      name: 'apply_patch',
      input: '*** Begin Patch\n*** Add File: docs/plan.md\n+# Plan\n+```mermaid\n+sequenceDiagram\n+A->>B: hi\n+```\n*** End Patch',
    }],
  }), true)
  assert.equal(sessionHasMermaid({
    items: [{
      type: 'tool',
      name: 'subagent',
      output: '结论：\n> ```mermaid\n> graph TD\n> A-->B\n> ```',
    }],
  }), true)
  assert.equal(sessionHasMermaid({
    items: [{
      type: 'compact',
      summary: '交接摘要：\n\n```Mermaid\nflowchart LR\nA-->B\n```',
    }],
  }), true)
})

test('buildReplay emits encore-mermaid.js only when the session contains mermaid and removes stale copies on rebuild', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'encore-mermaid-test-'))
  try {
    const plainLog = join(tmp, 'plain.jsonl')
    writeFileSync(plainLog, [
      JSON.stringify({ type: 'session_meta', timestamp: '2026-12-08T10:00:00.000Z', payload: { id: 'p1', model: 'gpt-5' } }),
      JSON.stringify({ type: 'response_item', timestamp: '2026-12-08T10:00:01.000Z', payload: { type: 'message', role: 'user', content: [{ type: 'input_text', text: '你好' }] } }),
      JSON.stringify({ type: 'response_item', timestamp: '2026-12-08T10:00:02.000Z', payload: { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: '收到。' }] } }),
    ].join('\n'), 'utf8')

    const plainOut = join(tmp, 'plain-out')
    const plainResult = await buildReplay(plainLog, { outDir: plainOut, lang: 'zh' })
    assert.equal(plainResult.assets.mermaidJs, undefined)
    assert.equal(existsSync(join(plainOut, 'encore-mermaid.js')), false)

    const diagramLog = join(tmp, 'diagram.jsonl')
    writeFileSync(diagramLog, [
      JSON.stringify({ type: 'session_meta', timestamp: '2026-12-08T10:00:00.000Z', payload: { id: 'd1', model: 'gpt-5' } }),
      JSON.stringify({ type: 'response_item', timestamp: '2026-12-08T10:00:01.000Z', payload: { type: 'message', role: 'user', content: [{ type: 'input_text', text: '画一下路线图' }] } }),
      JSON.stringify({
        type: 'response_item',
        timestamp: '2026-12-08T10:00:02.000Z',
        payload: {
          type: 'message',
          role: 'assistant',
          content: [{ type: 'output_text', text: `路线图：\n\n\`\`\`mermaid\n${CHINESE_FLOWCHART}\n\`\`\`` }],
        },
      }),
    ].join('\n'), 'utf8')

    const diagramOut = join(tmp, 'diagram-out')
    const diagramResult = await buildReplay(diagramLog, { outDir: diagramOut, lang: 'zh' })
    assert.equal(diagramResult.assets.mermaidJs, join(diagramOut, 'encore-mermaid.js'))
    assert.equal(existsSync(join(diagramOut, 'encore-mermaid.js')), true)
    assert.equal(
      readFileSync(join(diagramOut, 'encore-mermaid.js'), 'utf8'),
      readFileSync(resolveMermaidAssetPath(), 'utf8'),
      'emitted encore-mermaid.js should match pele/global'
    )

    const widgetHtml = renderPlayerWidget(diagramResult.session, timeline(diagramResult.session, { lang: 'zh' }), { lang: 'zh' })
    assert.match(widgetHtml, /class="encore-mermaid" data-mermaid-block/)

    // Removing the diagram from session.json and rebuilding cleans up stale encore-mermaid.js
    const edited = JSON.parse(readFileSync(join(diagramOut, 'session.json'), 'utf8'))
    edited.items[1].text = '已移除图表。'
    writeFileSync(join(diagramOut, 'session.json'), JSON.stringify(edited, null, 2), 'utf8')
    const rebuilt = await buildReplay(diagramOut)
    assert.equal(rebuilt.assets.mermaidJs, undefined)
    assert.equal(existsSync(join(diagramOut, 'encore-mermaid.js')), false)

    // Standalone player bundle stays lean without inlining pele
    const bundle = buildStandalonePlayerJs({ write: false })
    assert.ok(bundle.length < 250_000, `encore-player.js should not inline pele (got ${bundle.length} bytes)`)
    assert.doesNotMatch(bundle, /Pele \d+\.\d+/)

    // Direct writePlayerAssets({ mermaid: true }) writes encore-mermaid.js
    const directOut = join(tmp, 'direct-out')
    const directAssets = writePlayerAssets(directOut, { mermaid: true })
    assert.equal(directAssets.mermaidJs, join(directOut, 'encore-mermaid.js'))
    assert.equal(existsSync(directAssets.mermaidJs), true)
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})
