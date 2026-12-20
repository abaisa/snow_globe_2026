import test from 'node:test'
import assert from 'node:assert/strict'
import { controls, pull } from '../../src/ui/controls.js'

test('drag dead zone, reach and diagonal response are radial', () => {
  assert.deepEqual(pull(3, 4, 86), [0, 0])
  assert.deepEqual(pull(46, 0, 86), [0.5, 0])
  const [x, z] = pull(-120, 160, 86)
  assert.ok(Math.abs(x + 0.6) < 1e-6 && Math.abs(z - 0.8) < 1e-6)
  assert.deepEqual(pull(1000, 0, 86), [1, 0])
})

// Exercise the actual event handlers with a small per-test DOM surface.
function setup() {
  const listeners = {}
  const win = {
    HTMLInputElement: class {},
    addEventListener: (type, callback) => {
      listeners[type] = callback
    },
  }
  const nodes = {
    '.stick': {
      firstElementChild: { style: {} },
      setPointerCapture() {},
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }),
    },
    '.pull': { style: { setProperty() {} }, hidden: true },
    '#larger': {},
    '#smaller': {},
  }
  const canvas = {
    ownerDocument: { defaultView: win, querySelector: (s) => nodes[s] },
    clientWidth: 400,
    style: {},
    setPointerCapture() {},
    getBoundingClientRect: () => ({ left: 0, top: 0 }),
    addEventListener: (name, fn) => {
      listeners[name] = fn
    },
  }
  const moves = []
  const view = { focus: false, magnification: 1 }
  const world = { view, pointAt: (x, z) => ({ x, z }), overGlobe: () => true }
  const input = controls(canvas, world, {
    active: () => !view.focus,
    preview: () => view.focus,
    targets: () => [],
    move: (p) => moves.push(p),
  })
  const pointer = (x, y, id = 1) => ({ clientX: x, clientY: y, pointerId: id, button: 0 })
  const key = (code, opts = {}) => listeners.keydown({ code, preventDefault() {}, ...opts })
  return { input, canvas, view, nodes, win, listeners, moves, pointer, key }
}

test('tap, drag and cancellation never issue two commands for one gesture', () => {
  const { input, canvas, moves, pointer, nodes } = setup()
  canvas.onpointerdown(pointer(1, 2))
  canvas.onpointerup(pointer(1, 2))
  assert.deepEqual(moves, [{ x: 1, z: 2 }])
  canvas.onpointerdown(pointer(20, 40))
  canvas.onpointermove(pointer(24, 41))
  assert.deepEqual(input.values(0.01), [0, 0])
  canvas.onpointermove(pointer(120, 40))
  assert.deepEqual(input.values(0.01), [1, 0])
  assert.equal(nodes['.pull'].hidden, false)
  canvas.onpointercancel()
  canvas.onpointerup(pointer(120, 40))
  assert.deepEqual(input.values(0.01), [0, 0])
  assert.equal(nodes['.pull'].hidden, true)
  assert.deepEqual(moves, [{ x: 1, z: 2 }, null])
})

test('a held key cannot immediately launch the player after a reset or blur', () => {
  const { input, key, listeners, win, nodes } = setup()
  key('KeyA')
  key('ArrowUp')
  assert.deepEqual(input.values(0.01), [-1, -1])
  input.clear()
  key('KeyA', { repeat: true })
  key('KeyD', { target: new win.HTMLInputElement() })
  key('ArrowLeft', { metaKey: true })
  nodes['dialog[open]'] = {}
  key('ArrowUp')
  assert.deepEqual(input.values(0.01), [0, 0])
  delete nodes['dialog[open]']
  key('ArrowRight')
  assert.deepEqual(input.values(0.01), [1, 0])
  listeners.blur()
  assert.deepEqual(input.values(0.01), [0, 0])
})

test('stick ownership and capture loss prevent a stuck throttle', () => {
  const { input, nodes, pointer } = setup()
  const stick = nodes['.stick']
  stick.onpointerdown(pointer(50, 20))
  stick.onpointermove(pointer(80, 50, 2))
  assert.deepEqual(input.values(0.01), [0, -1])
  stick.onlostpointercapture(pointer(50, 20, 2))
  assert.deepEqual(input.values(0.01), [0, -1])
  stick.onlostpointercapture(pointer(50, 20))
  assert.deepEqual(input.values(0.01), [0, 0])
})

test('pinching in inspection mode respects zoom stops and never moves the skater', () => {
  const { input, canvas, pointer, view, nodes, moves } = setup()
  view.focus = true
  canvas.onpointerdown(pointer(10, 20))
  canvas.onpointerdown(pointer(40, 20, 2))
  canvas.onpointermove(pointer(300, 20, 2))
  assert.equal(view.magnification, 2.45)
  assert.equal(nodes['#larger'].disabled, true)
  input.zoom(0.01)
  assert.equal(view.magnification, 1)
  assert.equal(nodes['#smaller'].disabled, true)
  assert.deepEqual(moves, [])
})
