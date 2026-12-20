import assert from 'node:assert/strict'
import test from 'node:test'
import { RINK, GAPS, opening, radius, approachingGap } from '../../src/game/rink.js'
import { bank, skate, MAX_SPEED } from '../../src/game/physics.js'

const rim = (angle) => ({ x: RINK.x * Math.sin(angle), z: RINK.z * Math.cos(angle) })

test('both ends of each marked opening line up with the elliptical collision boundary', () => {
  assert.equal(GAPS.length, 3)
  for (const { angle, half } of GAPS) {
    for (const side of [-1, 1]) {
      const inside = rim(angle + side * (half - 0.001))
      const outside = rim(angle + side * (half + 0.001))
      assert.ok(Math.abs(radius(inside) - 1) < 1e-10)
      assert.equal(opening(inside), true)
      assert.equal(opening(outside), false)
    }
  }
})

test('warning requires an outward trajectory towards a gap, without an assisted destination', () => {
  const p = { x: 4.6, z: 0, vx: 3, vz: 0 }
  assert.ok(approachingGap(p))
  assert.ok(!approachingGap({ ...p, vx: -3 }))
  assert.ok(!approachingGap({ ...p, target: { x: 4.8, z: 0 } }))
  assert.ok(!approachingGap({ x: 0, z: -7, vx: 0, vz: -4 }))
})

test('a protected bank reflects outward speed but preserves tangential and inward motion', () => {
  const p = { x: 0, z: -8, vx: 3, vz: -4, target: { x: 0, z: -10 } }
  bank(p, radius(p))
  assert.equal(p.z, -RINK.z)
  assert.equal(p.target, null)
  assert.equal(p.vx, 3)
  assert.ok(Math.abs(p.vz - 0.92) < 1e-10)
  p.z = -8
  const previous = p.vz
  bank(p, radius(p))
  assert.equal(p.vz, previous)
})

test('combined keyboard and stick input cannot break the speed limit', () => {
  const p = { x: 0, z: 0, vx: 0, vz: 0, target: null }
  for (let i = 0; i < 720; i++) {
    skate(p, [2, 2], 1 / 90)
    assert.ok(Math.hypot(p.vx, p.vz) <= MAX_SPEED + 1e-9)
  }
  assert.ok(Math.hypot(p.vx, p.vz) > MAX_SPEED * 0.98)
  assert.equal(p.x, p.z)
})
