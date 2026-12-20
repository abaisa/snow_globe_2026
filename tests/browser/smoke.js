// Exercise the production bundle as a player would. No test hooks in the game.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const errors = []
function watch(page) {
  page.setDefaultTimeout(15000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text().slice(0, 300))
  })
  page.on('response', (response) => {
    if (!response.ok() && response.status() >= 400) errors.push(response.url().slice(0, 150))
  })
}

async function desktop(browser, url) {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  watch(page)
  await page.goto(url)
  await page.click('#start:enabled')
  await page.waitForSelector('.game:visible')
  const frame = await page.locator('#world').boundingBox()
  assert.ok(Math.abs(frame.width / frame.height - 9 / 16) < 0.002)
  await page.keyboard.down('ArrowRight')
  await page.getByText(/落水啦/).waitFor()
  await page.keyboard.up('ArrowRight')
  await page.getByText(/滑向红色礼盒/).waitFor()
  await page.click('.game .switch')
  await page.getByText('追光拾星', { exact: true }).first().waitFor()
  await page.click('.game .help')
  const before = await page.getAttribute('#progress', 'aria-label')
  assert.match(before, /剩余/)
  // A whole second must elapse with the guide open for this assertion to mean anything.
  await page.waitForTimeout(1200)
  assert.equal(await page.getAttribute('#progress', 'aria-label'), before)
  await page.click('#guide .close')
  await page.waitForFunction(
    (old) => document.querySelector('#progress').getAttribute('aria-label') !== old,
    before,
  )
  await page.close()
  console.log('Desktop preview passed: portrait layout, fall, respawn and timer pause/resume')
}

async function offline(browser) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    acceptDownloads: true,
  })
  watch(page)
  await page.context().setOffline(true)
  await page.goto(new URL('../../dist/Snowfall.html', import.meta.url).href)
  await page.tap('#start:enabled')
  await page.waitForSelector('.game:visible')
  // Visible first parcel and snowflake in the portrait viewport.
  await page.touchscreen.tap(105, 304)
  await page.getByText('把礼盒送到雪花光圈').waitFor()
  await page.touchscreen.tap(299, 512)
  await page.waitForSelector('#progress[aria-label^="已送出 1 份"]')
  await page.tap('#leave')
  await page.tap('.home .picture')
  await page.fill('#wish', '愿你今冬有暖意')
  const [file] = await Promise.all([page.waitForEvent('download'), page.tap('#save:enabled')])
  const jpg = await readFile(await file.path())
  assert.equal(jpg.readUInt16BE(0), 0xffd8)
  const dimensions = await page.evaluate(async (bytes) => {
    const image = await createImageBitmap(new Blob([bytes], { type: 'image/jpeg' }))
    return [image.width, image.height]
  }, new Uint8Array(jpg))
  assert.deepEqual(dimensions, [2160, 3840])
  await page.close()
  console.log('Offline phone passed: touch delivery, custom message and 2160 × 3840 JPEG')
}

const browser = await chromium.launch({
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
  args: ['--enable-unsafe-swiftshader'],
})
let server
try {
  server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } })
  await desktop(browser, server.resolvedUrls.local[0])
  await offline(browser)
  assert.deepEqual(errors, [])
} finally {
  if (errors.length) console.error(errors)
  await browser.close()
  await server?.close()
}
