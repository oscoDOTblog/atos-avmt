// The three standalone previews use the same player. Keep embedded artwork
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
    const groups = ['Cast', 'Family', 'Introductions', 'Classroom', 'Conversation', 'Actions', 'Position', 'Market', 'Nature and tools', 'People and body', 'Mandarin Market']
    return Object.entries(json('scripts/cast/catalog.json')).map(([id, hanzi]) => {
      if (!labels[id]) throw new Error('Missing cast label for ' + id)
      return {id, hanzi, en: labels[id], group: groups[Number(id.slice(0, 2)) || 0], path: 'art/characters/' + id + '/' + id}
    })
  }
  return Object.entries(json('scripts/motion/catalog.json')).map(([id, [hanzi, pinyin, en]], i) => ({
    id, hanzi, pinyin, en, group: i < 8 ? 'Everyday actions' : i < 11 ? 'Conversation' : i < 18 ? 'Family' : i < 24 ? 'People and wishes' : id === 'handover' ? 'Mandarin Market' : 'Gestures', path: 'art/motion/' + id,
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

export function previews(only) {
  const script = buildSync({
    entryPoints: ['scripts/motion/player.js'], bundle: true, minify: true, write: false,
  }).outputFiles[0].text
  const code = '/* ' + read('node_modules/three/LICENSE') + ' */\n' + script.replaceAll('</script', '<\\/script')
  const pages = new Map()
  const cards = []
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
