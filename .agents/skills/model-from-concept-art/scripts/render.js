async ({url, shots}) => {
  const T = await import("three")
  const {GLTFLoader} = await import("/examples/jsm/loaders/GLTFLoader.js")
  const {RoomEnvironment} = await import("/examples/jsm/environments/RoomEnvironment.js")
  const {KTX2Loader} = await import("/examples/jsm/loaders/KTX2Loader.js")
  const {MeshoptDecoder} = await import("/examples/jsm/libs/meshopt_decoder.module.js")
  const renderer = new T.WebGLRenderer({antialias: true, alpha: true, preserveDrawingBuffer: true})
  const ktx2 = new KTX2Loader().setTranscoderPath("/examples/jsm/libs/basis/").detectSupport(renderer)
  const model = (await new GLTFLoader().setKTX2Loader(ktx2).setMeshoptDecoder(MeshoptDecoder).loadAsync(url)).scene
  model.updateMatrixWorld(true)

  // World-space vertices, so framing follows the real outline and not a loose box.
  const points = [], materials = new Set(), pictures = new Map(), v = new T.Vector3()
  model.traverse(o => {
    if (!o.isMesh) return
    for (const m of [].concat(o.material)) {
      materials.add(m)
      for (const t of Object.values(m)) if (t?.isTexture && t.image) pictures.set(t.source.uuid, t.image.width * t.image.height)
    }
    const p = o.geometry.attributes.position
    const copies = o.isInstancedMesh ? o.count : 1
    const step = Math.max(1, Math.floor(p.count * copies / 200000))
    const at = new T.Matrix4()
    for (let c = 0; c < copies; c++) {
      if (o.isInstancedMesh) o.getMatrixAt(c, at)
      for (let i = 0; i < p.count; i += step) {
        o.getVertexPosition(i, v)
        if (o.isInstancedMesh) v.applyMatrix4(at)
        points.push(v.clone().applyMatrix4(o.matrixWorld))
      }
    }
  })
  const box = new T.Box3().setFromPoints(points)
  const size = box.getSize(new T.Vector3()), center = box.getCenter(new T.Vector3())
  const radius = size.length() / 2
  if (!(radius > 0 && Number.isFinite(radius))) throw Error("The model has no visible geometry")

  renderer.toneMapping = T.NeutralToneMapping
  renderer.shadowMap.enabled = true
  const scene = new T.Scene()
  scene.environment = new T.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture
  scene.environmentIntensity = 0.7
  model.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true })
  scene.add(model)
  const key = new T.DirectionalLight(0xffffff, 2)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  key.shadow.normalBias = radius * 0.004
  Object.assign(key.shadow.camera, {left: -radius, right: radius, top: radius, bottom: -radius, near: radius, far: radius * 6})
  key.target.position.copy(center)
  scene.add(key, key.target)

  const images = []
  let triangles = 0, calls = 0
  for (const {azimuth, elevation, fov, width, height, pad} of shots) {
    const a = T.MathUtils.degToRad(azimuth), e = T.MathUtils.degToRad(elevation)
    const direction = new T.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e))
    const distance = radius / Math.sin(T.MathUtils.degToRad(fov) / 2)
    const camera = new T.PerspectiveCamera(fov, 1, Math.max(distance - radius * 1.5, radius * 0.01), distance + radius * 1.5)
    if (Math.abs(elevation) > 89) camera.up.set(-Math.sin(a), 0, -Math.cos(a))
    camera.position.copy(center).addScaledVector(direction, distance)
    camera.lookAt(center)
    camera.updateMatrixWorld(true)
    // Crop the lens to the model's outline: moves the frame without changing perspective.
    let l = Infinity, r = -Infinity, b = Infinity, t = -Infinity
    for (const p of points) {
      v.copy(p).project(camera)
      l = Math.min(l, v.x); r = Math.max(r, v.x); b = Math.min(b, v.y); t = Math.max(t, v.y)
    }
    const aspect = width / height, zoom = 1 - 2 * pad
    const half = Math.max((r - l) / 2 / aspect, (t - b) / 2) / zoom
    const near = camera.near * Math.tan(T.MathUtils.degToRad(fov) / 2)
    const cx = (l + r) / 2, cy = (t + b) / 2
    camera.projectionMatrix.makePerspective((cx - half * aspect) * near, (cx + half * aspect) * near,
      (cy + half) * near, (cy - half) * near, camera.near, camera.far, camera.coordinateSystem)
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    // The light follows the camera so every view is lit the same way.
    key.position.copy(center).add(new T.Vector3(-1.2, 2, 1.6).normalize().multiplyScalar(radius * 3)
      .applyAxisAngle(new T.Vector3(0, 1, 0), a))
    renderer.setSize(width, height)
    renderer.info.autoReset = false
    renderer.info.reset()
    key.shadow.autoUpdate = false
    renderer.render(scene, camera)
    triangles = Math.max(triangles, renderer.info.render.triangles)
    calls = Math.max(calls, renderer.info.render.calls)
    key.shadow.needsUpdate = true
    renderer.render(scene, camera)
    images.push(renderer.domElement.toDataURL("image/png").split(",")[1])
  }
  const texels = [...pictures.values()].reduce((a, b) => a + b, 0)
  return {images, triangles, drawCalls: calls, materials: materials.size, textures: pictures.size, texels,
    seeThrough: [...materials].filter(m => m.transparent || m.transmission > 0).map(m => m.name || "unnamed"),
    metres: size.toArray().map(n => +n.toFixed(3))}
}
