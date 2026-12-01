export interface DropEntry {
  itemId: string
  min: number
  max: number
  chance: number   // 0–1
}

export interface TileDefinition {
  id: string
  passable: boolean
  speedMod: number            // 1.0 = normal, 0.5 = slow, 0 = blocked
  destructible: boolean
  gatherAction?: 'chop' | 'mine' | 'cut' | 'pick'
  dropTable?: DropEntry[]
  becomesOnGather?: string    // tile id after gathering
  regenSeconds?: number
  gatherCharges?: number      // how many E-presses to deplete (default 1)
  spriteFrame: string         // frame name in tileset sprite sheet
  ambientSound?: string
}

export interface EnemyDefinition {
  id: string            // format: '{baseType}_{variant}'  e.g. 'wolf_aggressive'
  baseType: string      // species name  e.g. 'wolf'
  variant: string       // profile label e.g. 'weak', 'aggressive', 'boss'
  displayName: string
  baseHp: number
  basePower: number
  baseMp: number
  aggroRange: number
  speed: 'slow' | 'normal' | 'fast'
  levelRange: [number, number]
  lootTable: DropEntry[]
  behaviorScript: string
  spriteFrame: string         // filename in public/assets/sprites/Enemies/
  frameSize?: number          // sprite frame width/height in px; defaults to 16
  special?: string[]
  stealGold?: [number, number]
}

export interface NpcDefinition {
  id: string
  displayName: string
  baseType: string
  variant: string
  baseHp: number
  baseMp: number
  wanderRadius: number
  behaviorId: string
  spriteFrame: string
}

export interface ZoneDefinition {
  id: string
  elevationRange: [number, number]
  moistureRange: [number, number]
  tileProbabilities: Record<string, number>
  spawnTable: { id: string; weight: number; levelRange?: [number, number] }[]
  ambientSound: string
  musicTrack: string
}

export interface ItemDefinition {
  id: string
  name: string
  stackable: boolean
  maxStack: number
  spriteFrame: string
  category: 'material' | 'weapon' | 'armor' | 'consumable' | 'tool' | 'key' | 'furniture'
}

export interface WeaponDefinition extends ItemDefinition {
  power: number
  weaponType: 'melee' | 'ranged' | 'magic'
  levelRequired: number
  specialEffect?: string
  mpCostPerSwing?: number
  animFrame: string
  // Projectile and elemental stats (Step 20)
  projectileSpeed?: number   // pixels/second; default 150 for ranged, 120 for magic
  projectileRange?: number   // tiles; default 8
  projectileSprite?: string  // key under Projectiles/ (e.g. 'arrow', 'fire_ball')
  element?: 'fire' | 'water' | 'earth' | 'air'
  statusEffect?: { type: 'burn' | 'slow' | 'stagger' | 'chain'; durationMs: number; value: number }
  cooldownMs?: number        // weapon-specific attack cooldown override (ms); default 500
}

export interface ArmorDefinition extends ItemDefinition {
  armorSlot: 'helmet' | 'chestplate' | 'leggings' | 'boots' | 'gloves'
  defense: number
  levelRequired: number
  specialEffect?: string
  agilityMod?: number
}

export interface ShopStockEntry {
  itemId: string
  baseBuyPrice: number
  sellMultiplier: number
  maxQuantity: number     // -1 = unlimited
}

export interface RecipeDefinition {
  id: string
  produces: string
  quantity: number
  requires: { itemId: string; qty: number }[]
  station: 'workbench' | 'workshop' | 'dungeon_altar'
  levelRequired: number
}
