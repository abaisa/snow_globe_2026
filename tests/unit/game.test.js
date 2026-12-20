import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, GOAL, LIMIT, DELIVERIES, RESPAWN_TIME } from '../../src/game/game.js'
import { radius, RINK, approachingGap } from '../../src/game/rink.js'
import { MAX_SPEED } from '../../src/game/physics.js'

function random(seed = 75) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}
function tick(game, n, input = [0, 0]) {
  for (let i = 0; i < n; i++) game.step(1 / 60, input)
}
function slide(game, target) {
  game.player.target = target
  tick(game, 150)
}
test('a visit to the snowflake before collecting the parcel cannot score', () => {
  const g = new Game()
  assert.equal(g.mode, 'gifts')
  slide(g, g.targets[1])
  assert.equal(g.score, 0)
  assert.equal(g.carrying, false)
  assert.equal(g.targets[0].kind, 'gift')
})
test('one skater can collect and deliver all five parcels, then start again', () => {
  const g = new Game()
  for (let i = 0; i < DELIVERIES; i++) {
    slide(g, g.targets[0])
    assert.equal(g.score, i)
    assert.equal(g.carrying, true)
    assert.equal(g.targets[0].kind, 'drop')
    slide(g, g.targets[0])
    assert.equal(g.carrying, false)
    assert.equal(g.score, i + 1)
  }
  assert.ok(g.won)
  assert.equal(g.events.filter((e) => e.type === 'deliver').length, 5)
  assert.equal(g.events.filter((e) => e.type === 'win').length, 1)
  assert.equal(g.targets.length, 0)
  assert.equal(new Game().score, 0)
})
test('keyboard or joystick input overrides pointer destinations and respects the bank', () => {
  const g = new Game()
  g.player.target = g.targets[0]
  tick(g, 190, [0, -1])
  assert.equal(g.player.target, null)
  const p = g.player
  assert.ok(p.z < -7 && radius(p) <= 1.000001)
  assert.equal(
    g.events.some((e) => e.type === 'fall'),
    false,
  )
})
test('the portrait rink keeps every destination visible and reachable', () => {
  for (const mode of ['gifts', 'stars']) {
    const g = new Game(mode, random(65))
    for (let i = 0; i < 24 && !g.done; i++) {
      for (const point of g.targets) {
        assert.ok(radius(point) < 0.89)
        assert.ok(radius(point) > 0.19)
      }
      slide(g, g.targets[0])
    }
    assert.ok(g.won)
    assert.equal(
      g.events.some((e) => e.type === 'fall'),
      false,
    )
  }
})
test('one player can collect twelve stars within the time limit', () => {
  const g = new Game('stars', random())
  for (let j = 0; j < GOAL && !g.done; j++) {
    const score = g.score
    g.player.target = g.targets[0]
    for (let i = 0; i < 200 && g.score === score; i++) tick(g, 1)
  }
  assert.ok(g.won)
  assert.equal(g.score, GOAL)
  assert.ok(g.time < LIMIT)
})
test('timeout freezes the clock and a fresh round has no score', () => {
  const g = new Game('stars', random())
  tick(g, LIMIT * 60 + 100)
  assert.ok(g.done && !g.won)
  assert.equal(Math.round(g.time), LIMIT)
  assert.equal(new Game('stars', random()).score, 0)
})

test('short drags give fine control and hard drags accelerate progressively more', () => {
  const speeds = [0.25, 0.5, 1].map((u) => {
    const g = new Game()
    tick(g, 24, [u, 0])
    return g.player.vx
  })
  assert.ok(speeds[0] > 0.4 && speeds[0] < 0.75)
  assert.ok(speeds[1] > 2 * speeds[0] && speeds[2] > 2 * speeds[1])
  const g = new Game()
  tick(g, 20, [1, 1])
  const v = Math.hypot(g.player.vx, g.player.vz)
  const straight = new Game()
  tick(straight, 20, [1, 0])
  assert.ok(Math.abs(straight.player.vx - v) < 1e-6)
  tick(straight, 10, [0, -1])
  assert.ok(straight.player.vx > 0 && straight.player.vz < 0)
})

test('full-speed coasting and braking distances stay consistent at multiple simulation rates', () => {
  for (const hz of [60, 90, 120, 144]) {
    for (const reverse of [false, true]) {
      const g = new Game()
      g.player.vx = MAX_SPEED
      for (let i = 0; i < 2 * hz && g.player.vx > 0; i++) g.step(1 / hz, [reverse ? -1 : 0, 0])
      assert.ok(g.player.vx <= 0)
      const d = g.player.x
      assert.ok(reverse ? d > 0.65 && d < 0.71 : d > 3.2 && d < 3.31)
    }
  }
})

test('all three openings warn before a fall, reset momentum and accept input again', () => {
  for (const dir of [
    [1, 0],
    [-1, 0],
    [0, 1],
  ]) {
    const g = new Game()
    let warning
    for (let i = 0; i < 160 && !g.fall; i++) {
      g.step(1 / 60, dir)
      if (approachingGap(g.player)) warning ??= g.time
    }
    assert.ok(g.fall && g.time - warning > 0.28)
    tick(g, RESPAWN_TIME * 60 - 1, dir)
    assert.ok(g.fall)
    tick(g, 1)
    assert.equal(g.fall, null)
    assert.deepEqual(g.player, { x: 0, z: 0, vx: 0, vz: 0, target: null })
    assert.deepEqual(
      g.events.map((e) => e.type),
      ['fall', 'respawn'],
    )
    tick(g, 5, [1, 0])
    assert.ok(g.player.x > 0)
  }
})

test('an early reverse saves a player who would otherwise slide into the channel', () => {
  for (const brake of [false, true]) {
    const g = new Game()
    g.player.vx = MAX_SPEED
    g.player.x = RINK.x - 1
    tick(g, 14, [brake ? -1 : 0, 0])
    assert.equal(!!g.fall, !brake)
  }
})

test('a fall keeps the delivered gifts and a parcel in hand', () => {
  const g = new Game()
  for (let i = 0; i < 3; i++) slide(g, g.targets[0])
  const drop = g.targets[0]
  g.player.target = { x: 0, z: RINK.z + 0.65 }
  tick(g, 195)
  assert.ok(g.events.some((e) => e.type === 'fall'))
  assert.ok(g.carrying && g.score === 1)
  assert.equal(g.targets[0], drop)
  slide(g, drop)
  assert.equal(g.score, 2)
})

test('the star clock keeps running in water and can expire during a fall', () => {
  const g = new Game('stars', random())
  slide(g, g.targets[0])
  const score = g.score,
    targets = [...g.targets]
  g.player.x = -RINK.x + 0.01
  g.player.z = 0
  g.player.vx = -3
  g.player.target = null
  tick(g, 1)
  assert.ok(g.fall)
  tick(g, RESPAWN_TIME * 60)
  assert.equal(g.score, score)
  assert.deepEqual(g.targets, targets)
  assert.equal(radius(g.player), 0)
  g.time = LIMIT - 0.3
  g.player.x = RINK.x
  g.player.vx = 3
  tick(g, 30)
  assert.ok(g.done && !g.won)
  assert.equal(g.fall, null)
  assert.ok(Math.abs(g.time - LIMIT) < 1e-8)
  assert.equal(g.events.filter((e) => e.type === 'timeout').length, 1)
})

test('unknown modes fail before producing an inconsistent HUD', () => {
  for (const name of ['co-op', 'toString', null]) {
    assert.throws(() => new Game(name), RangeError)
  }
})

test('frame subdivision preserves elapsed time and caps long stalls', () => {
  const game = new Game()
  const samples = []
  const read = (dt) => {
    samples.push(dt)
    return [1, 0]
  }
  for (const time of [0, -1, NaN, Infinity]) game.step(time, [1, 0])
  assert.equal(game.time, 0)
  game.advance(0.025, read)
  assert.equal(samples.length, 3)
  assert.ok(samples.every((dt) => dt > 0 && dt <= 1 / 90))
  assert.ok(Math.abs(game.time - 0.025) < 1e-10)
  assert.ok(game.player.x > 0)
  game.advance(5, read)
  assert.ok(Math.abs(game.time - 0.225) < 1e-10)
})

test('a final star collected at the time limit wins once and stops reading input', () => {
  const g = new Game('stars', random())
  g.time = LIMIT - 0.003
  g.score = GOAL - 1
  g.targets = [{ x: 0, z: 0, kind: 'star' }]
  let reads = 0
  g.advance(0.17, () => {
    reads++
    return [0, 0]
  })
  assert.equal(reads, 1)
  assert.equal(g.time, LIMIT)
  assert.equal(g.score, GOAL)
  assert.ok(g.done && g.won)
  g.advance(0.1, () => assert.fail('finished games must not consume input'))
  assert.deepEqual(
    g.events.map((e) => e.type),
    ['star', 'win'],
  )
  assert.equal(g.targets.length, 0)
})

test('respawn cannot pick up a star and pickups never exceed the remaining goal', () => {
  for (let seed = 1; seed <= 32; seed++) {
    const game = new Game('stars', random(seed))
    while (!game.done) {
      assert.equal(game.targets.length, Math.min(3, GOAL - game.score))
      for (const s of game.targets) {
        assert.ok(Math.hypot(s.x, s.z) >= 1)
        assert.ok(radius(s) < 0.88)
      }
      const count = game.score
      game.player.target = game.targets[0]
      for (let i = 0; i < 350 && count === game.score; i++) tick(game, 1)
      assert.ok(game.score > count, 'unreachable target for seed ' + seed)
    }
    assert.ok(game.won)
    assert.equal(game.events.filter((e) => e.type === 'star').length, GOAL)
  }
})

test('tap assist brakes at a stationary point and a new round shares no mutable state', () => {
  const a = new Game(),
    b = new Game()
  slide(a, { x: 1, z: 1 })
  assert.equal(a.player.target, null)
  assert.ok(Math.hypot(a.player.x - 1, a.player.z - 1) < 0.05)
  assert.equal(Math.hypot(a.player.vx, a.player.vz), 0)
  a.targets.pop()
  assert.equal(b.targets.length, 2)
  assert.equal(radius(b.player), 0)
  assert.notEqual(a.events, b.events)
})
