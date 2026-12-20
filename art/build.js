import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, mkdirSync, copyFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const mac = '/Applications/Blender.app/Contents/MacOS/Blender'
const blender = process.env.BLENDER || (existsSync(mac) ? mac : 'blender')
const art = fileURLToPath(new URL('.', import.meta.url))
const models = join(art, '../public/models')
const temp = mkdtempSync(join(tmpdir(), 'snowfall-'))
const raw = join(temp, 'raw.glb')
const packed = join(temp, 'village.glb')
const exportOnly = process.argv.includes('--export-only')

function run(program, args) {
  const result = spawnSync(program, args, { stdio: 'inherit' })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`${program} exited with status ${result.status}`)
}

try {
  run(blender, [
    '--background',
    '--factory-startup',
    '--python-exit-code',
    '1',
    ...(exportOnly ? [join(art, 'Snowfall.blend')] : ['--python', join(art, 'village.py')]),
    '--python',
    join(art, 'export.py'),
    '--',
    raw,
  ])
  // Preserve named pivots for character animation and materials for web lighting.
  run(process.execPath, [
    fileURLToPath(import.meta.resolve('gltfpack/cli.js')),
    '-i',
    raw,
    '-o',
    packed,
    '-cc',
    '-ce',
    'ext',
    '-kn',
    '-km',
    '-vp',
    '16',
  ])
  mkdirSync(models, { recursive: true })
  copyFileSync(packed, join(models, 'village.glb'))
  console.log(`village.glb: ${statSync(raw).size} → ${statSync(packed).size} bytes`)
} finally {
  rmSync(temp, { recursive: true, force: true })
}
