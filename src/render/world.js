import { RINK } from '../game/rink.js'
import { makeLake } from './lake.js'
import { studioMap } from './materials.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { holidayLights, lightVillage, makeGlass, makeRink, shadow, snowfall } from './effects.js'

const { clamp, lerp, smoothstep, damp } = T.MathUtils
export async function createWorld(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const camera = new T.PerspectiveCamera(30, 1, 0.2, 110)
  const scene = new T.Scene()
  const { scene: village } = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .loadAsync('./models/village.glb')
  const model = new T.Group(),
    front = new T.Group(),
    base = new T.Group()
  model.add(village, front, base)
  scene.add(model)
  const studio = studioMap()
  lightVillage(scene, village, front, studio)
  const animateLamps = holidayLights(village, front)
  for (const name of ['SouthBank', 'SleighGifts', 'WinterMarket']) {
    const part = village.getObjectByName(name)
    if (part) front.add(part)
  }
  for (const name of ['MusicBox', 'Snowbank', 'VelvetBow']) base.add(village.getObjectByName(name))
  const { sky, shell } = makeGlass(scene, studio)
  const ice = makeRink()
  model.add(ice)
  const lake = makeLake(model, ice)
  const snow = snowfall(scene)
  function createActor(name) {
    const obj = village.getObjectByName(name)
    model.add(obj)
    const parts = ['ArmL', 'ArmR', 'FootL', 'FootR', 'Body'].map((part) =>
      obj.getObjectByName(name + part),
    )
    const contact = shadow(model, obj.position.x, obj.position.z, 3.03, 2.33, 0.94)
    const start = obj.position.clone()
    return { obj, parts, contact, start, yaw: 0.06, stride: 0 }
  }
  const actor = createActor('Pip')
  let snowTime = 0
  const view = {
    focus: false,
    zoom: 1,
    magnification: 1,
    showcase: 0,
    flurry: 0,
    progress: 0,
    angle: 0,
    velocity: 0,
    dragging: false,
    tilt: 0,
  }
  const lift = model.getObjectByName('Gondola')
  const aim = new T.Vector3()
  let height, width, ratio, centerY
  function resize() {
    height = canvas.clientHeight
    width = canvas.clientWidth
    ratio = width / height

    camera.aspect = ratio
    centerY = 0.762 - 11.75 / previewSize()
    document.documentElement.style.setProperty('--table', 100 * (centerY + 10.98 / previewSize()) + '%')
    const density = Math.min(3, Math.max(devicePixelRatio, 2), Math.sqrt(4200000 / (width * height)))
    renderer.setPixelRatio(density)
    renderer.setSize(width, height, false)
    snow.scale.value = density * clamp(width / 640, 0.54, 1.3)
  }
  resize()
  window.addEventListener('resize', resize)
  function previewSize() {
    return 23.34 / ratio
  }
  function overGlobe(x, y) {
    if (view.focus || view.showcase > 0.01) return true
    const bounds = canvas.getBoundingClientRect()
    x -= bounds.left
    y -= bounds.top
    const d = height / previewSize()
    const u = (x - width * 0.5) / d
    const v = (y - height * centerY) / d
    return Math.hypot(u, v) < 10.85 || (v > 7 && v < 12.4 && Math.abs(u) < 10)
  }
  const ray = new T.Raycaster()
  const floor = new T.Plane(new T.Vector3(0, 1, 0), -0.04)
  function pointAt(x, y, targets) {
    const bounds = canvas.getBoundingClientRect()
    x -= bounds.left
    y -= bounds.top
    // Taps on raised parcels and stars should land at their footprints.
    for (const item of targets) {
      const projected = new T.Vector3(item.x, item.kind === 'drop' ? 0.07 : 0.55, item.z).project(camera)
      if (
        Math.hypot(x - ((projected.x + 1) * width) / 2, y - ((1 - projected.y) * height) / 2) <
        Math.max(17, Math.min(0.069 * width, 0.045 * height))
      )
        return item
    }
    ray.setFromCamera(new T.Vector2((2 * x) / width - 1, 1 - (2 * y) / height), camera)
    return ray.ray.intersectPlane(floor, new T.Vector3())
  }
  function update(t, dt, game) {
    const k = smoothstep(view.progress, 0, 1)
    animateLamps(t, k)
    // The town and foreground separate as the camera enters the miniature.
    const open = smoothstep(k, 0.28, 1)
    village.position.z = -(RINK.z + 0.95) * open
    front.position.z = (RINK.z - 3.83) * open
    base.position.y = -1.2 * open
    base.visible = open < 0.84
    ice.scale.set(lerp(6.29, RINK.x, open), lerp(4.48, RINK.z, open), 1)
    ice.position.z = 2.38 * (1 - open)
    ice.material.uniforms.play.value = open
    lake(t, open, game)
    view.zoom = damp(view.zoom, view.focus ? view.magnification : 1, 6, dt)
    const cardView = smoothstep(view.showcase, 0, 1) * (1 - k)
    view.flurry = damp(view.flurry, 0, 1.1, dt)
    snowTime += dt * (1 + 4.6 * view.flurry)
    if (!view.dragging) {
      view.velocity *= Math.exp(-dt * 4)
      view.angle += view.velocity * dt
      view.tilt = damp(view.tilt, 0, 2, dt)
    }
    model.rotation.y = (view.angle + Math.sin(t * 0.34) * 0.027) * (1 - k)
    const cable = Math.sin(t * 0.41) * 0.79
    lift.position.x = 4.22 * cable
    lift.position.y = 5.05 + 0.7 * cable * cable
    lift.rotation.z = 0.055 * Math.sin(t * 0.82)
    const distance = lerp(46, 25.5, k)
    const angle = lerp(0.204 + view.tilt, 1.03, k)
    const closeSize = 22.65 / ratio
    // Push in through the glass, then ease back to show the entire oval.
    const focus = smoothstep(k, 0, 0.65)
    const size = lerp(
      lerp(lerp(previewSize(), closeSize, cardView) / view.zoom, 7.9 / ratio, focus),
      11.76 / ratio,
      smoothstep(k, 0.65, 1),
    )
    camera.fov = (2 * Math.atan(size / (2 * distance)) * 180) / Math.PI
    aim.set(0, lerp(5.35, 0.24, focus), 2 * (focus - k))
    camera.position.set(0, Math.sin(angle) * distance, Math.cos(angle) * distance).add(aim)
    camera.lookAt(aim)
    camera.updateProjectionMatrix()

    camera.projectionMatrix.elements[9] = lerp(
      lerp(
        lerp(centerY * 2 - 1, 2 * (0.765 - 11.75 / closeSize) - 1, cardView),
        -0.013,
        smoothstep(view.zoom, 1, 1.38),
      ),
      -0.05,
      k,
    )
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    shell.material.uniforms.fade.value = 1 - smoothstep(k, 0.24, 0.72)
    sky.visible = shell.visible = k < 0.72
    sky.scale.setScalar(1 + smoothstep(k, 0.39, 0.67))
    snow.time.value = snowTime
    snow.outside.value = 1 - k
    const a = actor
    const { obj, parts, contact, start } = actor
    const p = game?.player
    const speed = p ? Math.hypot(p.vx, p.vz) : 0
    const moving = speed > 0.07
    const yaw = moving ? Math.atan2(p.vx, p.vz) : 0.06
    a.yaw += Math.atan2(Math.sin(yaw - a.yaw), Math.cos(yaw - a.yaw)) * (1 - Math.exp(-dt * 10))
    a.stride += speed * dt * 2.4
    const kick = Math.sin(a.stride) * Math.min(0.61, speed * 0.107)
    const lean = moving ? Math.sin(yaw - a.yaw) * speed * 0.044 : 0
    const breath = Math.sin(t * 3.1)
    if (p) obj.position.set(lerp(start.x, p.x, k), 0.055, lerp(start.z, p.z, k))
    else obj.position.copy(start)
    const fall = k > 0.94 && game?.fall
    obj.visible = !fall || fall.time < 0.62
    contact.visible = !fall
    obj.rotation.set(speed * 0.022, a.yaw, -lean, 'YXZ')
    obj.scale.setScalar(1.18 - 0.31 * k)
    if (fall) {
      const age = fall.time
      const launch = (1 - Math.exp(-age * 5)) * 0.135
      obj.position.set(
        fall.x + fall.vx * launch,
        0.055 + 0.83 * age - 12 * age * age,
        fall.z + fall.vz * launch,
      )
      obj.rotation.y = Math.atan2(fall.vx, fall.vz)
      obj.rotation.x = Math.min(1.67, 3.4 * age)
    }
    parts[0].rotation.x = kick
    parts[1].rotation.x = -kick
    parts[0].rotation.z = fall ? -1.53 : -(0.08 + breath * 0.06 + speed * 0.065)
    parts[1].rotation.z = -parts[0].rotation.z
    parts[2].rotation.x = -kick
    parts[3].rotation.x = kick
    parts[4].position.y = breath * 0.025 + Math.abs(kick) * 0.07
    contact.position.set(obj.position.x, 0.054, obj.position.z)
    contact.scale.copy(obj.scale)
    renderer.render(scene, camera)
  }
  // Render the scene again at print resolution, without menu controls or HUD.
  function photograph(ctx, w, h) {
    const oldSnow = snow.scale.value
    const still = camera.clone()
    still.aspect = w / h
    still.fov = (2 * Math.atan(23.38 / still.aspect / 92) * 180) / Math.PI
    still.position.set(0, Math.sin(0.204) * 46 + 5.35, Math.cos(0.204) * 46)
    still.lookAt(0, 5.35, 0)
    still.updateProjectionMatrix()
    still.projectionMatrix.elements[9] = -0.044
    still.projectionMatrixInverse.copy(still.projectionMatrix).invert()
    try {
      renderer.setPixelRatio(1)
      renderer.setSize(w, h, false)
      snow.scale.value = h / 1250
      renderer.render(scene, still)
      ctx.drawImage(canvas, 0, 0, w, h)
    } finally {
      resize()
      snow.scale.value = oldSnow
      renderer.render(scene, camera)
    }
  }
  return { update, scene, view, overGlobe, pointAt, photograph }
}
