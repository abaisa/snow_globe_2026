import { bank, skate } from './physics.js'
import { RINK, opening, radius } from './rink.js'

export const MODES = { gifts: '圣诞送礼', stars: '追光拾星' }
export const GOAL = 12
export const LIMIT = 45
export const RESPAWN_TIME = 1.2
const routes = [
  [
    [-2.88, -3.42],
    [2.85, 3.42],
  ],
  [
    [-1.53, 5.48],
    [1.02, -5.85],
  ],
  [
    [3.9, -1.15],
    [-3.91, 0.95],
  ],
  [
    [-2.69, -4.32],
    [0.36, 5.79],
  ],
  [
    [3.24, 3.63],
    [-1.22, -5.77],
  ],
]
export const DELIVERIES = routes.length
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const spawnPoint = () => ({ x: 0, z: 0, vx: 0, vz: 0, target: null })

export class Game {
  constructor(mode = 'gifts', random = Math.random) {
    if (!Object.hasOwn(MODES, mode)) throw new RangeError('Unknown game mode: ' + mode)
    this.mode = mode
    this.random = random
    this.player = spawnPoint()
    this.fall = null
    this.score = 0
    this.time = 0
    this.carrying = false
    this.done = false
    this.won = false
    this.events = []
    this.targets = []
    if (mode === 'gifts') this.route()
    else for (let i = 0; i < 3; i++) this.spawn()
  }
  route() {
    const [parcel, destination] = routes[this.score]
    this.targets = [
      { x: parcel[0], z: parcel[1], kind: 'gift' },
      { x: destination[0], z: destination[1], kind: 'drop' },
    ]
  }
  spawn() {
    const items = [this.player, ...this.targets]
    let best,
      clearance = -1
    for (let i = 0; i < 35; i++) {
      const a = this.random() * Math.PI * 2
      // Leave a clear landing at the centre and a full skate's width at the edge.
      const r = Math.sqrt(0.04 + this.random() * 0.73)
      const point = { x: r * RINK.x * Math.cos(a), z: r * RINK.z * Math.sin(a), kind: 'star' }
      const gap = Math.min(...items.map((other) => distance(other, point)))
      if (gap > clearance) {
        best = point
        clearance = gap
      }
      if (gap > 2.7) break
    }
    this.targets.push(best)
  }
  // Subdivide a rendered frame so low refresh rates cannot skip small targets.
  advance(dt, readInput) {
    for (let remaining = Math.min(dt, 0.2); remaining > 1e-10 && !this.done; remaining -= 1 / 90) {
      const seconds = Math.min(1 / 90, remaining)
      this.step(seconds, readInput(seconds))
    }
  }
  step(dt, input) {
    if (this.done || !Number.isFinite(dt) || dt <= 0) return
    if (this.mode === 'stars') dt = Math.min(dt, LIMIT - this.time)
    this.time += dt
    if (this.fall) {
      this.fall.time += dt
      if (this.fall.time >= RESPAWN_TIME - 1e-8) this.respawn()
    } else {
      const p = this.player
      skate(p, input, dt)
      const r = radius(p)
      if (r > 1 && opening(p)) {
        this.fall = { time: 0, x: p.x / r, z: p.z / r, vx: p.vx, vz: p.vz }
        p.vx = p.vz = 0
        p.target = null
        this.events.push({ type: 'fall', x: p.x, z: p.z })
      } else {
        if (r > 1) bank(p, r)
        this.pickup()
      }
    }
    if (!this.done && this.mode === 'stars' && this.time >= LIMIT - 1e-8) {
      if (this.fall) this.respawn()
      this.finish(false)
    }
  }
  respawn() {
    this.fall = null
    Object.assign(this.player, spawnPoint())
    this.events.push({ type: 'respawn', x: 0, z: 0 })
  }
  pickup() {
    if (this.mode === 'gifts') {
      const target = this.targets[0]
      if (distance(this.player, target) > (this.carrying ? 0.86 : 0.68)) return
      this.events.push({ type: this.carrying ? 'deliver' : 'collect', ...target })
      this.carrying = !this.carrying
      if (this.carrying) this.targets.shift()
      else if (++this.score === DELIVERIES) this.finish(true)
      else this.route()
    } else {
      for (const star of [...this.targets]) {
        if (distance(this.player, star) < 0.65) {
          this.events.push({ type: 'star', ...star })
          this.targets.splice(this.targets.indexOf(star), 1)
          this.score++
          if (this.score + this.targets.length < GOAL) this.spawn()
        }
      }
      if (this.score === GOAL) this.finish(true)
    }
  }
  finish(won) {
    this.done = true
    this.won = won
    this.targets = []
    this.player.vx = this.player.vz = 0
    this.player.target = null
    this.events.push({ type: won ? 'win' : 'timeout' })
  }
}
