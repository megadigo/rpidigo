import assert from 'node:assert/strict'
import { test } from 'node:test'
import { enemies } from '../src/data/enemies.ts'
import { enemyLevelAt, scaledEnemyStats } from '../src/world/enemyScaling.ts'
import { EnemyRegistry } from '../src/registry/registries.ts'
import { buildNoise, generateChunk } from '../src/world/ChunkGen.ts'
import { generateDungeon, generateFinalDungeon } from '../src/world/DungeonGen.ts'
import { generateCellarRoom } from '../src/world/CellarGen.ts'
import { isValidStartingPosition } from '../src/world/spawnBands.ts'
import { isNearFinalDungeon } from '../src/world/spawnExclusion.ts'
import { tileKey } from '../src/world/utils.ts'

EnemyRegistry.registerAll(enemies)

test('enemy level rises from every map edge toward the center', () => {
  for (const [x, y] of [[0, 500], [999, 500], [500, 0], [500, 999]]) {
    assert.equal(enemyLevelAt(x, y), 1)
  }
  for (const [x, y] of [[499, 499], [499, 500], [500, 499], [500, 500]]) {
    assert.equal(enemyLevelAt(x, y), 100)
  }
  let previous = 0
  for (let x = 0; x <= 499; x++) {
    const level = enemyLevelAt(x, 500)
    assert.ok(level >= previous)
    previous = level
  }
})

test('new spawns and houses are in the outer bands with room for their exclusion area', () => {
  for (const [x, y] of [[5, 500], [995, 500], [500, 7], [500, 998]]) {
    assert.equal(isValidStartingPosition(x, y), true)
  }
  for (const [x, y] of [[500, 500], [2, 500], [997, 500], [500, 4], [500, 999], [500, 900]]) {
    assert.equal(isValidStartingPosition(x, y), false)
  }
  for (const edgeChunk of [0, 1, 2, 28, 29, 30]) {
    for (let otherChunk = 0; otherChunk <= 30; otherChunk++) {
      for (const [cx, cy] of [[edgeChunk, otherChunk], [otherChunk, edgeChunk]]) {
        let valid = false
        for (let x = cx * 32 + 2; x < (cx + 1) * 32 - 2 && !valid; x++) {
          for (let y = cy * 32 + 3; y < (cy + 1) * 32 - 1; y++) {
            if (isValidStartingPosition(x, y)) { valid = true; break }
          }
        }
        assert.ok(valid, `no candidates in chunk ${cx},${cy}`)
      }
    }
  }
})

test('scaling retains template-specific stats and increases both toward the center', () => {
  const rat = enemies.find(enemy => enemy.id === 'rat_weak')
  const wolf = enemies.find(enemy => enemy.id === 'wolf_weak')
  assert.ok(rat && wolf)
  const edge = scaledEnemyStats(rat, 0, 500)
  const center = scaledEnemyStats(rat, 499, 499)
  const centerWolf = scaledEnemyStats(wolf, 499, 499)
  assert.deepEqual(edge, { level: 1, hp: rat.baseHp, power: rat.basePower })
  assert.ok(center.hp > edge.hp && center.power > edge.power)
  assert.ok(centerWolf.hp > center.hp && centerWolf.power > center.power)
})

test('generated overworld, dungeon and cellar enemies use their overworld origin', () => {
  const seed = 12345
  const pois = { villages: [], dungeons: [] }
  const roads = { tileSet: new Set(), paths: [] }
  const chunk = generateChunk(15, 15, seed, pois, roads, buildNoise(seed))
  const dungeon = generateDungeon(499, 499, seed)
  const cellar = generateCellarRoom(50, 50, seed)
  assert.ok(chunk.enemies.length > 0)
  assert.ok(dungeon.some(floor => floor.enemies.length > 0))
  assert.ok(cellar.enemies.length > 0)
  for (const enemy of chunk.enemies) {
    const stats = scaledEnemyStats(EnemyRegistry.get(enemy.templateId), enemy.x, enemy.y)
    assert.deepEqual([enemy.level, enemy.maxHp, enemy.power], [stats.level, stats.hp, stats.power])
  }
  for (const [groups, x, y] of [[dungeon.map(floor => floor.enemies), 499, 499], [[cellar.enemies], 50, 50]]) {
    for (const group of groups) {
      for (const enemy of group) {
        const stats = scaledEnemyStats(EnemyRegistry.get(enemy.templateId), x, y)
        assert.deepEqual([enemy.level, enemy.maxHp, enemy.power], [stats.level, stats.hp, stats.power])
      }
    }
  }
  assert.deepEqual(generateDungeon(499, 499, seed), dungeon)
  assert.deepEqual(generateCellarRoom(50, 50, seed), cellar)
})

test('final dungeon triples each baseline enemy and places a calibrated dragon on the last floor', () => {
  for (let seed = 0; seed < 100; seed++) {
    const result = generateFinalDungeon(seed)
    const baseline = generateDungeon(499, 499, result.baselineSeed)
    const maximum = Math.max(...enemies.filter(def => def.id !== 'final_red_dragon')
      .map(def => scaledEnemyStats(def, 499, 499).hp * 5))
    for (let index = 0; index < result.floors.length; index++) {
      const floor = result.floors[index]
      const ordinary = floor.enemies.filter(enemy => enemy.templateId !== 'final_red_dragon')
      const originals = baseline[index].enemies.filter(enemy => enemy.templateId !== 'dungeon_boss_strong')
      const up = [...floor.tiles].find(([, tile]) => tile.g === 'dungeon_stairs_up')?.[0]
      assert.ok(up)
      const reachable = new Set([up])
      const queue = [up]
      for (let i = 0; i < queue.length; i++) {
        const [x, y] = queue[i].split('_').map(Number)
        for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
          const key = tileKey(x + dx, y + dy)
          const tile = floor.tiles.get(key)
          if (!tile || tile.m?.length || reachable.has(key)) continue
          reachable.add(key)
          queue.push(key)
        }
      }
      const down = [...floor.tiles].find(([, tile]) => tile.g === 'dungeon_stairs_down')?.[0]
      if (down) assert.ok(reachable.has(down))
      assert.ok(originals.length > 0)
      assert.equal(ordinary.length, originals.length * 3)
      const occupied = new Set()
      for (const enemy of floor.enemies) {
        const key = `${String(enemy.x).padStart(4, '0')}_${String(enemy.y).padStart(4, '0')}`
        assert.ok(!occupied.has(key))
        occupied.add(key)
        const tile = floor.tiles.get(key)
        assert.equal(tile.g, 'dungeon_floor')
        assert.ok(!tile.m?.length)
        assert.ok(reachable.has(key))
      }
      for (const original of originals) {
        const copies = ordinary.filter(enemy => enemy.id.startsWith(`${original.id}_final_`))
        assert.equal(copies.length, 3)
        for (const copy of copies) {
          assert.equal(copy.templateId, original.templateId)
          assert.equal(copy.maxHp, original.maxHp * 5)
          assert.equal(copy.hp, copy.maxHp)
          assert.equal(copy.power, original.power * 5)
        }
      }
      const dragons = floor.enemies.filter(enemy => enemy.templateId === 'final_red_dragon')
      assert.equal(dragons.length, index === result.floors.length - 1 ? 1 : 0)
      if (dragons.length) {
        assert.ok(dragons[0].maxHp >= maximum * 1000)
        assert.equal(Math.ceil(1189 / (dragons[0].power - 125)), 10)
      }
    }
    assert.deepEqual(generateFinalDungeon(seed), result)
  }
  assert.throws(() => generateFinalDungeon(1, 0), /at least one floor/)
})

test('central spawn exclusion covers three tiles around the entire entrance footprint', () => {
  for (let x = 495; x <= 504; x++) {
    for (let y = 495; y <= 504; y++) {
      assert.equal(isNearFinalDungeon(x, y), x >= 496 && x <= 503 && y >= 496 && y <= 503)
    }
  }
  for (let seed = 0; seed < 100; seed++) {
    const chunk = generateChunk(15, 15, seed, { villages: [], dungeons: [] },
      { tileSet: new Set(), paths: [] }, buildNoise(seed))
    assert.ok(chunk.enemies.every(enemy => !isNearFinalDungeon(enemy.x, enemy.y)))
    assert.deepEqual(chunk.tiles[tileKey(499, 499)], { g: 'grass', m: ['final_dungeon_entrance'] })
    for (const [x, y] of [[499, 500], [500, 499], [500, 500]]) {
      assert.deepEqual(chunk.tiles[tileKey(x, y)], { g: 'grass' })
    }
  }
})
