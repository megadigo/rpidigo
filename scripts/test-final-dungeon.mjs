import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { enemies } from '../src/data/enemies.ts'
import { EnemyRegistry } from '../src/registry/registries.ts'

const data = new Map()
const listeners = new Map()
const snapshot = value => ({ val: () => value ?? null, exists: () => value != null })
mock.module(new URL('../src/firebase.ts', import.meta.url).href, { namedExports: { db: {} } })
mock.module('firebase/database', {
  namedExports: {
    ref: (_db, path) => ({ path }),
    get: async reference => snapshot(data.get(reference.path)),
    update: async () => {},
    onValue: (reference, callback) => {
      const callbacks = listeners.get(reference.path) ?? new Set()
      callbacks.add(callback)
      listeners.set(reference.path, callbacks)
      const parent = reference.path.replace(/\/hp$/, '')
      callback(snapshot(data.get(parent)?.hp))
      return () => callbacks.delete(callback)
    },
    runTransaction: async (reference, apply) => {
      const current = data.get(reference.path) ?? null
      const result = apply(current)
      if (result === undefined) return { committed: false, snapshot: snapshot(current) }
      data.set(reference.path, result)
      for (const callback of listeners.get(`${reference.path}/hp`) ?? []) callback(snapshot(result.hp))
      return { committed: true, snapshot: snapshot(result) }
    },
  },
})

const { initChunkManager, enterRoom } = await import('../src/world/ChunkManager.ts')
const { damageFinalEnemy, watchWorldEnding } = await import('../src/world/finalCombat.ts')
const { FINAL_BOSS_ID } = await import('../src/world/DungeonGen.ts')
EnemyRegistry.registerAll(enemies)

test('final dungeon initializes once and retains wounded and dead enemies on reentry', async () => {
  const roads = { tileSet: new Set(), paths: [] }
  initChunkManager(123, { villages: [], dungeons: [] }, roads)
  await Promise.all([enterRoom('dungeon_0499_0499_floor_1'), enterRoom('dungeon_0499_0499_floor_2')])
  const bossPath = `entities/enemies/${FINAL_BOSS_ID}`
  const boss = data.get(bossPath)
  assert.ok(boss && boss.hp > 0)
  const ordinaryPath = [...data.keys()].find(path => path.startsWith('entities/enemies/') && path.includes('_final_0'))
  assert.ok(ordinaryPath)
  data.set(bossPath, { ...boss, hp: boss.hp - 100 })
  data.set(ordinaryPath, { ...data.get(ordinaryPath), hp: 0 })
  initChunkManager(123, { villages: [], dungeons: [] }, roads)
  await enterRoom('dungeon_0499_0499_floor_1')
  assert.equal(data.get(bossPath).hp, boss.hp - 100)
  assert.equal(data.get(ordinaryPath).hp, 0)
})

test('simultaneous final boss attacks preserve all damage and award one killing hit', async () => {
  const path = `entities/enemies/${FINAL_BOSS_ID}`
  data.set(path, { ...data.get(path), hp: 100 })
  const hits = await Promise.all(Array.from({ length: 20 }, () => damageFinalEnemy(FINAL_BOSS_ID, 10)))
  assert.equal(data.get(path).hp, 0)
  assert.equal(hits.filter(hit => hit?.killed).length, 1)
  assert.equal(hits.filter(Boolean).length, 10)
  assert.equal(await damageFinalEnemy(FINAL_BOSS_ID, 1), null)
  await assert.rejects(() => damageFinalEnemy(FINAL_BOSS_ID, 0), /positive/)
})

test('all online and later players observe the persistent world ending', async () => {
  const path = `entities/enemies/${FINAL_BOSS_ID}`
  data.set(path, { ...data.get(path), hp: 5 })
  const endings = []
  const fail = error => { throw error }
  const stopFirst = watchWorldEnding(() => endings.push('first'), fail)
  const stopSecond = watchWorldEnding(() => endings.push('second'), fail)
  assert.deepEqual(endings, [])
  await damageFinalEnemy(FINAL_BOSS_ID, 5)
  assert.deepEqual(endings, ['first', 'second'])
  const stopLater = watchWorldEnding(() => endings.push('later'), fail)
  assert.deepEqual(endings, ['first', 'second', 'later'])
  stopFirst()
  stopSecond()
  stopLater()
})
