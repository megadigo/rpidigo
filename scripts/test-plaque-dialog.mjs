import assert from 'node:assert/strict'
import { mock, test } from 'node:test'

let localPlayer = { id: 'owner', name: 'Owner' }
let failSave = false
const updates = []
const values = {
  'houseOwners/house_0005_0006': 'owner',
  'players/owner': { name: '<Owner>', houseMessage: '<Welcome>' },
}

mock.module('phaser', { defaultExport: { Scene: class { constructor() {} } } })
mock.module(new URL('../src/firebase.ts', import.meta.url).href, { namedExports: { db: {} } })
mock.module('firebase/database', {
  namedExports: {
    ref: (_db, path) => path,
    get: async path => ({ val: () => values[path] }),
    update: async (_reference, changes) => {
      if (failSave) throw new Error('offline')
      updates.push(changes)
    },
  },
})
mock.module(new URL('../src/player/Auth.ts', import.meta.url).href, {
  namedExports: { getLocalPlayer: () => localPlayer, setLocalPlayer: player => { localPlayer = player } },
})

const { DialogScene } = await import('../src/scenes/DialogScene.ts')

test('house plaque loads owner information and escapes displayed text', async () => {
  const scene = new DialogScene()
  scene.init({ templateId: 'plaque', npcX: 6, npcY: 6, plaqueTitle: 'House plaque', housePlaqueRoom: 'house_0005_0006' })
  let text
  scene._buildOverlay = body => { text = body }
  await scene._open()
  assert.equal(scene._profile.displayName, "<Owner>'s house")
  assert.equal(scene._housePlaqueOwner, 'owner')
  assert.equal(scene._esc(text), '&lt;Welcome&gt;')
})

test('only the owner can save a bounded message and failures remain visible', async () => {
  const scene = new DialogScene()
  scene._housePlaqueOwner = 'owner'
  const status = { textContent: '' }
  const save = { disabled: false }
  const body = { textContent: '' }
  scene._overlay = { querySelector: key => ({ '#house-status': status, '#house-save': save, '#dialog-body': body })[key] }
  localPlayer = { id: 'visitor', name: 'Visitor' }
  await scene._saveHouseMessage({ value: 'Not mine' })
  assert.equal(updates.length, 0)
  assert.match(status.textContent, /Only the owner/)
  localPlayer = { id: 'owner', name: 'Owner' }
  await scene._saveHouseMessage({ value: 'x'.repeat(121) })
  assert.equal(updates.length, 0)
  await scene._saveHouseMessage({ value: '  Hello  ' })
  assert.deepEqual(updates.at(-1), { 'players/owner/houseMessage': 'Hello' })
  assert.equal(body.textContent, 'Hello')
  failSave = true
  const originalError = console.error
  console.error = () => {}
  try { await scene._saveHouseMessage({ value: 'Unsaved' }) } finally { console.error = originalError; failSave = false }
  assert.match(status.textContent, /Could not save/)
  assert.equal(localPlayer.houseMessage, 'Hello')
  assert.equal(save.disabled, false)
})
