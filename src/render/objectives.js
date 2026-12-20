import * as T from 'three'
import { halo, shadow, texture } from './effects.js'

const tau = Math.PI * 2
const colors = [0xff4a3e, 0x02e2ed]
function flat(geom, color, y, opacity = 1) {
  const surface = new T.Mesh(
    geom,
    new T.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthWrite: false,
    }),
  )
  surface.rotation.x = -Math.PI / 2
  surface.position.y = y
  surface.renderOrder = 1
  return surface
}
function rune() {
  const color = 0x00b3a9
  const root = new T.Group()
  const base = flat(new T.CircleGeometry(0.84, 64), color, 0.066, 0.36)
  const border = flat(new T.RingGeometry(0.786, 0.887, 64), color, 0.071)
  const inner = flat(new T.RingGeometry(0.677, 0.699, 64), 0xfff9db, 0.081)
  const emblem = texture((c) => {
    c.strokeStyle = 'white'
    c.lineWidth = 0.08
    c.lineCap = 'round'
    for (let j = 0; j < 6; j++) {
      c.beginPath()
      c.moveTo(0, 0)
      c.lineTo(0, 0.87)
      c.moveTo(-0.21, 0.67)
      c.lineTo(0, 0.49)
      c.lineTo(0.21, 0.67)
      c.stroke()
      c.rotate(tau / 6)
    }
  })
  const snow = flat(new T.PlaneGeometry(1.1, 1.1), 0xffffff, 0.088)
  snow.material.map = emblem
  root.add(base, border, inner, snow)
  const glow = halo(root, 0, 0.21, 0, 2.9, color, 0.7)
  return {
    root,
    update(t, carrying) {
      base.material.opacity = carrying ? 0.86 : 0.28
      glow.material.opacity = carrying ? 0.76 + 0.18 * Math.sin(t * 4) : 0.18
      border.material.color.set(carrying ? 0xffde73 : 0xd5ffff)
      snow.rotation.z = t * 0.42
    },
  }
}

function giftBox() {
  const root = new T.Group()
  const box = new T.Group()
  root.add(box)
  const red = new T.MeshPhongMaterial({ color: 0xd60c28, specular: 0xff9974 })
  const gold = new T.MeshPhongMaterial({ color: 0xffd467, specular: 0xffedb3 })
  function cube(w, h, d, y, m) {
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), m)
    mesh.position.y = y
    box.add(mesh)
  }
  cube(0.69, 0.58, 0.69, 0, red)
  cube(0.746, 0.161, 0.746, 0.25, red)
  cube(0.13, 0.65, 0.767, 0.02, gold)
  cube(0.767, 0.65, 0.13, 0.02, gold)
  for (const side of [-1, 1]) {
    const loop = new T.Mesh(new T.TorusGeometry(0.11, 0.038, 8, 18), gold)
    loop.position.set(0.118 * side, 0.436, 0)
    loop.scale.set(1.32, 0.72, 1)
    loop.rotation.z = 0.5 * side
    box.add(loop)
  }
  const glow = halo(root, 0, 0.31, 0, 2.21, 0xffb526)
  const ring = flat(new T.RingGeometry(0.556, 0.595, 36), 0xffdf69, 0.077)
  root.add(ring)
  return {
    root,
    update(t, carrying) {
      glow.visible = ring.visible = !carrying
      box.rotation.y = carrying ? 0.3 : Math.sin(t * 2) * 0.46
      box.position.y = carrying ? 1.17 : 0.58 + Math.sin(t * 3.8) * 0.081
      box.scale.setScalar(carrying ? 0.68 : 1)
    },
  }
}
function pickup() {
  const root = new T.Group()
  const shape = new T.Shape()
  for (let j = 0; j < 10; j++) {
    const a = (j * tau) / 10
    const r = j % 2 ? 0.181 : 0.352
    shape[j ? 'lineTo' : 'moveTo'](r * Math.sin(a), r * Math.cos(a))
  }
  shape.closePath()
  const geom = new T.ExtrudeGeometry(shape, {
    depth: 0.086,
    bevelSize: 0.034,
    bevelThickness: 0.04,
    bevelSegments: 2,
  })
  const star = new T.Mesh(
    geom,
    new T.MeshPhongMaterial({
      color: 0xffc02d,
      specular: 0xffff88,
      emissive: 0xff8602,
      emissiveIntensity: 0.54,
      shininess: 32,
    }),
  )
  root.add(star)
  const light = halo(root, 0, 0.55, 0.1, 2, 0xffb328)
  shadow(root, 0, 0, 1.6, 0.95)
  root.add(flat(new T.RingGeometry(0.41, 0.441, 48), 0xffed99, 0.07))
  return {
    root,
    update(t) {
      light.position.y = star.position.y = 0.62 + Math.sin(t * 3.8) * 0.095
      star.rotation.set(-0.53, t * 1.6, 0.14)
    },
  }
}
export function objectives(scene) {
  const trails = skateTrails(scene)
  const pad = rune(),
    gift = giftBox()
  const stars = [pickup(), pickup(), pickup()]
  const objects = [pad, gift, ...stars]
  for (const { root } of objects) {
    root.visible = false
    scene.add(root)
  }
  const sparkGeometry = new T.OctahedronGeometry(0.069)
  const sparkleMaterials = [0xffdf65, 0xffffff, ...colors].map(
    (color) => new T.MeshBasicMaterial({ color }),
  )
  const particles = []
  function burst(point, amount = 14) {
    for (let j = 0; j < amount; j++) {
      const mesh = new T.Mesh(sparkGeometry, sparkleMaterials[j % 4])
      mesh.position.set(point.x, 0.44, point.z)
      const speed = 1.5 + Math.random() * 2
      const v = new T.Vector3(Math.cos(j * 2.4) * speed, 2 + Math.random() * 4, Math.sin(j * 2.4) * speed)
      scene.add(mesh)
      particles.push({ mesh, v, age: 0 })
    }
  }
  return {
    burst,
    update(t, dt, game, active) {
      for (const { root } of objects) root.visible = false
      trails(t, active && !game.fall ? game.player : null)
      if (active) {
        game.targets.forEach((point, i) => {
          const obj = point.kind === 'drop' ? pad : point.kind === 'gift' ? gift : stars[i]
          obj.root.visible = true
          obj.root.position.set(point.x, 0, point.z)
          obj.update(t + i * 0.52, game.carrying)
        })
        if (game.carrying && !game.fall) {
          gift.root.visible = true
          gift.root.position.set(game.player.x + 0.55, 0, game.player.z + 0.11)
          gift.update(t, true)
        }
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i]
        p.age += dt
        p.v.y -= 10 * dt
        p.mesh.position.addScaledVector(p.v, dt)
        p.mesh.rotation.y += dt * 5
        p.mesh.scale.setScalar(1.46 * (1 - p.age))
        if (!active || p.age >= 1 || p.mesh.position.y < 0.08) {
          scene.remove(p.mesh)
          particles.splice(i, 1)
        }
      }
    },
  }
}

// Each skate cuts a short, fading ribbon in the ice. Both blades share a draw call.
function skateTrails(scene) {
  const count = 26
  const positions = new T.BufferAttribute(new Float32Array(count * 4 * 3), 3)
  const shades = new T.BufferAttribute(new Float32Array(count * 4 * 4), 4)
  const indices = []
  const history = []
  const geometry = new T.BufferGeometry()
  for (let j = 0; j < count; j++) {
    for (let s = 0; s < 2; s++) {
      const k = j * 4 + s * 2
      if (j > 0) indices.push(k - 4, k - 3, k, k, k - 3, k + 1)
    }
  }
  geometry.setAttribute('position', positions)
  geometry.setAttribute('color', shades)
  geometry.setIndex(indices)
  const lines = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      vertexColors: true,
      side: T.DoubleSide,
    }),
  )
  lines.frustumCulled = false
  scene.add(lines)
  return (t, p) => {
    if (!p) history.length = 0
    const v = p ? Math.hypot(p.vx, p.vz) : 0
    const last = history[0]
    if (v > 0.25 && (!last || Math.hypot(last.x - p.x, last.z - p.z) > 0.058)) {
      history.unshift({ x: p.x, z: p.z, dx: p.vz / v, dz: -p.vx / v, t })
      if (history.length > count) history.pop()
    }
    while (history.length && history.at(-1).t < t - 0.52) history.pop()
    lines.visible = history.length > 1
    if (!lines.visible) return
    history.forEach(({ x, z, dx, dz, t: birth }, j) => {
      const fade = 1 - (t - birth) / 0.52
      for (let i = 0; i < 4; i++) {
        const d = (i < 2 ? -0.127 : 0.127) + (i % 2 ? -0.014 : 0.014) * fade
        positions.setXYZ(4 * j + i, x + dx * d, 0.046, z + dz * d)
        shades.setXYZW(4 * j + i, 0.85, 1, 1, 0.82 * fade)
      }
    })
    geometry.setDrawRange(0, (history.length - 1) * 12)
    positions.needsUpdate = shades.needsUpdate = true
  }
}
