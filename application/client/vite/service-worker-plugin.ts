import { createHash } from 'node:crypto'
import type { Plugin } from 'vite'

// The app shell only. Requests for data are never intercepted, so nothing signed-in is ever written to a cache.
const WORKER = `
const CACHE = 'nutrilens-' + VERSION
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)))
})
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('nutrilens-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})
self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting()
})
self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('/')))
  } else if (SHELL.includes(url.pathname)) {
    event.respondWith(caches.match(url.pathname).then((hit) => hit || fetch(request)))
  }
})
`

export function serviceWorker(): Plugin {
  return {
    name: 'nutrilens-service-worker',
    apply: 'build',
    generateBundle(_options, bundle) {
      const built = Object.keys(bundle)
        .filter((file) => file.startsWith('assets/') && /\.(js|css|woff2)$/.test(file))
        .map((file) => `/${file}`)
      const shell = ['/', '/favicon.svg', '/manifest.webmanifest', ...built.sort()]
      // The HTML carries the hashed entry names, so hashing the list changes the version on every code change.
      const version = createHash('sha256').update(shell.join('\n')).digest('hex').slice(0, 12)
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: `const VERSION = '${version}'\nconst SHELL = ${JSON.stringify(shell)}\n${WORKER}`,
      })
    },
  }
}
