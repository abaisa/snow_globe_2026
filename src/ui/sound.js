// A tiny music box. Sound starts only after the player enables it.
export function makeSound() {
  let ctx,
    master,
    next = 0,
    step = 0
  const melody = [
    76, 79, 83, 0, 81, 79, 74, 0, 72, 76, 79, 81, 79, 0, 0, 0, 74, 78, 81, 0, 79, 78, 76, 0, 71, 74, 76,
    78, 74, 0, 0, 0,
  ]
  function tone(note, time, volume, duration = 1.7) {
    if (!note || !ctx || !audio.enabled) return
    for (const [overtone, strength] of [
      [1, 1],
      [2, 0.18],
      [3, 0.052],
    ]) {
      const osc = ctx.createOscillator()
      const env = ctx.createGain()
      osc.frequency.value = 440 * 2 ** ((note - 69) / 12) * overtone
      env.gain.setValueAtTime(0.0001, time)
      env.gain.exponentialRampToValueAtTime(volume * strength, time + 0.014)
      env.gain.exponentialRampToValueAtTime(0.0001, time + duration / overtone)
      osc.connect(env).connect(master)
      osc.start(time)
      osc.stop(time + duration)
    }
  }
  const audio = {
    enabled: false,
    toggle() {
      if (!ctx) {
        ctx = new AudioContext()
        master = ctx.createGain()
        master.connect(ctx.destination)
      }
      ctx.resume()
      this.enabled = !this.enabled
      master.gain.setTargetAtTime(this.enabled ? 0.7 : 0, ctx.currentTime, 0.03)
      next = ctx.currentTime + 0.01
      return this.enabled
    },
    update() {
      if (!ctx || !this.enabled || document.hidden) return
      const now = ctx.currentTime
      if (next < now) next = now
      if (next > now + 0.11) return
      if (step % 8 === 0) tone([48, 45, 50, 43][step / 8], next, 0.08, 3.9)
      tone(melody[step], next, 0.058)
      step = (step + 1) % melody.length
      next += 0.34
    },
    chime(notes) {
      if (!ctx || !this.enabled) return
      notes.forEach((note, i) => tone(note, ctx.currentTime + 0.11 * i, 0.125, 2.3))
    },
  }
  return audio
}
