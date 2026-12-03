/**
 * Auth — registration and login using Firebase Realtime Database.
 * Passwords are stored as SHA-256 hashes (Web Crypto API).
 */
import { db } from '../firebase.ts'
import { ref, get, set, update, query, orderByChild, equalTo, onDisconnect, serverTimestamp, runTransaction } from 'firebase/database'
import type { PlayerInstance } from '../world/types.ts'
import { sha256, tileKey, chunkKey } from '../world/utils.ts'
import { ensureWorldReady } from '../world/WorldBootstrap.ts'
import { ensureChunk, exitRoom, setTile } from '../world/ChunkManager.ts'
import { CHUNK_SIZE } from '../world/ChunkGen.ts'
import { generateHouseRoom, houseRoomId } from '../world/HouseGen.ts'
import { applyDerivedCombatStats } from '../world/playerStats.ts'
import type { TileData } from '../world/types.ts'
import { getFirstQuestsByCategory } from '../data/quests.ts'
import { TileRegistry } from '../registry/registries.ts'
import { getTileEntryType, isTileRoomExit } from '../renderer/TilemapRenderer.ts'
import { isValidStartingPosition } from '../world/spawnBands.ts'
let _localPlayer: PlayerInstance | null = null

export function getLocalPlayer(): PlayerInstance {
  if (!_localPlayer) throw new Error('Not logged in')
  return _localPlayer
}

export function setLocalPlayer(p: PlayerInstance): void {
  _localPlayer = p
}

/** Register a new account. Throws if name already taken. */
export async function register(
  name: string,
  email: string,
  password: string,
  championId: string,
  onProgress: (message: string) => void = () => {},
): Promise<PlayerInstance> {
  onProgress('Connecting to the world...')
  const { seed } = await ensureWorldReady()

  const hash = await sha256(password)
  const id = `player_${Date.now()}_${Math.floor(Math.random() * 0xffff).toString(16)}`

  // Check name uniqueness
  const nameQ = query(ref(db, 'players'), orderByChild('name'), equalTo(name))
  const existing = await get(nameQ)
  if (existing.exists()) throw new Error('Name already taken.')

  const { x, y, housePos } = await findSpawnAndHouse(onProgress)

  // Build initial tutorial quests — first quest in each category
  const now = Date.now()
  const initialActive = getFirstQuestsByCategory()
  // Ensure acceptedAt is current (getFirstQuestsByCategory already sets it)
  void now  // suppress lint

  const player: PlayerInstance = {
    id, name, email,
    passwordHash: hash,
    championId,
    level: 1, xp: 0,
    hp: 100, maxHp: 100,
    mp: 50, maxMp: 50,
    stats: { strength: 5, agility: 5, intelligence: 5, endurance: 5 },
    statPoints: 0,
    power: 0, totalDefense: 0,
    gold: 0,
    inventory: [],
    equippedWeapon: null,
    equippedArmor: { helmet: null, chestplate: null, leggings: null, boots: null, gloves: null },
    room: '0', x, y,
    house: { room: '0', x: housePos.x, y: housePos.y },
    online: true,
    lastSeen: 0,
    progressCounters: {},
    quests: { active: initialActive },
  }
  applyDerivedCombatStats(player)

  // Generate and persist the personal house interior (workbench + storage chest)
  onProgress('Preparing your house...')
  const houseRoom = generateHouseRoom(housePos.x, housePos.y, seed, 'player_house')
  const roomTiles: Record<string, unknown> = {}
  for (const [k, t] of houseRoom.tiles) roomTiles[`map/${houseRoom.roomId}/${k}`] = t
  if (Object.keys(roomTiles).length) await update(ref(db), roomTiles)

  // Write player
  onProgress('Saving your character...')
  await set(ref(db, `players/${id}`), player)
  await set(ref(db, `houseOwners/${houseRoom.roomId}`), id)

  // Write presence
  await set(ref(db, `presence/0/players/${id}`), {
    x, y, name, level: 1,
    spriteFrame: `${championId}.png`,
    state: 'idle',
  })

  // Clean up presence on disconnect
  const presRef = ref(db, `presence/0/players/${id}`)
  onDisconnect(presRef).remove()
  onDisconnect(ref(db, `players/${id}/online`)).set(false)
  onDisconnect(ref(db, `players/${id}/lastSeen`)).set(serverTimestamp())

  _localPlayer = player
  return player
}

/** Login with existing credentials. Throws on invalid credentials. */
export async function login(name: string, password: string): Promise<PlayerInstance> {
  const hash = await sha256(password)
  const nameQ = query(ref(db, 'players'), orderByChild('name'), equalTo(name))
  const snap = await get(nameQ)
  if (!snap.exists()) throw new Error('Player not found.')

  let found: PlayerInstance | null = null
  snap.forEach(child => {
    const p = child.val() as PlayerInstance
    if (p.passwordHash === hash) found = p
  })
  if (!found) throw new Error('Incorrect password.')

  const player = found as PlayerInstance
  player.statPoints ??= 0
  player.progressCounters ??= {}
  player.quests ??= {}

  // Recompute power/defense from current stats + gear — keeps older records
  // (saved under the previous flat-power model) in sync with the formula.
  const prevPower = player.power
  const prevDef   = player.totalDefense
  applyDerivedCombatStats(player)

  await set(ref(db, `houseOwners/${houseRoomId(player.house.x, player.house.y)}`), player.id)

  // Mark online
  await set(ref(db, `players/${player.id}/online`), true)
  await set(ref(db, `presence/0/players/${player.id}`), {
    x: player.x, y: player.y,
    name: player.name, level: player.level,
    spriteFrame: `${player.championId}.png`,
    state: 'idle',
  })

  const presRef = ref(db, `presence/0/players/${player.id}`)
  onDisconnect(presRef).remove()
  onDisconnect(ref(db, `players/${player.id}/online`)).set(false)
  onDisconnect(ref(db, `players/${player.id}/lastSeen`)).set(serverTimestamp())

  if (player.power !== prevPower || player.totalDefense !== prevDef) {
    await update(ref(db), {
      [`players/${player.id}/power`]:        player.power,
      [`players/${player.id}/totalDefense`]: player.totalDefense,
      [`players/${player.id}/statPoints`]:   player.statPoints,
    })
  }

  _localPlayer = player
  return player
}

/** Log out the current player: mark offline, clear presence, and forget the session. */
export async function logout(): Promise<void> {
  const player = getLocalPlayer()
  await update(ref(db), {
    [`players/${player.id}/online`]:                   false,
    [`players/${player.id}/lastSeen`]:                 serverTimestamp(),
    [`presence/${player.room}/players/${player.id}`]:  null,
  })
  _localPlayer = null
}

async function findSpawnAndHouse(onProgress: (message: string) => void = () => {}): Promise<{ x: number; y: number; housePos: { x: number; y: number } }> {
  exitRoom()
  const edgeChunks = [0, 1, 2, 28, 29, 30]
  const edgeChunk = edgeChunks[Math.floor(Math.random() * edgeChunks.length)]
  const otherChunk = Math.floor(Math.random() * 31)
  const verticalEdge = Math.random() < 0.5
  const chunkX = verticalEdge ? edgeChunk : otherChunk
  const chunkY = verticalEdge ? otherChunk : edgeChunk
  onProgress('Loading your starting area...')
  await ensureChunk(chunkX, chunkY)
  const chunkRef = ref(db, `map/0/${chunkKey(chunkX, chunkY)}`)
  const snapshot = await get(chunkRef)
  const initialTiles = snapshot.val() as Record<string, TileData> | null
  if (!initialTiles) throw new Error('Starting area could not be loaded. Check your connection.')
  const candidates: { x: number; y: number }[] = []
  for (let x = chunkX * CHUNK_SIZE + 2; x < (chunkX + 1) * CHUNK_SIZE - 2; x++) {
    for (let y = chunkY * CHUNK_SIZE + 3; y < (chunkY + 1) * CHUNK_SIZE - 1; y++) {
      if (isValidStartingPosition(x, y)) candidates.push({ x, y })
    }
  }
  for (let index = candidates.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    ;[candidates[index], candidates[swapIndex]] = [candidates[swapIndex], candidates[index]]
  }
  const protectedTile = (tile: TileData | undefined): boolean => {
    if (!tile || tile.metadata || tile.t) return true
    const types = [tile.g, ...(tile.m ?? [])]
    if (types.some(type => getTileEntryType(type) !== null || isTileRoomExit(type) || type.includes('stairs'))) return true
    return (tile.m ?? []).some(type => {
      try { return !TileRegistry.get(type).spriteFrame.startsWith('World/Nature/') } catch { return true }
    })
  }
  onProgress('Creating a safe area for your character...')
  let spawn: { x: number; y: number } | null = null
  const result = await runTransaction(chunkRef, (current: Record<string, TileData> | null) => {
    const tiles = current ?? initialTiles
    spawn = null
    for (const candidate of candidates) {
      let protectedArea = false
      for (let offsetX = -2; offsetX <= 2; offsetX++) {
        for (let offsetY = -3; offsetY <= 1; offsetY++) {
          if (protectedTile(tiles[tileKey(candidate.x + offsetX, candidate.y + offsetY)])) protectedArea = true
        }
      }
      if (protectedArea) continue
      spawn = candidate
      const next = { ...tiles }
      for (let offsetX = -2; offsetX <= 2; offsetX++) {
        for (let offsetY = -3; offsetY <= 1; offsetY++) {
          next[tileKey(candidate.x + offsetX, candidate.y + offsetY)] = { g: 'grass' }
        }
      }
      next[tileKey(candidate.x, candidate.y - 2)] = { g: 'grass', m: ['player_house'] }
      next[tileKey(candidate.x + 1, candidate.y - 2)] = { g: 'grass', m: ['home_plaque'] }
      return next
    }
    return undefined
  }, { applyLocally: false })
  const position = spawn as { x: number; y: number } | null
  if (!result.committed || !position) throw new Error('This starting area is fully occupied by protected structures. No existing houses were changed.')
  for (const [key, tile] of Object.entries(result.snapshot.val() as Record<string, TileData>)) {
    const [x, y] = key.split('_').map(Number)
    setTile(x, y, tile)
  }
  return { ...position, housePos: { x: position.x, y: position.y - 2 } }
}
