import { RINK } from './rink.js'

export const MAX_SPEED = 7.2
// A little direct response near centre for fine adjustment. Most of the
// power comes in the last third of the pull. u is radial, never per axis.
function thrust(u) {
  return 16.4 * u * (0.35 + 0.65 * u ** 0.65)
}
function glide(p, x, z, strength, dt) {
  const speed = Math.hypot(p.vx, p.vz)
  const amount = Math.min(1, strength)
  // Linear and quadratic drag soften the approach to top speed. Ease the constant friction
  // at low speeds under power, so even the smallest push can start a glide.
  const friction = 0.95 * (strength ? Math.min(1, speed / 0.38) : 1)
  const drag = Math.min(1, dt * (1.25 + 0.124 * speed + friction / Math.max(0.001, speed)))
  const ux = strength ? x / strength : 0,
    uz = strength ? z / strength : 0
  const along = ux * p.vx + uz * p.vz
  const reverse = Math.min(1, Math.max(0, -along / Math.max(0.38, speed)))
  const force = thrust(amount) * (1 + 0.7 * reverse)
  // A skate bites sideways during a turn, but never snaps to the new heading.
  const edge = 1 - Math.exp(-2.55 * amount * dt)
  p.vx += ux * force * dt - p.vx * drag - (p.vx - ux * along) * edge
  p.vz += uz * force * dt - p.vz * drag - (p.vz - uz * along) * edge
  const scale = Math.max(1, Math.hypot(p.vx, p.vz) / MAX_SPEED)
  p.vx /= scale
  p.vz /= scale
}
// Continuous thrust, limited even on a diagonal. Drag and sliding friction
// act on velocity independently of the control, so releasing doesn't stop it.
export function skate(p, [x, z], dt) {
  const { vx, vz } = p
  const strength = Math.hypot(x, z)
  if (strength) p.target = null
  if (p.target) {
    // Tap assist aims for a speed that leaves room to brake before the target.
    const dx = p.target.x - p.x,
      dz = p.target.z - p.z
    const d = Math.hypot(dx, dz)
    const speed = Math.min(6.85, Math.sqrt(24 * d), 5.6 * d)
    const ax = (dx * speed) / Math.max(0.001, d) - p.vx
    const az = (dz * speed) / Math.max(0.001, d) - p.vz
    const scale = Math.min(1, (16 * dt) / Math.max(0.001, Math.hypot(ax, az)))
    p.vx += ax * scale
    p.vz += az * scale
    if (d < 0.035 && Math.hypot(p.vx, p.vz) < 0.25) {
      p.target = null
      p.vx = p.vz = 0
    }
  } else {
    glide(p, x, z, strength, dt)
  }
  p.x += (vx + p.vx) * dt * 0.5
  p.z += (vz + p.vz) * dt * 0.5
}

// The packed snow takes most of the impact. Keep tangential momentum.
export function bank(p, r) {
  p.x /= r
  p.z /= r
  const nx = p.x / RINK.x ** 2,
    nz = p.z / RINK.z ** 2
  const outward = Math.max(0, nx * p.vx + nz * p.vz) / (nx * nx + nz * nz)
  p.vx -= 1.23 * outward * nx
  p.vz -= 1.23 * outward * nz
  p.target = null
}
