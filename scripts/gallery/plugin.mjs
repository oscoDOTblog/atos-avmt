import { previews } from './pack.mjs'

// Serve the same self-contained documents in development and on a static host.
// Emitting assets instead of entry chunks keeps them out of the PWA precache.
export function artGallery() {
  return {
    name: 'avmt-art-gallery',
    configureServer(server) {
      let pages
      server.watcher.on('all', (_event, path) => {
        if (/gallery\.html$|\/(art|scripts\/(gallery|motion|objects|cast))\//.test(path)) pages = undefined
      })
      server.middlewares.use((request, response, next) => {
        const path = request.url.split('?')[0].slice(1)
        if (path !== 'gallery.html' && !path.startsWith('gallery/')) return next()
        pages ??= previews()
        if (!pages.has(path)) return next()
        response.setHeader('Content-Type', 'text/html; charset=utf-8')
        response.end(pages.get(path))
      })
    },
    generateBundle() {
      for (const [fileName, source] of previews()) this.emitFile({type: 'asset', fileName, source})
    },
  }
}
