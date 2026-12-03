import assert from 'node:assert/strict'
import { mock, test } from 'node:test'

let clock = 0
const writes = []
const enemies = {
  newer: { templateId: 'test', behaviorId: 'test', hp: 10, maxHp: 10, x: 2, y: 1, state: 'idle', power: 1, lastLogicAt: 2, executingPlayerId: 'player' },
  older: { templateId: 'test', behaviorId: 'test', hp: 10, maxHp: 10, x: 1, y: 1, state: 'idle', power: 1, lastLogicAt: 1, executingPlayerId: 'player' },
}

mock.module(new URL('../src/firebase.ts', import.meta.url).href, { namedExports: { db: {} } })
mock.module(new URL('../src/world/CollisionMap.ts', import.meta.url).href, {
  namedExports: { isPassable: () => true, getSpeedMod: () => { clock += 10; return 1 } },
})
mock.module(new URL('../src/player/Auth.ts', import.meta.url).href, { namedExports: { getLocalPlayer: () => ({ id: 'player' }) } })
mock.module(new URL('../src/world/BehaviorLibrary.ts', import.meta.url).href, { namedExports: { getBehaviorSource: () => 'move' } })
mock.module(new URL('../src/registry/registries.ts', import.meta.url).href, {
  namedExports: { EnemyRegistry: { get: () => ({ speed: 'normal', aggroRange: 5 }) }, NpcRegistry: { get: () => ({ wanderRadius: 5 }) } },
})
mock.module(new URL('../src/renderer/SpriteAnim.ts', import.meta.url).href, { namedExports: { directionFromVelocity: () => 'down' } })
mock.module(new URL('../src/world/DungeonGen.ts', import.meta.url).href, { namedExports: { isFinalDungeonRoom: () => false } })
mock.module('firebase/database', {
  namedExports: {
    ref: (_db, path) => ({ path }),
    query: reference => reference,
    orderByChild: () => ({}),
    equalTo: () => ({}),
    onValue: (reference, callback) => {
      callback({ val: () => reference.path === 'entities/enemies' ? enemies : null })
      return () => {}
    },
    update: async (_reference, values) => { writes.push(values) },
    get: async () => {},
    runTransaction: async () => {},
  },
})

const { ScriptExecutor, setPyodide } = await import('../src/world/ScriptExecutor.ts')

test('slow collection does not starve overdue enemies and execution remains oldest first', () => {
  const globals = new Map()
  setPyodide({
    globals: { set: (key, value) => globals.set(key, value), get: key => globals.get(key) },
    toPy: value => value,
    runPython: () => { clock += 7; globals.get('move')(1, 0) },
  })
  const performanceMock = mock.method(performance, 'now', () => clock)
  try {
    const executor = new ScriptExecutor()
    executor.setRoom('0')
    executor.tick(0, 0, [])
    assert.equal(enemies.older.x, 2)
    assert.equal(enemies.newer.x, 2)
    executor.tick(0, 0, [])
    assert.equal(enemies.newer.x, 3)
    assert.ok(writes.some(write => write['presence/0/enemies/older/x'] === 2))
    assert.ok(writes.some(write => write['presence/0/enemies/newer/x'] === 3))
  } finally {
    performanceMock.mock.restore()
  }
})
