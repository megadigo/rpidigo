import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { chunkKey, tileKey } from '../src/world/utils.ts'

const writes = new Map()
const chunks = new Map()
const snapshot = value => ({ val: () => value, exists: () => value != null })

mock.module(new URL('../src/firebase.ts', import.meta.url).href, { namedExports: { db: {} } })
mock.module('firebase/database', {
  namedExports: {
    ref: (_db, path = '') => ({ path }),
    query: reference => reference,
    orderByChild: () => ({}),
    equalTo: () => ({}),
    get: async reference => {
      if (reference.path === 'players') return snapshot(null)
      const key = reference.path.split('/').at(-1)
      const [cx, cy] = key.split('_').map(Number)
      const tiles = {}
      for (let x = cx * 32; x < (cx + 1) * 32; x++) {
        for (let y = cy * 32; y < (cy + 1) * 32; y++) tiles[tileKey(x, y)] = { g: 'grass' }
      }
      chunks.set(reference.path, tiles)
      return snapshot(tiles)
    },
    set: async (reference, value) => { writes.set(reference.path, value) },
    update: async () => {},
    runTransaction: async (reference, apply) => {
      const result = apply(chunks.get(reference.path))
      chunks.set(reference.path, result)
      return { committed: result !== undefined, snapshot: snapshot(result) }
    },
    onDisconnect: () => ({ remove: () => {}, set: () => {} }),
    serverTimestamp: () => 0,
  },
})
mock.module(new URL('../src/world/WorldBootstrap.ts', import.meta.url).href, {
  namedExports: { ensureWorldReady: async () => ({ seed: 1 }) },
})
mock.module(new URL('../src/world/ChunkManager.ts', import.meta.url).href, {
  namedExports: { ensureChunk: async () => {}, exitRoom: () => {}, setTile: () => {} },
})
mock.module(new URL('../src/renderer/TilemapRenderer.ts', import.meta.url).href, {
  namedExports: { getTileEntryType: () => null, isTileRoomExit: () => false },
})

const { register } = await import('../src/player/Auth.ts')

test('new personal house has an adjacent plaque linked to its owner', async () => {
  const player = await register('Tester', 'test@example.invalid', 'password', 'champion')
  const chunkPath = `map/0/${chunkKey(Math.floor(player.house.x / 32), Math.floor(player.house.y / 32))}`
  const tiles = chunks.get(chunkPath)
  assert.deepEqual(tiles[tileKey(player.house.x, player.house.y)].m, ['player_house'])
  assert.deepEqual(tiles[tileKey(player.house.x + 1, player.house.y)].m, ['home_plaque'])
  const room = `house_${String(player.house.x).padStart(4, '0')}_${String(player.house.y).padStart(4, '0')}`
  assert.equal(writes.get(`houseOwners/${room}`), player.id)
})
