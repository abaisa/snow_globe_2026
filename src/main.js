import { updateHud, resultMessage } from './ui/hud.js'
import { postcard } from './ui/card.js'
import './ui/style.css'
import { createWorld } from './render/world.js'
import { Game, MODES } from './game/game.js'
import { objectives } from './render/objectives.js'
import { controls } from './ui/controls.js'
import { makeSound } from './ui/sound.js'

const $ = (selector) => document.querySelector(selector)
const all = (selector) => document.querySelectorAll(selector)
const guide = $('#guide'),
  results = $('#results'),
  start = $('#start'),
  hud = $('.game')
const canvas = $('#world')
const music = makeSound()
function setIcon(button, icon, label) {
  button.querySelector('use').setAttribute('href', '#' + icon)
  button.title = label
  button.setAttribute('aria-label', label)
}
$('#music').onclick = () => {
  if (music.toggle()) setIcon($('#music'), 'note', '关闭音乐')
  else setIcon($('#music'), 'muted', '开启音乐')
}
if (!document.fullscreenEnabled) $('#full').hidden = true
$('#full').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    $('#full').hidden = true
  }
}
document.addEventListener('fullscreenchange', () => {
  if (document.fullscreenElement) setIcon($('#full'), 'shrink', '退出全屏')
  else setIcon($('#full'), 'expand', '全屏')
})
if (matchMedia('(pointer: coarse)').matches) {
  $('#inputGuide').textContent = '在冰面上拖动或用摇杆滑行。拖得越远，加速越快。也可以轻点目标。'
}
all('.close').forEach((button) => (button.onclick = () => guide.close()))
guide.onclick = (e) => {
  const box = guide.getBoundingClientRect()
  if (
    e.target === guide &&
    (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)
  )
    guide.close()
}

async function boot() {
  const world = await createWorld(canvas)
  const effects = objectives(world.scene)
  const { view } = world
  let game = null,
    inside = false,
    finishDelay = 0
  let gallery = false
  const active = () => inside && view.progress === 1 && !game.done && !guide.open && !document.hidden
  const preview = () => !inside && !guide.open
  const input = controls(canvas, world, {
    active: () => active() && !game.fall,
    preview,
    enter,
    leave,
    targets: () => game.targets,
    move(target) {
      game.player.target = target
    },
  })
  function round(mode) {
    input.clear()
    game = new Game(mode)
    finishDelay = 0
    results.close()
    $('#mode').textContent = MODES[mode]
    all('.switch').forEach(
      (b) => (b.textContent = '玩' + (mode === 'gifts' ? '「追光拾星」' : '「圣诞送礼」')),
    )
    updateHud(hud, game)
  }
  function enter() {
    if (!preview() || gallery || view.focus) return
    inside = true
    view.angle = Math.atan2(Math.sin(view.angle), Math.cos(view.angle))
    view.velocity = 0
    document.body.dataset.screen = 'playing'
    music.chime([67, 72, 76, 79])
    round('gifts')
  }
  $('#inspect').disabled = false
  $('#inspect').onclick = () => {
    input.clear()
    document.body.dataset.screen = 'focus'
    view.focus = true
    view.magnification = 1.42
    input.zoom(1)
    $('#focus').hidden = false
  }
  $('#closeFocus').onclick = leave
  $('#larger').onclick = () => input.zoom(1.18)
  $('#smaller').onclick = () => input.zoom(1 / 1.18)
  $('#resetZoom').onclick = () => {
    view.angle = view.tilt = view.velocity = 0
    view.magnification = 1.12
    input.zoom(1)
  }
  function leave() {
    if (view.focus) {
      input.clear()
      view.focus = false
      $('#focus').hidden = true
      document.body.dataset.screen = 'home'
      return
    }
    if (gallery) {
      gallery = false
      input.clear()
      $('#gallery').hidden = true
      document.body.dataset.screen = 'home'
      $('#saved').hidden = true
      return
    }
    if (!inside) return
    input.clear()
    inside = false
    hud.hidden = true
    results.close()
    document.body.dataset.screen = 'home'
    canvas.style.cursor = 'default'
    view.velocity = view.angle = 0
  }
  function showResults() {
    const won = game.won
    $('.medals').textContent = won ? '✦ ✦ ✦' : '✧ ✧ ✧'
    $('#results h2').textContent = won ? '圣诞快乐！' : '时间到啦'
    $('#results p').textContent = resultMessage(game)
    results.showModal()
  }
  function events() {
    for (const e of game.events) {
      if (e.type === 'fall') {
        input.clear()
        music.chime([76, 69, 62, 55])
      }
      if (e.type === 'respawn') {
        effects.burst(e, 28)
        music.chime([67, 72, 79])
      }
      if (e.type === 'collect') music.chime([76, 79])
      if (e.type === 'deliver') {
        effects.burst(e, 38)
        music.chime([60, 67, 72, 76])
      }
      if (e.type === 'star') {
        effects.burst(e)
        music.chime([72 + (game.score % 5) * 2])
      }
      if (e.type === 'win') {
        effects.burst(game.player, 72)
        music.chime([72, 76, 79, 84, 88])
      }
      if (e.type === 'timeout') music.chime([72, 67, 64])
    }
    game.events.length = 0
  }
  all('.help').forEach(
    (b) =>
      (b.onclick = () => {
        input.clear()
        guide.showModal()
      }),
  )
  all('.switch').forEach((b) => (b.onclick = () => round(game.mode === 'gifts' ? 'stars' : 'gifts')))
  const save = $('#save')
  all('.picture').forEach((b) => {
    b.disabled = false
    b.onclick = () => {
      if (inside) leave()
      gallery = true
      input.clear()
      view.flurry = 0.67
      document.body.dataset.screen = 'card'
      $('#gallery').hidden = false
      save.disabled = true
    }
  })
  $('#closeCard').onclick = leave
  let saving = false,
    toast
  save.onclick = async () => {
    saving = true
    save.disabled = true
    const msg = $('#saved')
    clearTimeout(toast)
    try {
      const image = await postcard(world, $('#wish').value)
      const url = URL.createObjectURL(image)
      const link = document.createElement('a')
      link.href = url
      link.download = '圣诞快乐.jpg'
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 45000)
      msg.textContent = '已生成 9∶16 高清圣诞贺卡'
    } catch (err) {
      console.error(err)
      msg.textContent = '保存失败，请换用系统浏览器重试'
    } finally {
      saving = false
      msg.hidden = false
      toast = setTimeout(() => {
        msg.hidden = true
      }, 2200)
    }
  }
  results.oncancel = leave
  $('#exit').onclick = leave
  $('#leave').onclick = leave
  $('#again').onclick = () => round(game.mode)
  start.onclick = enter
  $('#start span').textContent = '进入雪景球'
  start.disabled = false
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  let last = performance.now(),
    t = 0
  document.addEventListener('visibilitychange', () => {
    last = performance.now()
    input.clear()
  })
  function frame(now) {
    const dt = Math.min(0.2, Math.max(0, (now - last) / 1000))
    last = now
    t += dt
    const speed = reducedMotion.matches ? 4 : 0.86
    view.progress = Math.min(1, Math.max(0, view.progress + (inside ? 1 : -1) * dt * speed))
    view.showcase = Math.max(0, Math.min(1, view.showcase + dt * (gallery ? 2.5 : -2.5)))
    if (save.disabled && gallery && !saving && view.showcase === 1 && view.progress === 0)
      save.disabled = false
    if (inside && view.progress === 1 && hud.hidden) hud.hidden = false
    if (!inside && view.progress === 0) game = null
    if (active()) {
      game.advance(dt, input.values)
      events()
      updateHud(hud, game)
    }
    if (inside && game.done && !results.open && !guide.open) {
      finishDelay += dt
      if (finishDelay > 1.15) showResults()
    }
    effects.update(t, dt, game, inside && view.progress > 0.92)
    music.update()
    world.update(t, dt, game)
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
boot().catch((e) => {
  console.error(e)
  $('#error').hidden = false
  $('#error').textContent = '无法载入雪景球，请检查网络与浏览器的 WebGL 2 支持后刷新。'
})
