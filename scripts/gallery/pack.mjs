// Keep the four standalone previews, their embedded artwork
// and the viewer's copy of Three out of the application module graph.
import { readFileSync } from 'node:fs'
import { buildSync } from 'esbuild'

const read = path => readFileSync(path, 'utf8')
const json = path => JSON.parse(read(path))
const url = (type, path) => 'data:' + type + ';base64,' + readFileSync(path).toString('base64')
const image = path => url('image/png', path + '.png')

const collections = [
  { id: 'objects', file: 'AVMT-3D-viewer.html', zh: '物品', en: 'Objects', cover: 'art/vocabulary/horse/horse' },
  { id: 'cast', file: 'AVMT-Cast.html', zh: '人物与场景', en: 'Cast & scenes', cover: 'art/characters/01-family/01-family' },
  { id: 'motion', file: 'AVMT-Motion.html', zh: '动作', en: 'Motion studies', cover: 'art/motion/hello' },
]

function catalogue(kind) {
  if (kind === 'objects') {
    const studies = json('scripts/objects/studies.json')
    const groups = Object.entries(json('scripts/gallery/object-groups.json'))
    const lost = studies.filter(({key}) => !groups.some(([, keys]) => keys.includes(key)))
    if (lost.length) throw new Error('Missing object group for ' + lost.map(d => d.key).join(', '))
    return groups.flatMap(([group, keys]) => studies.filter(d => keys.includes(d.key)).map(({key, hanzi, pinyin, name}) => ({
      id: key, hanzi, pinyin, en: name, group, path: 'art/vocabulary/' + key + '/' + key,
    })))
  }
  if (kind === 'cast') {
    const labels = json('scripts/gallery/cast-labels.json')
    const groups = ['Cast', 'Family', 'Introductions', 'Classroom', 'Conversation', 'Actions', 'Position', 'Market', 'Nature and tools', 'People and body', 'Mandarin Market', 'Size and shape', 'Activity props', 'Phrases']
    return Object.entries(json('scripts/cast/catalog.json')).map(([id, hanzi]) => {
      if (!labels[id]) throw new Error('Missing cast label for ' + id)
      return {id, hanzi, en: labels[id], group: groups[Number(id.slice(0, 2)) || 0], path: 'art/characters/' + id + '/' + id}
    })
  }
  return Object.entries(json('scripts/motion/catalog.json')).map(([id, [hanzi, pinyin, en]], i) => ({
    id, hanzi, pinyin, en, group: i < 8 ? 'Everyday actions' : i < 11 ? 'Conversation' : i < 18 ? 'Family' : i < 24 ? 'People and wishes' : id === 'i-am-a-student' ? 'Sentence pilot' : id === 'handover' ? 'Mandarin Market' : 'Gestures', path: 'art/motion/' + id,
  }))
}

function pack({id, en, zh}, items, code) {
  const motion = id === 'motion'
  const metrics = motion && json('art/motion/measurements.json')
  const assets = items.map(({path, ...item}) => {
    const info = motion ? metrics[item.id] : json(path.slice(0, path.lastIndexOf('/')) + '/metadata.json')
    return {
      ...item, triangles: info.triangles, az: motion ? info.az : info.azimuth,
      elevation: info.elevation, center: info.center, span: info.span,
      glb: url('model/gltf-binary', path + '.glb'), card: image(path),
      // Only 你好 has an exact recording. The app's "eat" audio teaches 食, not 吃.
      voice: motion && item.id === 'hello' ? url('audio/mpeg', 'public/assets/audio/zh/hello.mp3') : null,
    }
  })
  // One element per item, so the page can count them as they arrive.
  const parts = assets.map(item => JSON.stringify(item).replaceAll('<', '\\u003c'))
  return read('scripts/motion/player.html')
    .replace('TOTAL_LENGTH', String(parts.reduce((sum, part) => sum + part.length, 0)))
    .replaceAll('COLLECTION_ID', id).replaceAll('COLLECTION_TITLE', en.replaceAll('&', '&amp;'))
    .replace('SEAL', zh[0])
    .replace('DATA_HERE', () => parts.map(part => '<script class="item" type="application/json">' + part + '</script>').join('\n'))
    .replace('CODE_HERE', () => code)
}

// Build the mixed showcase from the same artwork as Cast and Motion. The
// selection fixes the presentation order and supplies missing cast pinyin.
function featuredPage() {
  const root = 'scripts/gallery/featured/'
  const entries = new Map([...catalogue('cast'), ...catalogue('motion')].map(item => [item.path, item]))
  const metrics = json('art/motion/measurements.json')
  const ids = new Set()
  const catalog = json(root + 'selection.json').map(([key, pinyin]) => {
    const motion = !pinyin
    const path = motion ? 'art/motion/' + key : 'art/characters/' + key + '/' + key
    const entry = entries.get(path)
    const id = key.replace(/^\d\d-/, '')
    if (!entry || ids.has(id)) throw new Error('Missing or duplicate featured asset: ' + key)
    ids.add(id)
    const info = motion ? metrics[key] : json('art/characters/' + key + '/metadata.json')
    const group = key.startsWith('13-') ? 'phrases' : key.startsWith('08-') ? 'nature' : key.startsWith('10-') || key === 'handover' ? 'market' : 'people'
    return {
      id, group, motion, han: entry.hanzi, en: entry.en, py: pinyin ?? entry.pinyin,
      az: info.az ?? info.azimuth, el: info.elevation ?? 6, center: info.center, span: info.span,
      tris: info.triangles, bytes: info.bytes, glb: url('model/gltf-binary', path + '.glb'), card: image(path),
    }
  })
  const covers = Object.fromEntries(['market', 'phrases', 'people', 'nature'].map(id => [id, url('image/webp', root + id + '.webp')]))
  const css = read(root + 'style.css').replace(/url\(([^)]+\.(otf|ttf))\)/g,
    (_, file, type) => 'url(' + url('font/' + type, root + file) + ')')
  const script = buildSync({
    entryPoints: [root + 'app.js'], bundle: true, minify: true, write: false,
  }).outputFiles[0].text
  const licenses = [read('node_modules/three/LICENSE'), read(root + 'LICENSE-DMSans.txt'),
    'HZ.otf uses Noto Sans CJK SC Bold.\n' + read('public/fonts/LICENSE-NotoSansCJK.txt').replace(/^[\s\S]*?Copyright notice/, 'Copyright notice')]
  const html = read(root + 'index.html')
    .replace('MARKET_COVER', url('image/webp', root + 'cover.webp'))
    .replace('ITEM_COUNT', String(catalog.length))
    .replace('/* STYLES */', () => css)
    .replace('DATA_HERE', () => JSON.stringify({catalog, covers}).replaceAll('<', '\\u003c'))
    .replace('CODE_HERE', () => '/* ' + licenses.join('\n') + ' */\n' + script.replaceAll('</script', '<\\/script'))
  return {html, count: catalog.length}
}

export function previews(only) {
  const script = buildSync({
    entryPoints: ['scripts/motion/player.js'], bundle: true, minify: true, write: false,
  }).outputFiles[0].text
  const code = '/* ' + read('node_modules/three/LICENSE') + ' */\n' + script.replaceAll('</script', '<\\/script')
  const pages = new Map()
  const cards = []
  if (!only || only === 'featured') {
    const {html, count} = featuredPage()
    const file = 'AVMT-New-Assets.html'
    const path = 'gallery/' + file
    pages.set(path, html)
    const size = (Buffer.byteLength(html) / 1e6).toFixed(1)
    cards.push(`<article class="featured">
      <a class="open" href="./${path}">
        <div class="art"><img alt="" src="${url('image/webp', 'scripts/gallery/featured/cover.webp')}"></div>
        <h2><span lang="zh-Hans">新增素材</span> New assets</h2>
        <div class="meta">${count} models and animations <span aria-hidden="true">→</span></div>
      </a>
      <a class="download" href="./${path}" download="${file}" aria-label="Download New assets HTML">↓ 保存网页 / Save HTML · ${size} MB</a>
    </article>`)
  }
  for (const collection of collections) {
    const {id, file, zh, en, cover} = collection
    if (only && id !== only) continue
    const items = catalogue(id)
    const html = pack(collection, items, code)
    const path = 'gallery/' + file
    pages.set(path, html)
    if (only) continue
    const size = (Buffer.byteLength(html) / 1e6).toFixed(1)
    cards.push(`<article class="${id}">
      <a class="open" href="./${path}">
        <div class="art"><img alt="" src="${image(cover)}"></div>
        <h2><span lang="zh-Hans">${zh}</span> ${en.replaceAll('&', '&amp;')}</h2>
        <div class="meta">${items.length} ${id === 'motion' ? 'clips' : 'models'}<span aria-hidden="true">→</span></div>
      </a>
      <a class="download" href="./${path}" download="${file}" aria-label="Download ${en} HTML">↓ 保存网页 / Save HTML · ${size} MB</a>
    </article>`)
  }
  if (!only) pages.set('gallery.html', read('gallery.html').replace('<!-- collections -->', () => cards.join('\n')))
  return pages
}
