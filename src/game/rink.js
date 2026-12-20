export const RINK = { x: 5, z: 7.55 }
// Angles run from the near edge towards the right. The renderer uses these
// same intervals for the breaks in the snow banks and warning lights.
export const GAPS = [
  { angle: 0, half: 0.365 },
  { angle: Math.PI / 2, half: 0.31 },
  { angle: Math.PI * 1.5, half: 0.31 },
]
export const radius = (p) => Math.hypot(p.x / RINK.x, p.z / RINK.z)
export function opening(p) {
  const a = Math.atan2(p.x / RINK.x, p.z / RINK.z)
  return GAPS.some(({ angle, half }) => Math.cos(a - angle) > Math.cos(half))
}

// Check slightly ahead so a skater moving fast gets time to counter-steer.
export function approachingGap(p) {
  if (p.target) return false
  const ahead = { x: p.x + p.vx * 0.45, z: p.z + p.vz * 0.45 }
  return radius(ahead) > 1 && opening(ahead)
}
