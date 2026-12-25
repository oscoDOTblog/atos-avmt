import process from 'node:process'
import { Buffer } from 'node:buffer'
// Offline authoring tool. Evaluate the exported GLBs in the installed Three.js.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { createHash } from 'node:crypto'
import { chromium } from '@playwright/test'
import { buildSync } from 'esbuild'

const catalog = JSON.parse(readFileSync('scripts/motion/catalog.json'))
const root = resolve(process.argv[2] || 'artifacts/motion')
const output = resolve(process.argv[3] || 'artifacts/motion-review')
mkdirSync(output,{recursive:true})
const browser = await chromium.launch({executablePath:process.env.CHROMIUM || undefined})
try {
  const page = await browser.newPage()
  const script = buildSync({stdin: {contents: `
    import * as T from 'three'
    import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
    window.visual = {T,GLTFLoader}
  `,resolveDir:process.cwd()},bundle:true,write:false}).outputFiles[0].text
  await page.addScriptTag({content:script})
  await page.evaluate(()=>{
    const {T}=window.visual
    const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
    renderer.setSize(256,256)
    window.visual.renderer=renderer
  })
  const report={}
  for (const id of process.argv.length > 4 ? process.argv.slice(4) : Object.keys(catalog)){
    const bytes=readFileSync(join(root,id+'.glb'))
    const {frames,...metrics}=await page.evaluate(async ({id,encoded})=>{
      const {T,GLTFLoader,renderer}=window.visual
      const gltf=await new GLTFLoader().parseAsync(Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)).buffer,'')
      const root=gltf.scene, clip=gltf.animations[0]
      function check(ok,label){if(!ok)throw Error(id+' failed '+label)}
      check(gltf.animations.length===1 && clip.name===id && Math.abs(clip.duration-2)<.001,'clip contract')
      const scene=new T.Scene(), mixer=new T.AnimationMixer(root)
      const action=mixer.clipAction(clip)
      action.setLoop(T.LoopOnce,1)
      action.clampWhenFinished=true
      action.play()
      const sun=new T.DirectionalLight(0xfff6ed,2.42)
      sun.position.set(-2,4,4)
      const rim=new T.DirectionalLight(0xfff3e1,1.38)
      rim.position.set(1,3,-3)
      scene.add(root,sun,rim,new T.HemisphereLight(0xfffbf4,0xf5d6bf,1.94))
      const at=t=>{action.reset().play();mixer.setTime(t);root.updateMatrixWorld(true)}
      const node=name=>root.getObjectByName(name)
      const point=name=>node(name).getWorldPosition(new T.Vector3())
      const frame=()=>root.children.flatMap(n=>n.matrixWorld.toArray())
      const bounds=new T.Box3()
      const apple=node('Apple'),door=node('Door')
      const grip=new T.Vector3(-.235,.20,.068).multiplyScalar(.374)
      const heights=[],angles=[],travel=[],tilt=[]
      const prop=node('Cup') || node('Bread')
      let gripLocal
      let motion=0,previous
      for(let step=0;step<=96;step++){
        at(step/48)
        const state=frame()
        check(state.every(Number.isFinite),'non-finite transform')
        if(previous)motion+=state.reduce((a,v,i)=>a+Math.abs(v-previous[i]),0)
        previous=state
        bounds.expandByObject(root,true)
        if(id==='i-am-a-student'){
          check(point('Hand').distanceTo(point('Pencil'))<.00025,'pencil grip')
          if(step===24) check(point('Hand').x<.055, 'indicate self')
          if(step===96) check(point('Hand').x>.13, 'write across page')
        }
        if(prop){
          const gripPoint=prop.worldToLocal(point('Hand'))
          gripLocal??=gripPoint.clone()
          check(gripLocal.distanceTo(gripPoint)<.00025,'sliding meal prop')
          travel.push(prop.position.y)
          tilt.push(prop.quaternion.angleTo(new T.Quaternion()))
        }
        if(node('classmate-head'))travel.push(point('Head').distanceTo(point('classmate-head')))
        if(node('Finch'))travel.push(point('Hand').y)
        if(node('mother-body') && id==='thanks')tilt.push(node('Torso').quaternion.angleTo(new T.Quaternion()))
        if(apple){
          const h=point('Apple').y-new T.Box3().setFromObject(node('Table'),true).max.y
          check(h>=-.0001,'table penetration')
          if(h>.0001)check(point('Hand').sub(point('Apple')).distanceTo(grip)<.0002,'grip')
          heights.push(h)
        }
        if(door){
          const handle=door.localToWorld(new T.Vector3(-.839,1.48,.191).multiplyScalar(.374))
          check(handle.distanceTo(point('Hand'))<.0002,'door handle')
          angles.push(door.quaternion.angleTo(new T.Quaternion()))
        }
      }
      const range=series=>Math.max(...series)-Math.min(...series)
      if(prop)check(range(travel)>.18,'bring food or cup up')
      if(id==='drink')check(range(tilt)>.65,'cup tilt')
      if(id==='hello'||id==='goodbye'){
        check((travel.at(-1)-travel[0])*(id==='hello'?-1:1)>.18,'approach or part')
      }
      if(id==='thanks')check(range(tilt)>.12,'bow')
      if(id==='look'||id==='listen')check(travel.at(-1)-travel[0]>.39,'attention gesture')
      if(id==='family')check(root.children.filter(n=>n.name.endsWith('-head')).length===7,'family group')
      if(node(id+'-head'))check(point('Hand').x>.35,'present relative')
      for(const series of [heights,angles]){
        if(!series.length)continue
        const sign=['open','pick-up'].includes(id)?1:-1
        check(sign*(series.at(-1)-series[0])>.27,'direction')
        check(series.slice(1).every((x,i)=>sign*(x-series[i])>=-.0001),'reversal')
      }
      check(motion>.1 && Math.abs(bounds.min.y)<.001,'visible motion and ground')
      const last=frame()
      mixer.update(.4);root.updateMatrixWorld(true)
      check(frame().every((v,i)=>Math.abs(v-last[i])<1e-5),'final hold')
      at(0)
      const first=frame()
      mixer.update(.73)
      action.paused=true
      root.updateMatrixWorld(true)
      const frozen=frame()
      mixer.update(.25);root.updateMatrixWorld(true)
      check(frame().every((v,i)=>Math.abs(v-frozen[i])<1e-5),'pause')
      at(0)
      check(frame().every((v,i)=>Math.abs(v-first[i])<1e-5),'replay')
      const mid=bounds.getCenter(new T.Vector3()), size=bounds.getSize(new T.Vector3())
      const span=Math.max(size.x,size.y)*1.19
      const az=door?-23:['drink','eat'].includes(id)?-22:id==='family'?0:7
      const cam=new T.OrthographicCamera(-span/2,span/2,span/2,-span/2,.01,30)
      const frames=[]
      for(const t of [0,.5,1,1.5,2,1.25]){
        at(t)
        const a=(frames.length===5?66:az)*Math.PI/180
        cam.position.copy(mid).add(new T.Vector3(Math.sin(a)*6,.65,Math.cos(a)*6))
        cam.lookAt(mid)
        renderer.render(scene,cam)
        frames.push(renderer.domElement.toDataURL().split(',')[1])
      }
      const {calls,triangles}=renderer.info.render
      root.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}})
      return {frames,az,span,center:mid.toArray(),triangles,calls,tracks:clip.tracks.length}
    },{id,encoded:bytes.toString('base64')})
    frames.forEach((data,i)=>writeFileSync(join(output,id+'-'+i+'.png'),Buffer.from(data,'base64')))
    report[id]={...metrics,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')}
    console.log(id,metrics.triangles,metrics.calls)
  }
  writeFileSync(join(output,'report.json'),JSON.stringify(report,null,2)+'\n')
} finally {await browser.close()}
