import { radius } from '../game/rink.js'

// Cap thrust instead of distance. A small dead zone distinguishes taps from drags.
export function pull(dx, dz, reach, deadZone = 6) {
  const d = Math.hypot(dx, dz)
  if (d <= deadZone) return [0, 0]
  const scale = Math.min(1, (d - deadZone) / (reach - deadZone)) / d
  return [dx * scale, dz * scale]
}

export function controls(canvas, world, actions) {
  const { view } = world
  const doc = canvas.ownerDocument
  const win = doc.defaultView
  const bindings = [
    ['KeyA', 'ArrowLeft'],
    ['KeyD', 'ArrowRight'],
    ['KeyW', 'ArrowUp'],
    ['KeyS', 'ArrowDown'],
  ]
  const keys = new Set()
  const pointers = new Map()
  let pinch = 0
  const separation = () => {
    const [a, b] = pointers.values()
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  function zoom(factor) {
    const z = Math.min(2.45, Math.max(1, view.magnification * factor))
    view.magnification = z
    doc.querySelector('#larger').disabled = z >= 2.45
    doc.querySelector('#smaller').disabled = z <= 1
  }
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!view.focus) return
      e.preventDefault()
      zoom(Math.exp(-e.deltaY * 0.0015))
    },
    { passive: false },
  )
  const held = (i) => Number(bindings[i].some((code) => keys.has(code)))
  let drag = null,
    press = null,
    flick = 0,
    thumb = [0, 0]
  const stick = doc.querySelector('.stick')
  const guide = doc.querySelector('.pull')
  let stickId = null

  function resetStick() {
    thumb = [0, 0]
    flick = 0
    guide.hidden = true
    stick.firstElementChild.style.transform = ''
  }
  function clear() {
    keys.clear()
    pointers.clear()
    pinch = 0
    resetStick()
    drag = press = stickId = null
    view.dragging = false
  }
  win.addEventListener('blur', clear)
  win.addEventListener('keydown', (e) => {
    if (
      e.target instanceof win.HTMLInputElement ||
      doc.querySelector('dialog[open]') ||
      e.altKey ||
      e.metaKey ||
      e.ctrlKey
    )
      return
    if (e.code === 'Escape') actions.leave()
    if (e.code === 'Enter' && document.activeElement === document.body) actions.enter()
    if (bindings.some((codes) => codes.includes(e.code))) {
      e.preventDefault()
      if (actions.active() && !e.repeat) keys.add(e.code)
    }
  })
  win.addEventListener('keyup', (e) => keys.delete(e.code))
  canvas.oncontextmenu = (e) => e.preventDefault()
  function move(e) {
    const target = world.pointAt(e.clientX, e.clientY, actions.targets())
    if (target && radius(target) <= 1.15) actions.move({ x: target.x, z: target.z })
  }
  canvas.onpointerdown = (e) => {
    if (e.button !== 0) return
    if (actions.active()) {
      if (press || stickId !== null) return
      resetStick()
      press = { x: e.clientX, y: e.clientY, id: e.pointerId, started: null }
      canvas.setPointerCapture(e.pointerId)
      return
    }
    if (view.focus) {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (pointers.size === 2) {
        canvas.setPointerCapture(e.pointerId)
        drag = null
        view.dragging = false
        pinch = separation()
        return
      }
    }
    if (!actions.preview() || !world.overGlobe(e.clientX, e.clientY) || drag) return
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId, travel: 0 }
    view.dragging = true
    view.velocity = 0
    canvas.setPointerCapture(e.pointerId)
    canvas.style.cursor = 'grabbing'
  }
  canvas.onpointermove = (e) => {
    if (view.focus && pointers.has(e.pointerId)) {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (pointers.size === 2) {
        const next = separation()
        if (pinch > 0) zoom(next / pinch)
        pinch = next
        return
      }
    }
    if (press?.id === e.pointerId && actions.active()) {
      const dx = e.clientX - press.x,
        dy = e.clientY - press.y
      const reach = Math.min(114, canvas.clientWidth * 0.21)
      if (!press.started && Math.hypot(dx, dy) <= 6) return
      if (!press.started) {
        press.started = performance.now()
        actions.move(null)
        const bounds = canvas.getBoundingClientRect()
        guide.style.left = press.x - bounds.left + 'px'
        guide.style.top = press.y - bounds.top + 'px'
        guide.hidden = false
      }
      thumb = pull(dx, dy, reach)
      const power = Math.hypot(...thumb)
      guide.style.width = power * reach + 'px'
      guide.style.transform = 'rotate(' + Math.atan2(dy, dx) + 'rad)'
      guide.style.setProperty('--strength', power)

      return
    }
    if (!drag) {
      const over = actions.preview() && world.overGlobe(e.clientX, e.clientY)
      canvas.style.cursor = over ? 'grab' : actions.active() ? 'crosshair' : 'default'
      return
    }
    if (e.pointerId !== drag.id) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    drag.x = e.clientX
    drag.y = e.clientY
    drag.travel += Math.abs(dx) + Math.abs(dy)
    const distance = (dx / canvas.clientWidth) * 4.3
    view.angle = (view.angle + distance) % (2 * Math.PI)
    view.velocity = Math.max(-2.6, Math.min(2.6, distance * 15))
    view.tilt = Math.max(-0.07, Math.min(0.21, view.tilt - dy * 0.0017))
    view.flurry = Math.min(1, view.flurry + Math.abs(distance) * 0.9)
  }
  canvas.onpointerup = (e) => {
    pointers.delete(e.pointerId)
    if (e.pointerId === press?.id) {
      if (actions.active() && press.started === null) move(e)
      // Even a swipe that begins and ends between rendered frames gets a short push.
      const extra = press.started ? 0.12 - (performance.now() - press.started) / 1000 : 0
      if (extra > 0) {
        flick = extra
        guide.hidden = true
      } else resetStick()
      press = null
      return
    }
    if (e.pointerId !== drag?.id) return
    const tap = drag.travel < 6
    drag = null
    view.dragging = false
    canvas.style.cursor = tap ? 'default' : 'grab'
    if (tap) actions.enter()
  }
  canvas.onpointercancel = clear
  function steer(e) {
    if (e.pointerId !== stickId) return
    const box = stick.getBoundingClientRect()
    const reach = box.width * 0.3
    thumb = pull(e.clientX - box.left - box.width / 2, e.clientY - box.top - box.height / 2, reach, 1)
    stick.firstElementChild.style.transform =
      'translate(' + thumb[0] * reach + 'px,' + thumb[1] * reach + 'px)'
  }
  stick.onpointerdown = (e) => {
    if (!actions.active() || press || stickId !== null) return
    resetStick()
    actions.move(null)
    stickId = e.pointerId
    stick.setPointerCapture(stickId)
    steer(e)
  }
  stick.onpointermove = steer
  stick.onlostpointercapture = (e) => {
    if (stickId === e.pointerId) {
      stickId = null
      resetStick()
    }
  }
  function values(dt) {
    const input = [thumb[0] + held(1) - held(0), thumb[1] + held(3) - held(2)]
    if (flick > 0 && (flick -= dt) <= 0) resetStick()
    return input
  }
  return { clear, zoom, values }
}
