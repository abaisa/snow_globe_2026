import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Box3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

test('the shipped GLB decodes with named pivots and per-vertex tints', async () => {
  const data = await readFile(new URL('../../public/models/village.glb', import.meta.url))
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const { scene } = await loader.parseAsync(
    data.buffer.slice(data.byteOffset, data.byteOffset + data.length),
    '',
  )
  const root = scene.getObjectByName('Pip')
  for (const part of ['Body', 'FootL', 'FootR', 'ArmL', 'ArmR']) {
    assert.ok(root.getObjectByName('Pip' + part), part)
  }
  const skaters = []
  scene.traverse((node) => {
    if (node.name.endsWith('Body')) skaters.push(node.name)
  })
  assert.deepEqual(skaters, ['PipBody'])
  for (const object of [
    'MusicBox',
    'BellTower',
    'WishingTree',
    'Gondola',
    'VelvetBow',
    'WinterMarket',
    'SouthBank',
    'SleighGifts',
    'ChristmasWreath',
    'Presents',
  ])
    assert.ok(scene.getObjectByName(object))
  for (const [north, south] of [
    ['Promenade', 'SouthBank'],
    ['Presents', 'SleighGifts'],
  ]) {
    const back = new Box3().setFromObject(scene.getObjectByName(north))
    const front = new Box3().setFromObject(scene.getObjectByName(south))
    assert.ok(!back.isEmpty() && !front.isEmpty())
    assert.ok(
      back.max.z < 1.55 && front.min.z > 1.55,
      north + ' and ' + south + ' must separate on entry',
    )
  }
  const materials = new Set()
  scene.traverse((mesh) => {
    if (!mesh.isMesh) return
    assert.ok(mesh.geometry.attributes.color)
    materials.add(mesh.material.name)
  })
  for (const name of ['Felt', 'Light', 'Walnut', 'Brass', 'Satin', 'Lacquer'])
    assert.ok(materials.has(name))
})
