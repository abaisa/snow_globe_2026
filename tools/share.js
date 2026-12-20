// Only the portable game and the sample postcard belong in the player archive.
import { readFileSync, writeFileSync } from 'node:fs'
import { zipSync, unzipSync } from 'fflate'

const game = readFileSync('dist/Snowfall.html')
const card = readFileSync('share/圣诞快乐.jpg')
const files = { 'Snowfall.html': game, '圣诞快乐.jpg': card }
const archive = zipSync(files, { level: 8, mtime: new Date(2026, 11, 25) })
const contents = unzipSync(archive)
for (const [name, data] of Object.entries(files)) {
  if (!data.equals(contents[name])) throw new Error('Failed to verify ' + name)
}
writeFileSync('share/雪境奇旅.zip', archive)
console.log('Verified player archive written to share/雪境奇旅.zip')
