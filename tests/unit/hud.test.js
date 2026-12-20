import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, LIMIT, GOAL } from '../../src/game/game.js'
import { updateHud, resultMessage } from '../../src/ui/hud.js'

function hud() {
  const progress = {
      dataset: {},
      setAttribute(k, v) {
        this[k] = v
      },
    },
    objective = {}
  return {
    progress,
    objective,
    querySelector: (s) => (s === '#progress' ? progress : objective),
    classList: {
      toggle(k, v) {
        this[k] = v
      },
    },
  }
}

test('an edge warning overrides the delivery hint until the fall ends', () => {
  const ui = hud(),
    g = new Game()
  Object.assign(g.player, { x: 4.99, vx: 4 })
  g.carrying = true
  updateHud(ui, g)
  assert.equal(ui.classList.danger, true)
  assert.match(ui.objective.textContent, /刹车/)
  g.step(0.01, [0, 0])
  updateHud(ui, g)
  assert.match(ui.objective.textContent, /回到中央/)
  g.respawn()
  updateHud(ui, g)
  assert.equal(ui.classList.danger, false)
  assert.match(ui.objective.textContent, /送到/)
  assert.equal(ui.progress['aria-label'], '已送出 0 份，共 5 份')
})

test('countdown rounds up until zero and result text agrees with the final score', () => {
  const ui = hud(),
    g = new Game('stars', () => 0.4)
  g.time = LIMIT - 0.002
  g.score = GOAL - 2
  updateHud(ui, g)
  assert.match(ui.progress['aria-label'], /剩余 1 秒/)
  g.step(0.01, [0, 0])
  updateHud(ui, g)
  assert.match(ui.progress['aria-label'], /剩余 0 秒/)
  assert.match(resultMessage(g), /还差 2 颗/)
  assert.match(resultMessage({ mode: 'stars', won: true, time: 16.224 }), /16\.2 秒/)
  assert.match(resultMessage({ mode: 'gifts', won: true }), /五份礼物/)
})
