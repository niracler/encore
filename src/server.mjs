import { randomBytes } from 'node:crypto'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { networkInterfaces } from 'node:os'
import { extname, join, resolve, sep } from 'node:path'
import { spawn } from 'node:child_process'

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.pdf': 'application/pdf',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.md': 'text/markdown; charset=utf-8',
}

export function openBrowser(url) {
  const platform = process.platform
  const cmd = platform === 'darwin' ? 'open' : platform === 'win32' ? 'cmd' : 'xdg-open'
  const args = platform === 'win32' ? ['/c', 'start', '', url] : [url]
  try {
    const child = spawn(cmd, args, { stdio: 'ignore', detached: true })
    child.unref()
  } catch {
    // Ignore browser launch errors on headless machines
  }
}

export function isLoopbackHost(host) {
  if (!host) return true
  const normalized = String(host).trim().replace(/^\[|\]$/g, '').toLowerCase()
  return (
    normalized === 'localhost' ||
    normalized.endsWith('.localhost') ||
    normalized === '::1' ||
    normalized.startsWith('127.') ||
    normalized.startsWith('::ffff:127.')
  )
}

function isWildcardHost(host) {
  const normalized = String(host || '').trim().replace(/^\[|\]$/g, '').toLowerCase()
  return normalized === '' || normalized === '0.0.0.0' || normalized === '::'
}

function formatHostForUrl(host) {
  const clean = String(host).trim().replace(/^\[|\]$/g, '')
  return clean.includes(':') ? `[${clean}]` : clean
}

function usesLocalhostDisplayHost(host) {
  const normalized = String(host || '').trim().replace(/^\[|\]$/g, '').toLowerCase()
  return normalized === '' || normalized === 'localhost' || normalized === '127.0.0.1' || normalized === '0.0.0.0' || normalized === '::'
}

function encodeBasePath(basePath) {
  if (basePath === '/') return '/'
  return `/${basePath
    .slice(1, -1)
    .split('/')
    .map(segment => encodeURIComponent(segment))
    .join('/')}/`
}

function lanAddressRank(address) {
  if (address.startsWith('192.168.')) return 0
  if (address.startsWith('10.')) return 1
  const match = /^172\.(\d+)\./.exec(address)
  if (match) {
    const octet = Number(match[1])
    if (octet >= 16 && octet <= 31) return 2
  }
  return 3
}

export function listLanAddresses(interfaces = networkInterfaces()) {
  const seen = new Set()
  const addresses = []
  for (const entries of Object.values(interfaces || {})) {
    for (const entry of entries || []) {
      const isIPv4 = entry.family === 'IPv4' || entry.family === 4
      if (!isIPv4 || entry.internal) continue
      if (!entry.address || entry.address.startsWith('169.254.')) continue
      if (seen.has(entry.address)) continue
      seen.add(entry.address)
      addresses.push(entry.address)
    }
  }
  return addresses
    .map((address, index) => ({ address, rank: lanAddressRank(address), index }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map(item => item.address)
}

function normalizeBasePath(basePath) {
  const trimmed = String(basePath || '').trim()
  if (!trimmed || trimmed === '/') return '/'
  const collapsed = trimmed.replace(/^\/+|\/+$/g, '').replace(/\/{2,}/g, '/')
  return collapsed ? `/${collapsed}/` : '/'
}

export function serveReplayDir(rootDir, { port, host = '127.0.0.1', open = false, basePath } = {}) {
  const baseDir = resolve(rootDir)
  const bindHost = host || '127.0.0.1'
  const loopback = isLoopbackHost(bindHost)
  const wildcard = isWildcardHost(bindHost)
  const explicitPort = port !== undefined && port !== null
  const requestedPort = explicitPort ? Number(port) : loopback ? 4180 : 0
  if (!Number.isInteger(requestedPort) || requestedPort < 0 || requestedPort > 65535) {
    return Promise.reject(new Error(`Invalid port: ${port}`))
  }

  const resolvedBasePath =
    basePath !== undefined
      ? normalizeBasePath(basePath)
      : loopback
        ? '/'
        : `/s/${randomBytes(4).toString('hex')}/`
  const encodedBasePath = encodeBasePath(resolvedBasePath)
  const trimmedBasePath = resolvedBasePath === '/' ? '' : resolvedBasePath.slice(0, -1)

  const handler = (req, res) => {
    const [rawPath = '/', rawQuery = ''] = (req.url || '/').split('?')
    let decodedPath
    try {
      decodedPath = decodeURIComponent(rawPath)
    } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end('400 Bad Request')
      return
    }

    let reqPath
    if (resolvedBasePath !== '/') {
      if (decodedPath === trimmedBasePath) {
        const location = rawQuery ? `${encodedBasePath}?${rawQuery}` : encodedBasePath
        res.writeHead(302, { Location: location })
        res.end()
        return
      }
      if (!decodedPath.startsWith(resolvedBasePath)) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
        res.end('404 Not Found')
        return
      }
      const relativePath = decodedPath.slice(resolvedBasePath.length)
      reqPath = relativePath ? `/${relativePath}` : '/index.html'
    } else {
      reqPath = decodedPath === '/' ? '/index.html' : decodedPath
    }

    const filePath = resolve(baseDir, `.${reqPath.startsWith('/') ? reqPath : `/${reqPath}`}`)

    if ((filePath !== baseDir && !filePath.startsWith(baseDir + sep)) || !existsSync(filePath)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end('404 Not Found')
      return
    }

    const st = statSync(filePath)
    const targetFile = st.isDirectory() ? join(filePath, 'index.html') : filePath
    if (!existsSync(targetFile)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end('404 Not Found')
      return
    }

    const ext = extname(targetFile).toLowerCase()
    const contentType = MIME_TYPES[ext] || 'application/octet-stream'
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    })
    if (req.method === 'HEAD') {
      res.end()
      return
    }
    createReadStream(targetFile).pipe(res)
  }

  return new Promise((resolvePromise, rejectPromise) => {
    let currentPort = requestedPort
    const maxPort = requestedPort > 0 ? Math.min(requestedPort + 20, 65535) : 0
    const tryListen = () => {
      const server = createServer(handler)
      server.once('error', err => {
        if (err.code === 'EADDRINUSE' && requestedPort > 0 && currentPort < maxPort) {
          currentPort++
          tryListen()
        } else {
          rejectPromise(err)
        }
      })
      server.listen(currentPort, bindHost, () => {
        const addr = server.address()
        const actualPort = typeof addr === 'object' && addr ? addr.port : currentPort
        const suffix = encodedBasePath === '/' ? '' : encodedBasePath
        const url = usesLocalhostDisplayHost(bindHost)
          ? `http://localhost:${actualPort}${suffix}`
          : `http://${formatHostForUrl(bindHost)}:${actualPort}${suffix}`
        const networkUrls = loopback
          ? []
          : wildcard
            ? listLanAddresses().map(ip => `http://${ip}:${actualPort}${suffix}`)
            : [url]
        if (open) openBrowser(url)
        resolvePromise({
          server,
          url,
          port: actualPort,
          host: bindHost,
          basePath: resolvedBasePath,
          networkUrls,
        })
      })
    }
    tryListen()
  })
}
