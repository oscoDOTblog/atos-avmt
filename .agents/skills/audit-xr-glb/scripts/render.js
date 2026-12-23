async (url) => {
  const T=await import("three")
  const {GLTFLoader}=await import("/examples/jsm/loaders/GLTFLoader.js")
  const gltf=await new GLTFLoader().loadAsync(url)
  const model=gltf.scene
  model.updateMatrixWorld(true)
  const names=[],sockets={},materials=new Set(),textures=new Set()
  let skins=0
  model.traverse(o=>{
    if(o.name) names.push(o.name)
    if(o.name.startsWith('SOCKET_')) sockets[o.name]=o.matrixWorld.toArray()
    if(o.isSkinnedMesh) skins++
    if(o.material) for(const m of [].concat(o.material)){
      materials.add(m)
      for(const field of Object.values(m)) if(field?.isTexture) textures.add(field)
    }
  })
  const bounds=new T.Box3().setFromObject(model,true)
  const size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3())
  const r=size.length()*.58
  if(!(r>0 && Number.isFinite(r))) throw Error("Invalid model bounds")
  const scene=new T.Scene()
  scene.add(model,new T.HemisphereLight(0xfff7ef,0xafaab0,1.65))
  scene.background=new T.Color(0x384355)
  const light=new T.DirectionalLight(0xffebd4,2.3)
  light.position.set(3,5,4)
  scene.add(light)
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
  renderer.setSize(480,480)
  const frames=[]
  for(const side of [1,-1]){
    const camera=new T.OrthographicCamera(-r,r,r,-r,r*.01,r*10)
    camera.position.copy(center).addScaledVector(new T.Vector3(.65*side,.44,side).normalize(),r*4)
    camera.lookAt(center)
    renderer.render(scene,camera)
    const {calls,triangles}=renderer.info.render
    frames.push({calls,triangles})
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=480
    canvas.style.display="inline-block"
    canvas.getContext("2d").drawImage(renderer.domElement,0,0)
    document.body.appendChild(canvas)
  }
  if(!frames.every(f=>f.calls>0 && f.triangles>0)) throw Error("No drawn mesh")
  return {three:T.REVISION, size:size.toArray(),min:bounds.min.toArray(),max:bounds.max.toArray(),
    names,sockets,skins,clips:gltf.animations.map(a=>a.name),materials:materials.size,
    textures:textures.size,frames,triangles:Math.max(...frames.map(f=>f.triangles))}
}
