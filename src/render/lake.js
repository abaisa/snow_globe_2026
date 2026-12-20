import * as T from 'three'
import { RINK, GAPS, opening, approachingGap } from '../game/rink.js'
import { halo, texture } from './effects.js'

const tau = Math.PI * 2
const edge = (a) => ({ x: RINK.x * Math.sin(a), z: RINK.z * Math.cos(a) })
const waterY = -0.56

function water(root) {
  const lake = new T.Mesh(
    new T.PlaneGeometry(34, 42),
    new T.ShaderMaterial({
      uniforms: { t: { value: 0 }, radii: { value: new T.Vector2(RINK.x, RINK.z) } },
      vertexShader: `
      varying vec2 p;
      void main() {
        p=vec2(position.x,-position.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      uniform float t;
      uniform vec2 radii;
      varying vec2 p;
      void main(){
        float r=length(p/radii);
        float d=max(0.,r-1.);
        float a=sin(p.x*6.7+sin(t+p.y*3.1)+t*.87)+.7*cos(p.y*14.-p.x*2.+t);
        float f=cos(p.y*26.+a*1.56-t*2.)+.56*cos(p.x*9.+a+p.y*17.+t*1.8);
        vec3 sea=mix(vec3(.003,.023,.079), vec3(.007,.15,.265),.47+.21*a);
        sea+=vec3(.01,.16,.24)*exp(-14.*d);
        sea+=vec3(.25,.62,.88)*(.34*smoothstep(1.27,1.56,f)+.63*exp(-abs(d+.006*a-.026)*195.));
        sea+=vec3(.85,.47,.1)*smoothstep(1.13,1.56,f)*exp(-abs(abs(p.x)-4.78)*2.);
        gl_FragColor=vec4(sea,1.);
        #include <colorspace_fragment>
      }`,
    }),
  )
  lake.rotation.x = -Math.PI / 2
  lake.position.y = waterY
  root.add(lake)
  const shelf = new T.Mesh(new T.RingGeometry(1, 3.9, 128), new T.MeshPhongMaterial({ color: 0xd9edff }))
  shelf.rotation.x = -Math.PI / 2
  shelf.scale.set(RINK.x + 1.58, RINK.z + 1.58, 1)
  shelf.position.y = -0.03
  shelf.receiveShadow = true
  root.add(shelf)
  const side = new T.Mesh(
    new T.CylinderGeometry(1, 1.01, 0.64, 128, 1, true),
    new T.MeshPhongMaterial({ color: 0x7ee7f8, specular: 0xffffff, emissive: 0x0e5379 }),
  )
  side.scale.set(RINK.x, 1, RINK.z)
  side.position.y = -0.29
  root.add(side)
  return lake.material.uniforms.t
}

// Use instance matrices for the snow, packed banks, marker posts and light bulbs.
function shoreline(root) {
  const ball = new T.SphereGeometry(1, 14, 8)
  const post = new T.CylinderGeometry(1, 1, 1, 12)
  const chip = new T.CylinderGeometry(0.9, 1, 1, 6)
  const piles = [],
    posts = [],
    lamps = [],
    floes = []
  const dummy = new T.Object3D()
  function add(batch, x, y, z, w, h, d, tint, angle = 0) {
    dummy.position.set(x, y, z)
    dummy.scale.set(w, h, d)
    dummy.rotation.y = angle
    dummy.updateMatrix()
    batch.push([dummy.matrix.clone(), new T.Color(tint)])
  }
  function batch(items, shape, lit = false) {
    const mesh = new T.InstancedMesh(
      shape,
      lit ? new T.MeshBasicMaterial() : new T.MeshPhongMaterial({ specular: 0x203550 }),
      items.length,
    )
    items.forEach(([matrix, color], i) => {
      mesh.setMatrixAt(i, matrix)
      mesh.setColorAt(i, color)
    })
    mesh.receiveShadow = !lit
    root.add(mesh)
  }
  for (let j = 0; j < 106; j++) {
    const a = (j * tau) / 106
    const { x, z } = edge(a)
    const f = Math.sin(j * 29.6) * 0.5 + 0.5
    // A snowy shore beyond the dark channel, separated by little ice floes.
    add(
      piles,
      x + 1.7 * Math.sin(a),
      -0.21,
      z + 1.7 * Math.cos(a),
      0.52 + f * 0.3,
      0.31 + 0.12 * f,
      0.45 + 0.1 * f,
      0xe5f4ff,
      a,
    )
    if (j % 3 === 0) {
      const depth = 0.66 + 0.44 * f
      add(
        floes,
        x + depth * Math.sin(a),
        waterY,
        z + depth * Math.cos(a),
        0.125 + 0.18 * f,
        0.105 + 0.08 * f,
        0.11 + 0.09 * f,
        0xabeaff,
        j,
      )
    }
    if (opening({ x, z })) continue
    add(piles, x * 1.045, -0.22, z * 1.04, 0.55, 0.36 + 0.14 * f, 0.36 + 0.08 * f, 0xf3fbff, a)
  }
  const beacons = []
  for (let i = 0; i < GAPS.length; i++) {
    const gap = GAPS[i]
    const next = GAPS[(i + 1) % GAPS.length]
    const begin = gap.angle + gap.half,
      end = next.angle - next.half + (i === GAPS.length - 1 ? tau : 0)
    const n = Math.ceil((end - begin) * 3.5)
    for (let j = 0; j <= n; j++) {
      const a = T.MathUtils.lerp(begin, end, j / n)
      const marker = j === 0 || j === n
      const pt = edge(a)
      const x = pt.x * 1.037,
        z = pt.z * 1.03
      const h = marker ? 0.79 : 0.49
      add(posts, x, 0.3, z, 0.093, h + 0.35, 0.093, 0x7b2126)
      add(posts, x, h - 0.09, z, 0.127, 0.078, 0.127, 0xffbc4f)
      add(posts, x, h + 0.02, z, 0.096, 0.19, 0.096, 0x26503b)
      add(lamps, x, h + 0.16, z, 0.153, 0.155, 0.153, marker ? 0xff432b : 0xffda8b)
      add(posts, x, h + 0.28, z, 0.116, 0.05, 0.116, 0xb56828)
      add(piles, x, h + 0.31, z, 0.113, 0.061, 0.112, 0xffffff)
      const glow = halo(root, x, h + 0.17, z, marker ? 1.56 : 1.06, marker ? 0xff3419 : 0xffae47, 0.8)
      if (marker) beacons.push(glow)
      if (j === n) continue
      for (let k = 1; k <= 9; k++) {
        const u = k / 10,
          b = a + (u * (end - begin)) / n
        const pt = edge(b),
          y = 0.37 - 0.14 * Math.sin(Math.PI * u)
        add(piles, pt.x * 1.037, y, pt.z * 1.03, 0.151, 0.107, 0.114, k % 2 ? 0x145939 : 0x0f482e, b)
        if (k % 3 === 2)
          add(
            lamps,
            pt.x * 1.029,
            y + 0.08,
            pt.z * 1.019,
            0.061,
            0.061,
            0.061,
            k === 5 ? 0xff3829 : 0xffcf6c,
          )
      }
    }
  }
  batch(piles, ball)
  batch(posts, post)
  batch(lamps, ball, true)
  batch(floes, chip)
  return beacons
}
function marks(root) {
  const stripes = new T.MeshBasicMaterial({ color: 0xff463c, transparent: true, depthWrite: false })
  for (const { angle, half } of GAPS) {
    // Lay each red dash flat on the exact open arc of the ice.
    const verts = []
    for (let j = 0; j < 11; j++) {
      const a = angle - half + ((j + 0.12) * 2 * half) / 11,
        b = a + (1.34 * half) / 11
      for (const [rad, da] of [
        [0.989, a],
        [0.989, b],
        [0.961, a + 0.013],
        [0.961, a + 0.013],
        [0.989, b],
        [0.961, b + 0.013],
      ]) {
        const p = edge(da)
        verts.push(rad * p.x, 0.054, rad * p.z)
      }
    }
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
    root.add(new T.Mesh(geometry, stripes))
  }
  const etching = texture((c) => {
    c.strokeStyle = '#ebfdff'
    c.lineWidth = 0.012
    for (const d of [0.45, 0.48, 0.83, 0.87]) {
      c.beginPath()
      c.arc(0, 0, d, 0, tau)
      c.stroke()
    }
    for (let i = 0; i < 12; i++) {
      c.beginPath()
      c.moveTo(0, 0)
      c.lineTo(0, 0.77)
      c.moveTo(-0.117, 0.69)
      c.lineTo(0, 0.56)
      c.lineTo(0.117, 0.69)
      c.moveTo(0, 0.25)
      c.lineTo(0.135, 0.33)
      c.lineTo(0, 0.41)
      c.lineTo(-0.135, 0.33)
      c.closePath()
      c.stroke()
      c.rotate(tau / 12)
    }
  }, 512)
  const centre = new T.Mesh(
    new T.PlaneGeometry(4.25, 4.25),
    new T.MeshBasicMaterial({ map: etching, depthWrite: false, transparent: true, opacity: 0.28 }),
  )
  centre.rotation.x = -Math.PI / 2
  centre.position.y = 0.043
  root.add(centre)
  return { stripes, centre }
}

export function makeLake(parent, ice) {
  const root = new T.Group()
  parent.add(root)
  const time = water(root)
  const beacons = shoreline(root)
  const { stripes, centre } = marks(root)
  const ripple = new T.Mesh(
    new T.RingGeometry(0.86, 1, 48),
    new T.MeshBasicMaterial({ color: 0xb4faff, transparent: true, depthWrite: false }),
  )
  ripple.rotation.x = -Math.PI / 2
  root.add(ripple)
  const drops = new T.InstancedMesh(
    new T.SphereGeometry(1, 7, 6),
    new T.MeshBasicMaterial({ color: 0xcaefff }),
    26,
  )
  drops.frustumCulled = false
  const droplet = new T.Object3D()
  root.add(drops)
  return (t, open, game) => {
    root.visible = open > 0.47
    if (!root.visible) return
    root.scale.set(ice.scale.x / RINK.x, 1, ice.scale.y / RINK.z)
    root.position.z = ice.position.z
    time.value = t
    const fall = game?.fall
    const near = game && (game.fall || approachingGap(game.player))
    const pulse = 0.5 + 0.5 * Math.sin(t * (near ? 11 : 4))
    stripes.opacity = near ? 0.77 + 0.23 * pulse : 0.57 + 0.17 * pulse
    beacons.forEach((s) => (s.material.opacity = (near ? 1.16 : 0.64) + 0.36 * pulse))
    centre.material.opacity = fall ? 0.55 + 0.32 * pulse : 0.27
    drops.visible = !!fall && fall.time > 0.19 && fall.time < 1
    if (drops.visible) {
      const seconds = fall.time - 0.19
      for (let i = 0; i < drops.count; i++) {
        const a = i * 2.4
        const h = seconds * (4.2 + 2.1 * Math.sin(i * 17.9) - 8 * seconds)
        const reach = seconds * (1.18 + 0.87 * Math.sin(i * 9.34))
        droplet.position.set(
          fall.x * 1.09 + reach * Math.cos(a),
          waterY + h,
          fall.z * 1.067 + reach * Math.sin(a),
        )
        droplet.scale.set(0.051, 0.104, 0.051).multiplyScalar(Math.max(0, 1.32 - seconds))
        droplet.rotation.z = Math.cos(a) * 0.65
        droplet.updateMatrix()
        drops.setMatrixAt(i, droplet.matrix)
      }
      drops.instanceMatrix.needsUpdate = true
    }
    ripple.visible = !!fall && fall.time > 0.18
    if (ripple.visible) {
      ripple.scale.setScalar(0.1 + (fall.time - 0.18) * 1.15)
      ripple.position.set(fall.x * 1.083, waterY + 0.025, fall.z * 1.065)
      ripple.material.opacity = Math.max(0, 1.15 - fall.time)
    }
  }
}
