/** Shared types for world generation and runtime. */

/**
 * Tile at a world position — layered model.
 *
 *  g  (GROUND, required) — terrain/floor; always rendered at depth 0.
 *  m  (MIDDLE, optional) — objects on the ground (trees, walls, furniture…);
 *                          rendered at depth 1; multiple objects allowed.
 *  t  (TOP, optional)    — cover rendered above the player (depth 20); used
 *                          for roof tiles that hide building interiors.
 *  metadata              — runtime mutable data (gold, opened, etc.).
 */
export interface TileData {
  g: string
  m?: string[]
  t?: string
  metadata?: {
    gold?: number
    /** Items stored in a chest / dropped as death loot. */
    items?: { itemId: string; quantity: number }[]
    /** True for chests created by a death-loot drop; removed when emptied. */
    dropped?: boolean
    /** True for personal storage chests — opens the StorageScene instead of looting. */
    storage?: boolean
    opened?: boolean
    regenAt?: number
    /** Remaining gather charges on a resource node. */
    charges?: number
    /** Original tile ID to restore when regenAt expires. */
    originalId?: string
    /** Layer the original tile was on (to know how to restore it). */
    originalLayer?: 'MIDDLE' | 'GROUND'
    /** Village name stored on street_sign / quest_board tiles. */
    villageName?: string
    /** Cardinal direction label for street signs ("North", "South", "East", "West"). */
    direction?: string
    /** List of notable building types in the village (stored on street_sign / quest_board). */
    buildings?: string[]
    /** Item ID for craftable furniture placed by the owner in their home. */
    decorativeItemId?: string
  }
}

export interface PoiEntry {
  id: string       // e.g. 'v_3_4' or 'd_3_4'
  x: number
  y: number
  sectorX: number
  sectorY: number
}

export interface PoiLayout {
  villages: PoiEntry[]
  dungeons: PoiEntry[]
}

export interface EnemyInstance {
  id: string
  templateId: string
  baseType: string
  variant: string
  level?: number
  hp: number
  maxHp: number
  mp: number
  maxMp: number
  power: number
  room: string
  x: number
  y: number
  spawnRoom: string
  spawnX: number
  spawnY: number
  state: string
  executingPlayerId: string | null
  lastLogicAt: number
  behaviorId: string
  memory: Record<string, unknown>
  carriedGold: number
}

export interface NpcInstance {
  id: string
  templateId: string
  baseType: string
  variant: string
  hp: number
  maxHp: number
  mp: number
  maxMp: number
  power: number
  room: string
  x: number
  y: number
  homeX: number
  homeY: number
  villageId: string
  zoneId: string
  state: string
  executingPlayerId: string | null
  lastLogicAt: number
  behaviorId: string
  memory: Record<string, unknown>
}

export interface ChunkData {
  tiles: Record<string, TileData>     // key = `${x}_${y}`
  enemies: EnemyInstance[]
  npcs: NpcInstance[]
}

/** Quest categories — one quest per category can be active at a time. */
export type QuestCategory = 'combat' | 'gathering' | 'exploration'

/** Static quest definition (lives in data/quests.ts). */
export interface QuestTemplate {
  id: string
  category: QuestCategory
  /** Ascending order within the category; determines progression sequence. */
  order: number
  title: string
  description: string
  objectives: QuestObjective[]
  rewardXp: number
  rewardGold?: number
}

/** A single measurable condition within a quest. */
export interface QuestObjective {
  /** Counter key path; use dot-notation for map sub-keys (e.g. 'killsByEnemyId.wolf'). */
  counterKey: string
  goal: number
  label: string
}

/** An accepted, in-progress quest stored on the player. Keyed by category in Firebase. */
export interface ActiveQuest {
  id: string
  category: QuestCategory
  title: string
  description: string
  objectives: QuestObjective[]
  rewardXp: number
  rewardGold?: number
  acceptedAt: number
}

export interface PlayerInstance {
  id: string
  name: string
  email: string
  passwordHash: string
  championId: string
  level: number
  xp: number
  hp: number
  lastEnemyDamageAt?: number
  lastEnemyDamageTemplateId?: string
  maxHp: number
  mp: number
  maxMp: number
  stats: { strength: number; agility: number; intelligence: number; endurance: number }
  /** Unspent stat points awaiting allocation in LevelUpScene. */
  statPoints: number
  power: number
  totalDefense: number
  gold: number
  inventory: { itemId: string; quantity: number; metadata: Record<string, unknown> }[]
  equippedWeapon: string | null
  equippedArmor: { helmet: string | null; chestplate: string | null; leggings: string | null; boots: string | null; gloves: string | null }
  room: string
  x: number
  y: number
  /** Overworld tile position saved when entering a room; used to restore position on re-login. */
  returnX?: number
  returnY?: number
  homeTravelReturn?: { room: string; x: number; y: number; returnX: number; returnY: number } | null
  house: { room: string; x: number; y: number }
  houseMessage?: string
  /** Location of this player's death-drop loot chest, if not yet retrieved. Drives the on-screen direction arrow. */
  lastDeathLoot?: { room: string; x: number; y: number } | null
  online: boolean
  lastSeen: number
  /** Cumulative gameplay counters used to track quest progress. */
  progressCounters: {
    enemiesKilledTotal?: number
    killsByEnemyId?: Record<string, number>
    houseEntered?: number
    housesVisited?: number
    dungeonsVisited?: number
    villagesVisited?: number
    chatMessagesSent?: number
    craftsDone?: number
    craftedByItemId?: Record<string, number>
    goldCollectedTotal?: number
    collectedByItemId?: Record<string, number>
    deaths?: number
    distanceTraveled?: number
  }
  /** Player-run vendor stall. Listings are sold from house storage; proceeds accumulate in till. */
  vendor?: {
    listings: Record<string, { itemId: string; quantity: number; price: number }>
    till: number
  }
  /** Per-player quest state. */
  quests: {
    active?: Record<string, ActiveQuest>
    completed?: Record<string, { completedAt: number }>
  }
}
