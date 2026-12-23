import process from 'node:process'
// Bundle a local review file. No app imports, runtime services or network requests.
import { readFileSync,writeFileSync,mkdirSync } from 'node:fs'
import { buildSync } from 'esbuild'

mkdirSync('artifacts', {recursive:true})
const read = path => readFileSync(path,'utf8')
const url = (type,path) => 'data:'+type+';base64,'+readFileSync(path).toString('base64')
const catalog = JSON.parse(read('scripts/motion/catalog.json'))
const metrics = JSON.parse(read('art/motion/measurements.json'))
const assets = Object.entries(catalog).map(([id,[hanzi,pinyin,en]])=>({
  id,hanzi,pinyin,en,...metrics[id],
  glb:url('model/gltf-binary','art/motion/'+id+'.glb'),
  card:url('image/png','art/motion/'+id+'.png'),
  // The existing "eat" audio teaches 食, not 吃. Only 你好 has a matching recording.
  voice:id==='hello' ? url('audio/mpeg','public/assets/audio/zh/hello.mp3') : null,
}))
const script = buildSync({entryPoints:['scripts/motion/player.js'],bundle:true,minify:true,write:false}).outputFiles[0].text
const code = '/* '+read('node_modules/three/LICENSE')+' */\n'+script.replaceAll('</script','<\\/script')
const html = read('scripts/motion/player.html').replace('DATA_HERE',()=>JSON.stringify(assets)).replace('CODE_HERE',()=>code)
writeFileSync(process.argv[2] || 'artifacts/AVMT-Motion.html',html)
