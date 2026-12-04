import assert from 'node:assert/strict'
import { execFile, spawn } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { isLoopbackHost, listLanAddresses, serveReplayDir } from '../src/server.mjs'

const execFileAsync = promisify(execFile)
const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const cliPath = join(repoRoot, 'bin', 'encore.mjs')

function createFixtureReplayDir({ withLeak = false } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'encore-server-test-'))
  writeFileSync(join(dir, 'index.html'), '<!doctype html><html><body>Encore Replay</body></html>\n', 'utf8')
  const session = {
    version: 1,
    tool: 'codex',
    title: 'LAN Share Fixture',
    items: [
      {
        type: 'user',
        time: '2026-12-04T10:00:00.000Z',
        text: withLeak ? 'Check https://internal.corp.example.com?token=secret123456' : 'Hello LAN friend',
      },
    ],
  }
  writeFileSync(join(dir, 'session.json'), `${JSON.stringify(session, null, 2)}\n`, 'utf8')
  return dir
}

test('isLoopbackHost classifies loopback and non-loopback hosts', () => {
  assert.equal(isLoopbackHost(), true)
  assert.equal(isLoopbackHost('127.0.0.1'), true)
  assert.equal(isLoopbackHost('127.0.1.1'), true)
  assert.equal(isLoopbackHost('localhost'), true)
  assert.equal(isLoopbackHost('sub.localhost'), true)
  assert.equal(isLoopbackHost('::1'), true)
  assert.equal(isLoopbackHost('[::1]'), true)
  assert.equal(isLoopbackHost('::ffff:127.0.0.1'), true)

  assert.equal(isLoopbackHost('0.0.0.0'), false)
  assert.equal(isLoopbackHost('::'), false)
  assert.equal(isLoopbackHost('192.168.1.20'), false)
  assert.equal(isLoopbackHost('10.0.0.5'), false)
})

test('listLanAddresses filters internal/link-local/IPv6 and prioritizes private LAN ranges', () => {
  const ranked = listLanAddresses({
    lo0: [{ address: '127.0.0.1', family: 'IPv4', internal: true }],
    utun0: [{ address: '100.88.1.4', family: 'IPv4', internal: false }],
    bridge0: [{ address: '172.20.10.2', family: 'IPv4', internal: false }],
    awdl0: [{ address: '169.254.12.34', family: 'IPv4', internal: false }],
    en1: [{ address: '10.12.0.9', family: 'IPv4', internal: false }],
    en0: [
      { address: 'fe80::1', family: 'IPv6', internal: false },
      { address: '192.168.1.42', family: 'IPv4', internal: false },
    ],
    dup: [{ address: '192.168.1.42', family: 'IPv4', internal: false }],
  })

  assert.deepEqual(ranked, ['192.168.1.42', '10.12.0.9', '172.20.10.2', '100.88.1.4'])
})

test('serveReplayDir keeps loopback serving on root path without networkUrls', async () => {
  const dir = createFixtureReplayDir()
  const served = await serveReplayDir(dir, { port: 0, host: '127.0.0.1', open: false })
  try {
    assert.equal(served.basePath, '/')
    assert.equal(served.host, '127.0.0.1')
    assert.deepEqual(served.networkUrls, [])
    assert.equal(served.url, `http://localhost:${served.port}`)

    const res = await fetch(`${served.url}/`)
    assert.equal(res.status, 200)
    assert.match(await res.text(), /Encore Replay/)

    const sessionRes = await fetch(`${served.url}/session.json`)
    assert.equal(sessionRes.status, 200)
    assert.equal((await sessionRes.json()).title, 'LAN Share Fixture')
  } finally {
    served.server.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

test('serveReplayDir mounts non-loopback hosts on a random port and ephemeral /s/<token>/ path', async () => {
  const dir = createFixtureReplayDir()
  const served = await serveReplayDir(dir, { host: '0.0.0.0', open: false })
  try {
    assert.ok(served.port > 0)
    assert.match(served.basePath, /^\/s\/[0-9a-f]{8}\/$/)
    assert.equal(served.url, `http://localhost:${served.port}${served.basePath}`)
    for (const netUrl of served.networkUrls) {
      assert.ok(netUrl.endsWith(`:${served.port}${served.basePath}`))
    }

    const rootRes = await fetch(`http://127.0.0.1:${served.port}/`)
    assert.equal(rootRes.status, 404)

    const wrongPrefixRes = await fetch(`http://127.0.0.1:${served.port}/s/00000000/`)
    assert.equal(wrongPrefixRes.status, 404)

    const trimmed = served.basePath.slice(0, -1)
    const redirectRes = await fetch(`http://127.0.0.1:${served.port}${trimmed}?lang=en`, { redirect: 'manual' })
    assert.equal(redirectRes.status, 302)
    assert.equal(redirectRes.headers.get('location'), `${served.basePath}?lang=en`)

    const htmlRes = await fetch(served.url)
    assert.equal(htmlRes.status, 200)
    assert.match(await htmlRes.text(), /Encore Replay/)

    const jsonRes = await fetch(`${served.url}session.json`)
    assert.equal(jsonRes.status, 200)
    assert.equal((await jsonRes.json()).title, 'LAN Share Fixture')

    const traversalRes = await fetch(`${served.url}../../package.json`)
    assert.equal(traversalRes.status, 404)
  } finally {
    served.server.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

test('serveReplayDir honors an explicit port on non-loopback hosts', async () => {
  const dir = createFixtureReplayDir()
  // Pick a free ephemeral port first, then release and bind explicitly
  const probe = await serveReplayDir(dir, { host: '127.0.0.1', port: 0, open: false })
  const chosenPort = probe.port
  await new Promise(resolveClose => probe.server.close(resolveClose))

  const served = await serveReplayDir(dir, { host: '0.0.0.0', port: chosenPort, open: false })
  try {
    assert.equal(served.port, chosenPort)
    assert.match(served.basePath, /^\/s\/[0-9a-f]{8}\/$/)
  } finally {
    served.server.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

test('serveReplayDir preserves explicit non-default loopback host and encodes Unicode basePath redirects', async () => {
  const dir = createFixtureReplayDir()
  const served = await serveReplayDir(dir, {
    host: '::1',
    port: 0,
    basePath: '/分享/',
    open: false,
  })
  try {
    assert.equal(served.basePath, '/分享/')
    assert.equal(served.url, `http://[::1]:${served.port}/%E5%88%86%E4%BA%AB/`)
    assert.deepEqual(served.networkUrls, [])

    const redirectRes = await fetch(`http://[::1]:${served.port}/%E5%88%86%E4%BA%AB?lang=zh`, { redirect: 'manual' })
    assert.equal(redirectRes.status, 302)
    assert.equal(redirectRes.headers.get('location'), '/%E5%88%86%E4%BA%AB/?lang=zh')

    const htmlRes = await fetch(served.url)
    assert.equal(htmlRes.status, 200)
    assert.match(await htmlRes.text(), /Encore Replay/)
  } finally {
    served.server.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

test('CLI rejects conflicting --lan/--host/--no-serve flags and invalid ports', async () => {
  await assert.rejects(
    execFileAsync(process.execPath, [cliPath, '--lan', '--host', '127.0.0.1']),
    err => /Cannot combine --lan and --host/.test(err.stderr),
  )

  await assert.rejects(
    execFileAsync(process.execPath, [cliPath, '--lan', '--no-serve']),
    err => /Cannot combine --lan or --host with --no-serve/.test(err.stderr),
  )

  await assert.rejects(
    execFileAsync(process.execPath, [cliPath, '--host', '0.0.0.0', '--no-serve']),
    err => /Cannot combine --lan or --host with --no-serve/.test(err.stderr),
  )

  await assert.rejects(
    execFileAsync(process.execPath, [cliPath, '--port', 'not-a-port']),
    err => /Invalid port/.test(err.stderr),
  )
})

test('CLI play --lan starts an ephemeral LAN server and warns when leak check hits', async () => {
  const dir = createFixtureReplayDir({ withLeak: true })
  const child = spawn(process.execPath, [cliPath, 'play', dir, '--lan', '--no-open'], {
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const exited = new Promise(resolveExit => child.once('exit', resolveExit))

  try {
    let stdout = ''
    let stderr = ''
    child.stderr.on('data', chunk => {
      stderr += chunk.toString('utf8')
    })

    const localUrl = await new Promise((resolveUrl, rejectUrl) => {
      const timer = setTimeout(() => {
        rejectUrl(new Error(`Timed out waiting for LAN server banner.\nstdout:\n${stdout}\nstderr:\n${stderr}`))
      }, 8000)

      child.stdout.on('data', chunk => {
        stdout += chunk.toString('utf8')
        const match = stdout.match(/Local\s*:\s*(http:\/\/localhost:\d+\/s\/[0-9a-f]{8}\/)/)
        if (match && stdout.includes('Tip     :')) {
          clearTimeout(timer)
          resolveUrl(match[1])
        }
      })

      child.once('exit', code => {
        clearTimeout(timer)
        rejectUrl(new Error(`CLI exited early (${code}).\nstdout:\n${stdout}\nstderr:\n${stderr}`))
      })
    })

    assert.match(stdout, /Replay live on LAN/)
    assert.match(stdout, /Network :/)
    assert.match(stdout, /Warning: Leak check flagged/)

    const parsed = new URL(localUrl)
    const rootRes = await fetch(`http://127.0.0.1:${parsed.port}/`)
    assert.equal(rootRes.status, 404)

    const replayRes = await fetch(localUrl)
    assert.equal(replayRes.status, 200)
    assert.match(await replayRes.text(), /LAN Share Fixture/)
  } finally {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill('SIGTERM')
    }
    await exited
    rmSync(dir, { recursive: true, force: true })
  }
})
