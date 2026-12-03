/**
 * DungeonGen — BSP-based dungeon floor layout.
 * Called from ChunkGen when generating a chunk that contains a dungeon entrance POI.
 * Writes dungeon rooms to Firebase under `map/dungeon_{tx}_{ty}_floor_1` etc. separately.
 */
import type { TileData, EnemyInstance } from './types.ts'
import { mulberry32, seededRandInt, tileKey, rollEnemyInitialCarriedGold } from './utils.ts'
import { EnemyRegistry } from '../registry/registries.ts'
import { scaledEnemyStats } from './enemyScaling.ts'

/** Canonical dungeon room ID derived from the entrance tile's world coordinates. */
export function dungeonRoomId(tx: number, ty: number, floor: number): string {
  return `dungeon_${String(tx).padStart(4, '0')}_${String(ty).padStart(4, '0')}_floor_${floor}`
}

export function parseDungeonRoomId(roomId: string): { tx: number; ty: number; floor: number } | null {
  const m = /^dungeon_(\d{4})_(\d{4})_floor_(\d+)$/.exec(roomId)
  if (!m) return null
  return {
    tx: parseInt(m[1], 10),
    ty: parseInt(m[2], 10),
    floor: parseInt(m[3], 10),
  }
}

export const FINAL_BOSS_ID = 'enemy_0499_0499_final_boss'

export function isFinalDungeonRoom(roomId: string): boolean {
  const dungeon = parseDungeonRoomId(roomId)
  return dungeon !== null && dungeon.tx === 499 && dungeon.ty === 499
}

export interface DungeonFloor {
  room: string
  tiles: Map<string, TileData>
  enemies: EnemyInstance[]
}

export function generateDungeon(
  tx: number,
  ty: number,
  seed: number,
  floorCount = 2,
): DungeonFloor[] {
  const floors: DungeonFloor[] = []
  for (let f = 1; f <= floorCount; f++) {
    floors.push(generateFloor(tx, ty, seed, f, floorCount))
  }
  return floors
}

/**
 * Prepare the final dungeon without persisting it. The selected baseline seed
 * is returned so its normal-dungeon population can be reproduced exactly.
 */
export function generateFinalDungeon(seed: number, floorCount = 2): {
  baselineSeed: number
  floors: DungeonFloor[]
} {
  if (!Number.isInteger(floorCount) || floorCount < 1) throw new Error('Final dungeon must have at least one floor')
  const tx = 499
  const ty = 499
  for (let attempt = 0; attempt < 1000; attempt++) {
    const baselineSeed = seed + attempt
    const floors = generateDungeon(tx, ty, baselineSeed, floorCount)
    if (floors.some(floor => !floor.enemies.some(enemy => enemy.templateId !== 'dungeon_boss_strong'))) continue

    const maxNonBossHp = Math.max(...EnemyRegistry.getAll()
      .filter(def => def.id !== 'final_red_dragon')
      .map(def => scaledEnemyStats(def, tx, ty).hp * 5))
    if (!Number.isFinite(maxNonBossHp) || maxNonBossHp <= 0) {
      throw new Error('Cannot calculate final boss HP without enemy templates')
    }

    let hasCapacity = true
    for (const floor of floors) {
      const baseline = floor.enemies.filter(enemy => enemy.templateId !== 'dungeon_boss_strong')
      const blocked = new Set<string>()
      let up: string | null = null
      let down: string | null = null
      for (const [key, tile] of floor.tiles) {
        if (tile.g !== 'dungeon_stairs_up' && tile.g !== 'dungeon_stairs_down') continue
        if (tile.g === 'dungeon_stairs_up') up = key
        else down = key
        const [x, y] = key.split('_').map(Number)
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) blocked.add(tileKey(x + dx, y + dy))
      }
      if (!up || (floor !== floors[floors.length - 1] && !down)) {
        hasCapacity = false
        break
      }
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
      if (down && !reachable.has(down)) {
        hasCapacity = false
        break
      }
      const positions = [...floor.tiles.entries()]
        .filter(([key, tile]) => tile.g === 'dungeon_floor' && !tile.m?.length && !blocked.has(key) && reachable.has(key))
        .map(([key]) => {
          const [x, y] = key.split('_').map(Number)
          return { x, y }
        })
      const isLastFloor = floor === floors[floors.length - 1]
      if (positions.length < baseline.length * 3 + (isLastFloor ? 1 : 0)) {
        hasCapacity = false
        break
      }
      const rand = mulberry32(baselineSeed ^ (floors.indexOf(floor) + 1) ^ 0x4f1a1)
      for (let i = positions.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1))
        ;[positions[i], positions[j]] = [positions[j], positions[i]]
      }
      const expanded: EnemyInstance[] = []
      for (const original of baseline) {
        for (let copy = 0; copy < 3; copy++) {
          const pos = positions.pop()!
          expanded.push({
            ...original,
            id: `${original.id}_final_${copy}`,
            x: pos.x, y: pos.y, spawnX: pos.x, spawnY: pos.y,
            hp: original.maxHp * 5, maxHp: original.maxHp * 5, power: original.power * 5,
            memory: { ...original.memory },
          })
        }
      }
      if (isLastFloor) {
        const pos = positions.pop()!
        const boss = makeEnemy(FINAL_BOSS_ID, 'final_red_dragon', floor.room, pos.x, pos.y, tx, ty, rand)
        boss.hp = maxNonBossHp * 1000
        boss.maxHp = boss.hp
        // Level 100 with 5 endurance while leveling, then 100 endurance and
        // full shadow armor: 1189 HP and 125 defense. 120 damage kills in 10 hits.
        boss.power = 245
        expanded.push(boss)
      }
      floor.enemies = expanded
    }
    if (hasCapacity) return { baselineSeed, floors }
  }
  throw new Error('Could not generate final dungeon with sufficient enemy spawn capacity')
}

function generateFloor(
  tx: number,
  ty: number,
  seed: number,
  floorIndex: number,
  totalFloors: number,
): DungeonFloor {
  const room = dungeonRoomId(tx, ty, floorIndex)
  const rand = mulberry32(seed ^ (floorIndex * 0x9e3779b9))
  const tiles = new Map<string, TileData>()
  const enemies: EnemyInstance[] = []
  const SIZE = 40

  // Fill with walls (dungeon_floor as ground + dungeon_wall as middle)
  for (let x = 0; x < SIZE; x++)
    for (let y = 0; y < SIZE; y++)
      tiles.set(tileKey(x, y), { g: 'dungeon_floor', m: ['dungeon_wall'] })

  // BSP rooms
  interface Rect { x: number; y: number; w: number; h: number }
  const rooms: Rect[] = []

  function split(rect: Rect, depth: number) {
    if (depth === 0 || rect.w < 8 || rect.h < 8) {
      // Carve room
      const rx = rect.x + seededRandInt(rand, 1, 2)
      const ry = rect.y + seededRandInt(rand, 1, 2)
      const rw = seededRandInt(rand, 4, rect.w - 3)
      const rh = seededRandInt(rand, 4, rect.h - 3)
      for (let x = rx; x < rx + rw; x++)
        for (let y = ry; y < ry + rh; y++)
          tiles.set(tileKey(x, y), { g: 'dungeon_floor' })
      rooms.push({ x: rx, y: ry, w: rw, h: rh })
      return
    }
    const splitH = rand() > 0.5
    if (splitH && rect.h >= 8) {
      const splitY = rect.y + seededRandInt(rand, 4, rect.h - 4)
      split({ x: rect.x, y: rect.y, w: rect.w, h: splitY - rect.y }, depth - 1)
      split({ x: rect.x, y: splitY, w: rect.w, h: rect.y + rect.h - splitY }, depth - 1)
    } else if (rect.w >= 8) {
      const splitX = rect.x + seededRandInt(rand, 4, rect.w - 4)
      split({ x: rect.x, y: rect.y, w: splitX - rect.x, h: rect.h }, depth - 1)
      split({ x: splitX, y: rect.y, w: rect.x + rect.w - splitX, h: rect.h }, depth - 1)
    } else {
      split(rect, 0)
    }
  }

  split({ x: 0, y: 0, w: SIZE, h: SIZE }, 3)

  // Pre-compute stair tile positions so decorations and enemies never block them.
  // Protect each stair tile plus all 4 orthogonal neighbours and the spots where
  // r.x,r.y corner pillars land for the entrance/exit rooms.
  const protectedTiles = new Set<string>()
  const _protectAround = (sx: number, sy: number): void => {
    protectedTiles.add(tileKey(sx,     sy    ))
    protectedTiles.add(tileKey(sx + 1, sy    ))
    protectedTiles.add(tileKey(sx - 1, sy    ))
    protectedTiles.add(tileKey(sx,     sy + 1))
    protectedTiles.add(tileKey(sx,     sy - 1))
    protectedTiles.add(tileKey(sx - 1, sy - 1)) // matches r.x,r.y corner pillar
  }
  if (rooms.length >= 2) {
    const ent = rooms[0]
    const ext = rooms[rooms.length - 1]
    _protectAround(ent.x + 1, ent.y + 1)
    if (floorIndex < totalFloors) _protectAround(ext.x + 1, ext.y + 1)
  }

  // Connect rooms with corridors
  for (let i = 0; i < rooms.length - 1; i++) {
    const a = rooms[i]
    const b = rooms[i + 1]
    const ax = a.x + Math.floor(a.w / 2)
    const ay = a.y + Math.floor(a.h / 2)
    const bx = b.x + Math.floor(b.w / 2)
    const by = b.y + Math.floor(b.h / 2)
    // Horizontal corridor
    const minX = Math.min(ax, bx)
    const maxX = Math.max(ax, bx)
    for (let x = minX; x <= maxX; x++) tiles.set(tileKey(x, ay), { g: 'dungeon_floor' })
    // Vertical corridor
    const minY = Math.min(ay, by)
    const maxY = Math.max(ay, by)
    for (let y = minY; y <= maxY; y++) tiles.set(tileKey(bx, y), { g: 'dungeon_floor' })
    // Pillar at junction — also skip if it would land on a protected tile
    if (!protectedTiles.has(tileKey(bx, ay)))
      tiles.set(tileKey(bx, ay), { g: 'dungeon_floor', m: ['dungeon_pillar'] })
  }

  // Decorations and loot
  const floorMultiplier = 1 + (floorIndex - 1) * 0.5
  const isBossFloor = floorIndex === totalFloors
  for (const r of rooms) {
    // Scatter pillars
    if (rand() < 0.4 && !protectedTiles.has(tileKey(r.x, r.y))) tiles.set(tileKey(r.x, r.y), { g: 'dungeon_floor', m: ['dungeon_pillar'] })
    if (rand() < 0.2 && !protectedTiles.has(tileKey(r.x + 1, r.y + 1))) tiles.set(tileKey(r.x + 1, r.y + 1), { g: 'dungeon_floor', m: ['dungeon_pillar'] })
    // Chest in dead-end-ish rooms (small rooms)
    if (r.w <= 6 && r.h <= 6) {
      const cx = r.x + Math.floor(r.w / 2)
      const cy = r.y + Math.floor(r.h / 2)
      if (!protectedTiles.has(tileKey(cx, cy))) {
        const dItems: Array<{itemId: string; quantity: number}> = []
        if (rand() < 0.7) dItems.push({ itemId: 'health_potion', quantity: seededRandInt(rand, 1, 2) })
        if (rand() < 0.4) dItems.push({ itemId: 'mana_potion',   quantity: 1 })
        if (rand() < 0.5) dItems.push({ itemId: 'leather',       quantity: seededRandInt(rand, 1, 2) })
        tiles.set(tileKey(cx, cy), {
          g: 'dungeon_floor',
          m: ['dungeon_chest'],
          metadata: {
            gold: Math.floor(seededRandInt(rand, 20, 80) * floorMultiplier),
            items: dItems,
          },
        })
      }
    }

    // Enemies
    const spawnChance = floorIndex === 1 ? 0.06 : 0.10
    if (isBossFloor && r === rooms[rooms.length - 1]) {
      const ex = r.x + Math.floor(r.w / 2)
      const ey = r.y + Math.floor(r.h / 2)
      if (!protectedTiles.has(tileKey(ex, ey))) {
        enemies.push(makeEnemy(`enemy_${String(tx).padStart(4,'0')}_${String(ty).padStart(4,'0')}_f${floorIndex}_boss`, 'dungeon_boss_strong', room, ex, ey, tx, ty, rand))
      }
      const altarKey = tileKey(ex - 1, ey)
      if (!protectedTiles.has(altarKey)) tiles.set(altarKey, { g: 'dungeon_floor', m: ['dungeon_altar'] })
    } else if (rand() < spawnChance) {
      const ex = r.x + seededRandInt(rand, 1, r.w - 2)
      const ey = r.y + seededRandInt(rand, 1, r.h - 2)
      if (!protectedTiles.has(tileKey(ex, ey))) {
        const templateId = floorIndex === 1
          ? pickFloor1Enemy(rand)
          : pickFloor2Enemy(rand)
        enemies.push(makeEnemy(`enemy_${String(tx).padStart(4,'0')}_${String(ty).padStart(4,'0')}_f${floorIndex}_${ex}_${ey}`, templateId, room, ex, ey, tx, ty, rand))
      }
    }
  }

  // Stairs
  if (rooms.length >= 2) {
    const entrance = rooms[0]
    const exit = rooms[rooms.length - 1]
    tiles.set(tileKey(entrance.x + 1, entrance.y + 1), { g: 'dungeon_stairs_up' })
    if (floorIndex < totalFloors) {
      tiles.set(tileKey(exit.x + 1, exit.y + 1), { g: 'dungeon_stairs_down' })
    }
  }

  return { room, tiles, enemies }
}

function pickFloor1Enemy(rand: () => number): string {
  const table = ['skeleton_weak', 'slime_weak', 'slime_corrosive', 'zombie_weak', 'zombie_armoured'] as const
  return table[Math.floor(rand() * table.length)]
}

function pickFloor2Enemy(rand: () => number): string {
  const table = ['dark_knight_weak', 'dark_knight_elite', 'ghost_weak', 'ghost_enraged', 'necromancer_weak', 'necromancer_strong'] as const
  return table[Math.floor(rand() * table.length)]
}

function makeEnemy(
  id: string,
  templateId: string,
  room: string,
  x: number,
  y: number,
  tx: number,
  ty: number,
  rand: () => number,
): EnemyInstance {
  const def = EnemyRegistry.get(templateId)
  const { level, hp, power } = scaledEnemyStats(def, tx, ty)
  const carriedGold = rollEnemyInitialCarriedGold(def.lootTable, rand)

  return {
    id, templateId, baseType: def.baseType, variant: def.variant, level,
    hp, maxHp: hp, mp: def.baseMp, maxMp: def.baseMp, power,
    room, x, y,
    spawnRoom: room, spawnX: x, spawnY: y,
    state: 'idle',
    executingPlayerId: null,
    lastLogicAt: 0,
    behaviorId: def.behaviorScript,
    memory: {},
    carriedGold,
  }
}
