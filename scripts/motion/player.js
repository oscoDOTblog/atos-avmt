// Standalone art viewer, outside the app and its runtime manifest.
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

const el=id=>document.getElementById(id)
const data=JSON.parse(el('assets').textContent)
const view=el('view'),still=el('freeze'),scrub=el('scrub'),buttons=[]
const speech=new Audio()
const kind=document.documentElement.dataset.kind
const motion=kind==='motion'
if(location.protocol!=='file:' || location.pathname.includes('/gallery/AVMT-'))el('back').hidden=false
const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.01,30)
let current=0,token=0,hide=false,speed=1,seconds=0,running=false,muted=false
let renderer,controls,model,mixer,action,last,raf
still.checked=matchMedia('(prefers-reduced-motion: reduce)').matches
let grid
data.forEach((d,i)=>{
  if(d.group!==data[i-1]?.group){
    const title=document.createElement('h2')
    title.textContent=d.group
    grid=document.createElement('div')
    grid.className='grid'
    el('library').append(title,grid)
  }
  const button=document.createElement('button')
  button.className='tile'
  button.innerHTML='<img alt="" src="'+d.card+'"><span></span>'
  button.onclick=()=>select(i)
  grid.append(button)
  buttons.push(button)
})

function render(){
  if(renderer)renderer.render(scene,cam)
}
function fit(){
  if(!renderer)return
  const w=view.clientWidth,h=view.clientHeight
  if(!w||!h)return
  renderer.setSize(w,h)
  const s=(data[current].span ?? 1.3)/2
  cam.right=s*Math.max(1,w/h)
  cam.left=-cam.right
  cam.top=s*Math.max(1,h/w)
  cam.bottom=-cam.top
  cam.updateProjectionMatrix()
  render()
}
function reset(){
  if(!controls)return
  const d=data[current],a=d.az*Math.PI/180
  controls.target.fromArray(d.center)
  const elevation=motion?Math.atan(.65/6):d.elevation*Math.PI/180
  cam.position.copy(controls.target).add(new T.Vector3().setFromSphericalCoords(6,Math.PI/2-elevation,a))
  cam.zoom=1
  controls.update()
  fit()
}
try{
  renderer=new T.WebGLRenderer({antialias:true,alpha:true})
  renderer.setPixelRatio(Math.min(devicePixelRatio,2))
  view.append(renderer.domElement)
  controls=new OrbitControls(cam,renderer.domElement)
  controls.enablePan=false
  controls.minZoom=.6
  controls.maxZoom=4
  controls.addEventListener('change',render)
  const key=new T.DirectionalLight(0xfff6ed,2.42)
  key.position.set(-2,4,4)
  const rim=new T.DirectionalLight(0xfff3e1,1.38)
  rim.position.set(1,3,-3)
  scene.add(key,rim,new T.HemisphereLight(0xfffbf4,0xf5d6bf,1.94))
  new ResizeObserver(fit).observe(view)
}catch{
  renderer=null
  still.checked=still.disabled=el('reset').disabled=true
  el('hint').textContent='WebGL unavailable · Showing matching cards'
}
function wording(){
  const d=data[current]
  el('hanzi').textContent=hide?'':d.hanzi
  el('pin').textContent=hide?'':d.pinyin ?? d.group
  el('gloss').textContent=hide?'':d.en
  el('hide').textContent=hide?'Show words':'Hide words'
  buttons.forEach((b,i)=>{
    const label=document.createElement('strong')
    label.lang='zh'
    label.textContent=data[i].hanzi
    if(hide)b.lastChild.textContent='#'+(i+1)
    else b.lastChild.replaceChildren(label,data[i].en)
    b.setAttribute('aria-pressed',String(current===i))
  })
}
function seek(t){
  seconds=Math.min(2,Math.max(0,t))
  if(action){
    action.reset().play()
    mixer.setTime(seconds)
    render()
  }
  scrub.value=seconds
  el('time').textContent=seconds.toFixed(2)+' s'
  el('play').textContent=running?'Pause':seconds>=2?'Replay':'Play'
}
function pause(){
  running=false
  cancelAnimationFrame(raf)
  speech.pause()
  seek(seconds)
}
function tick(now){
  if(!running)return
  seek(seconds+Math.max(0,now-last)*speed/1000)
  last=now
  if(seconds>=2){pause();return}
  raf=requestAnimationFrame(tick)
}
function speak(){
  if(!muted && data[current].voice){
    speech.currentTime=seconds
    speech.playbackRate=speed
    speech.play().catch(e=>{
      if(e.name!=='AbortError')el('hint').textContent='Audio unavailable · Check the recording and replay'
    })
  }
}
function play(){
  if(running){pause();return}
  if(still.checked || !action)return
  if(seconds>=2)seek(0)
  running=true
  last=performance.now()
  speak()
  tick(last)
}
function narration(){
  speech.pause()
  const src=data[current].voice
  if(src)speech.src=src
  else speech.removeAttribute('src')
  el('mute').textContent=!src?'Silent':muted?'Unmute':'Mute'
  el('mute').disabled=!src
}
function dispose(obj){
  scene.remove(obj)
  obj.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}})
}
async function select(i){
  const ticket=++token
  pause()
  current=(i+data.length)%data.length
  const d=data[current]
  view.dataset.shown=''
  if(model)dispose(model)
  model=mixer=action=null
  el('counter').textContent=String(current+1).padStart(2,'0')+' / '+data.length+' · '+d.triangles.toLocaleString('en-US')+' tris'
  el('save').href=d.glb
  el('save').download=d.id+'.glb'
  wording()
  narration()
  buttons[current].scrollIntoView({block:'nearest',inline:'nearest'})
  el('play').disabled=scrub.disabled=el('speed').disabled=true
  view.style.backgroundImage='url('+d.card+')'
  if(!renderer){seek(2);return}
  render()
  const bytes=Uint8Array.from(atob(d.glb.split(',')[1]),s=>s.charCodeAt(0))
  const g=await new GLTFLoader().parseAsync(bytes.buffer,'')
  if(ticket!==token){dispose(g.scene);return}
  view.style.backgroundImage=''
  model=g.scene
  scene.add(model)
  if(!motion){
    const bounds=new T.Box3().setFromObject(model,true)
    d.center=bounds.getCenter(new T.Vector3()).toArray()
    d.span=Math.max(...bounds.getSize(new T.Vector3()).toArray())*(kind==='cast'?1.23:1.31)
    reset()
    view.dataset.shown=d.id
    return
  }
  mixer=new T.AnimationMixer(model)
  action=mixer.clipAction(g.animations[0])
  action.setLoop(T.LoopOnce,1)
  action.clampWhenFinished=true
  reset()
  el('play').disabled=scrub.disabled=el('speed').disabled=still.checked
  seek(still.checked?2:0)
  view.dataset.shown=d.id
  if(!still.checked)play()
}
el('prev').onclick=()=>select(current-1)
el('next').onclick=()=>select(current+1)
el('play').onclick=play
el('reset').onclick=reset
el('hide').onclick=()=>{hide=!hide;wording()}
el('speed').onclick=()=>{
  speed=speed===1?.5:1
  speech.playbackRate=speed
  el('speed').textContent=speed+'×'
}
el('voice').onchange=event=>{
  const file=event.target.files[0]
  if(!file)return
  pause()
  const d=data[current]
  if(d.voice?.startsWith('blob:'))URL.revokeObjectURL(d.voice)
  d.voice=URL.createObjectURL(file)
  event.target.value=''
  muted=false
  narration()
  el('hint').textContent='Local recording for this clip · First two seconds · This session only'
  if(!still.checked){seek(0);play()}
}
el('mute').onclick=()=>{
  muted=!muted
  narration()
  if(running)speak()
}
still.onchange=()=>select(current)
scrub.oninput=()=>{const t=+scrub.value;pause();seek(t)}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
window.addEventListener('keydown',e=>{
  if(e.target.tagName==='INPUT')return
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.preventDefault()
    select(current+(e.key==='ArrowLeft'?-1:1))
  }
})
select(0)
