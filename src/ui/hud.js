import { GOAL, LIMIT, DELIVERIES } from '../game/game.js'
import { approachingGap } from '../game/rink.js'

export function updateHud(hud, game) {
  const gifts = game.mode === 'gifts'
  const remaining = Math.max(0, Math.ceil(LIMIT - game.time))
  const progress = hud.querySelector('#progress')
  const code = gifts ? 'gifts' + game.score : 'star' + game.score + '-' + remaining
  if (progress.dataset.key !== code) {
    progress.dataset.key = code
    progress.innerHTML = gifts
      ? Array.from(
          { length: DELIVERIES },
          (_, i) => `<svg class="${i < game.score ? 'lit' : ''}"><use href="#star"/></svg>`,
        ).join('')
      : `<svg class="lit"><use href="#star"/></svg>${game.score} / ${GOAL}　${remaining} 秒`
    progress.setAttribute(
      'aria-label',
      gifts
        ? `已送出 ${game.score} 份，共 ${DELIVERIES} 份`
        : `拾取 ${game.score} 颗，剩余 ${remaining} 秒`,
    )
  }
  const warning = !game.done && !game.fall && approachingGap(game.player)
  hud.classList.toggle('danger', warning)
  const objective = hud.querySelector('#objective')
  const text = instruction(game, warning)
  if (objective.textContent !== text) objective.textContent = text
}

function instruction(game, warning) {
  if (warning) return '前方缺口，反向刹车！'
  if (game.fall) return '落水啦！正在回到中央…'
  if (game.done) return game.won ? '圣诞快乐！' : '时间到'
  if (game.mode === 'stars') return '滑过冰面，收集金星'
  return game.carrying ? '把礼盒送到雪花光圈' : '滑向红色礼盒，拿起礼物'
}

export function resultMessage(game) {
  return game.won
    ? game.mode === 'gifts'
      ? '五份礼物都送到了。愿你的心愿也如期而至！'
      : `你用 ${game.time.toFixed(1)} 秒收集了全部金星！`
    : `你收集了 ${game.score} 颗金星，还差 ${GOAL - game.score} 颗。`
}
