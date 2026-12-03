import type { EnemyDefinition } from '../registry/types'
const patrolOnly = 'patrol_only'
const patrolFlee = 'patrol_flee'
const patrolPack = 'patrol_pack'
const patrolAggressive = 'patrol_aggressive'
const patrolPersistent = 'patrol_persistent'
const patrolSentry = 'patrol_sentry'
const patrolPerimeter = 'patrol_perimeter'
const patrolCrossroads = 'patrol_crossroads'
const patrolRoaming = 'patrol_roaming'
const ambusher = 'behavior_ambusher'
const guardian = 'behavior_guardian'
const berserker = 'behavior_berserker'
const coward = 'behavior_coward'
const skirmisher = 'behavior_skirmisher'
const circler = 'behavior_circler'
const stalker = 'behavior_stalker'
const charger = 'behavior_charger'
const duelist = 'behavior_duelist'
const opportunist = 'behavior_opportunist'

// ─── Behavior key:
//
//  patrol_only       — territorial, never chases; attacks only when adjacent
//  patrol_chase      — standard: patrol → aggro → chase → attack
//  patrol_flee       — coward: runs away, attacks only when cornered
//  patrol_pack       — passive until hit; then fights back aggressively
//  patrol_aggressive — relentless: wide aggro, tracks last known pos, 3× de-aggro range
//  patrol_persistent — slow to notice (½ aggro_range), but never fully de-aggros (undead)

export const enemies: EnemyDefinition[] = [
  // ── Vermin (Plains / Village / Cellars) ──────────────────────────────────
  {
    // Skittish vermin — runs on sight, bites only when cornered
    id: 'rat_weak', baseType: 'rat', variant: 'weak', displayName: 'Rat',
    baseHp: 12, basePower: 2, baseMp: 0, aggroRange: 4, speed: 'fast',
    levelRange: [1, 2], lootTable: [{ itemId: 'gold_coin', min: 1, max: 3, chance: 0.25 }],
    behaviorScript: patrolFlee, spriteFrame: 'rat.png',
  },
  {
    // Bold pack rat — ignores lone players, retaliates hard when hit
    id: 'rat_strong', baseType: 'rat', variant: 'strong', displayName: 'Giant Rat',
    baseHp: 22, basePower: 4, baseMp: 0, aggroRange: 5, speed: 'fast',
    levelRange: [2, 4], lootTable: [{ itemId: 'gold_coin', min: 2, max: 5, chance: 0.35 }, { itemId: 'leather', min: 1, max: 1, chance: 0.15 }],
    behaviorScript: patrolPack, spriteFrame: 'rat.png',
  },

  // ── River / Coast ─────────────────────────────────────────────────────────
  {
    // Shore crab — short back-and-forth patrol near its territory
    id: 'crab_weak', baseType: 'crab', variant: 'weak', displayName: 'Crab',
    baseHp: 35, basePower: 5, baseMp: 0, aggroRange: 4, speed: 'normal',
    levelRange: [1, 4], lootTable: [{ itemId: 'leather', min: 1, max: 1, chance: 0.5 }],
    behaviorScript: patrolSentry, spriteFrame: 'crab.png',
  },
  {
    // Snapping crab — circles prey, pinches, then backs off
    id: 'crab_strong', baseType: 'crab', variant: 'strong', displayName: 'Snapping Crab',
    baseHp: 60, basePower: 8, baseMp: 0, aggroRange: 6, speed: 'normal',
    levelRange: [4, 8], lootTable: [{ itemId: 'leather', min: 1, max: 2, chance: 0.7 }, { itemId: 'stone', min: 1, max: 2, chance: 0.3 }],
    behaviorScript: circler, spriteFrame: 'crab.png',
  },

  // ── Plains ────────────────────────────────────────────────────────────────
  {
    // Lone wolf — roams nearby hunting grounds and engages intruders
    id: 'wolf_weak', baseType: 'wolf', variant: 'weak', displayName: 'Wolf',
    baseHp: 30, basePower: 4, baseMp: 0, aggroRange: 5, speed: 'normal',
    levelRange: [1, 3], lootTable: [{ itemId: 'leather', min: 1, max: 2, chance: 0.7 }],
    behaviorScript: patrolRoaming, spriteFrame: 'wolf.png',
  },
  {
    // Apex predator — shadows prey before closing in
    id: 'wolf_strong', baseType: 'wolf', variant: 'strong', displayName: 'Dire Wolf',
    baseHp: 55, basePower: 8, baseMp: 0, aggroRange: 6, speed: 'fast',
    levelRange: [3, 7], lootTable: [{ itemId: 'leather', min: 1, max: 3, chance: 0.9 }],
    behaviorScript: stalker, spriteFrame: 'wolf.png',
  },
  {
    // Opportunistic bandit — picks weaker targets and avoids stronger replacements
    id: 'bandit_weak', baseType: 'bandit', variant: 'weak', displayName: 'Bandit',
    baseHp: 40, basePower: 5, baseMp: 0, aggroRange: 6, speed: 'normal',
    levelRange: [2, 5],
    lootTable: [{ itemId: 'gold_coin', min: 5, max: 15, chance: 0.9 }, { itemId: 'wood', min: 1, max: 2, chance: 0.3 }],
    behaviorScript: opportunist, spriteFrame: 'bandit_weak.png',
    stealGold: [2, 8],
  },
  {
    // Trained captain — measured strikes with wind-up and recovery
    id: 'bandit_strong', baseType: 'bandit', variant: 'strong', displayName: 'Bandit Captain',
    baseHp: 80, basePower: 10, baseMp: 0, aggroRange: 7, speed: 'normal',
    levelRange: [5, 10],
    lootTable: [{ itemId: 'gold_coin', min: 15, max: 35, chance: 1 }, { itemId: 'iron_ore', min: 1, max: 2, chance: 0.2 }],
    behaviorScript: duelist, spriteFrame: 'bandit_strong.png',
    stealGold: [5, 20],
  },

  // ── Forest ────────────────────────────────────────────────────────────────
  {
    // Fragile spider — engages nearby prey but retreats when wounded
    id: 'giant_spider_weak', baseType: 'giant_spider', variant: 'weak', displayName: 'Giant Spider',
    baseHp: 35, basePower: 5, baseMp: 0, aggroRange: 5, speed: 'normal',
    levelRange: [2, 6], lootTable: [],
    behaviorScript: coward, spriteFrame: 'giant_spider.png',
  },
  {
    // Venomous spider — lurks near its nest and ambushes passing prey
    id: 'giant_spider_venomous', baseType: 'giant_spider', variant: 'venomous', displayName: 'Venomous Spider',
    baseHp: 50, basePower: 7, baseMp: 0, aggroRange: 6, speed: 'fast',
    levelRange: [5, 9], lootTable: [],
    behaviorScript: ambusher, spriteFrame: 'giant_spider.png',
    special: ['poison'],
  },
  {
    // Scout — checks four routes through its home position
    id: 'goblin_scout_weak', baseType: 'goblin_scout', variant: 'weak', displayName: 'Goblin Scout',
    baseHp: 28, basePower: 4, baseMp: 0, aggroRange: 7, speed: 'fast',
    levelRange: [1, 4], lootTable: [{ itemId: 'gold_coin', min: 2, max: 8, chance: 0.8 }],
    behaviorScript: patrolCrossroads, spriteFrame: 'goblin_scout_weak.png',
  },
  {
    // Hardened scout — steals gold on a hit, then briefly retreats
    id: 'goblin_scout_strong', baseType: 'goblin_scout', variant: 'strong', displayName: 'Goblin Raider',
    baseHp: 44, basePower: 7, baseMp: 0, aggroRange: 8, speed: 'fast',
    levelRange: [4, 8], lootTable: [{ itemId: 'gold_coin', min: 8, max: 18, chance: 0.9 }],
    behaviorScript: skirmisher, spriteFrame: 'goblin_scout_weak.png',
    stealGold: [6, 18],
  },
  {
    // Ancient guardian — defends its grove and returns when intruders leave
    id: 'treant_strong', baseType: 'treant', variant: 'strong', displayName: 'Treant',
    baseHp: 120, basePower: 12, baseMp: 0, aggroRange: 3, speed: 'slow',
    levelRange: [7, 12], lootTable: [{ itemId: 'wood', min: 4, max: 8, chance: 1 }],
    behaviorScript: guardian, spriteFrame: 'treant.png',
    special: ['ignores_walls'],
  },

  // ── River ─────────────────────────────────────────────────────────────────
  {
    // Territorial troll — patrols the perimeter of its home area
    id: 'river_troll_weak', baseType: 'river_troll', variant: 'weak', displayName: 'River Troll',
    baseHp: 60, basePower: 7, baseMp: 0, aggroRange: 4, speed: 'slow',
    levelRange: [3, 7], lootTable: [{ itemId: 'stone', min: 1, max: 3, chance: 0.7 }],
    behaviorScript: patrolPerimeter, spriteFrame: 'river_troll.png',
  },
  {
    // Cave troll — expands pursuit when low HP triggers its rage
    id: 'river_troll_strong', baseType: 'river_troll', variant: 'strong', displayName: 'Cave Troll',
    baseHp: 100, basePower: 13, baseMp: 0, aggroRange: 5, speed: 'slow',
    levelRange: [6, 11], lootTable: [{ itemId: 'stone', min: 2, max: 5, chance: 0.9 }, { itemId: 'iron_ore', min: 1, max: 2, chance: 0.3 }],
    behaviorScript: berserker, spriteFrame: 'river_troll.png',
  },
  {
    // Water spirit — retreats when wounded and re-engages when recovered
    id: 'water_spirit_weak', baseType: 'water_spirit', variant: 'weak', displayName: 'Water Spirit',
    baseHp: 40, basePower: 6, baseMp: 30, aggroRange: 6, speed: 'normal',
    levelRange: [3, 7], lootTable: [{ itemId: 'gold_coin', min: 5, max: 12, chance: 0.6 }],
    behaviorScript: coward, spriteFrame: 'water_spirit.png',
  },
  {
    // Enraged spirit — circles targets before striking
    id: 'water_spirit_enraged', baseType: 'water_spirit', variant: 'enraged', displayName: 'Enraged Spirit',
    baseHp: 65, basePower: 11, baseMp: 50, aggroRange: 8, speed: 'fast',
    levelRange: [7, 12], lootTable: [{ itemId: 'gold_coin', min: 10, max: 25, chance: 0.8 }],
    behaviorScript: circler, spriteFrame: 'water_spirit.png',
    special: ['area'],
  },

  // ── Desert ────────────────────────────────────────────────────────────────
  {
    // Defensive scorpion — short sentry route around its burrow
    id: 'scorpion_weak', baseType: 'scorpion', variant: 'weak', displayName: 'Scorpion',
    baseHp: 30, basePower: 5, baseMp: 0, aggroRange: 4, speed: 'normal',
    levelRange: [2, 5], lootTable: [{ itemId: 'leather', min: 1, max: 1, chance: 0.6 }],
    behaviorScript: patrolSentry, spriteFrame: 'scorpion.png',
    special: ['poison'],
  },
  {
    // Large hunter — shadows prey before moving in to strike
    id: 'scorpion_giant', baseType: 'scorpion', variant: 'giant', displayName: 'Giant Scorpion',
    baseHp: 85, basePower: 11, baseMp: 0, aggroRange: 5, speed: 'normal',
    levelRange: [5, 9], lootTable: [{ itemId: 'iron_ore', min: 1, max: 2, chance: 0.4 }, { itemId: 'leather', min: 1, max: 3, chance: 1 }],
    behaviorScript: stalker, spriteFrame: 'scorpion.png',
    special: ['poison'],
  },
  {
    // Burrower — waits near its tunnel and ambushes nearby prey
    id: 'sand_worm_weak', baseType: 'sand_worm', variant: 'weak', displayName: 'Sand Worm',
    baseHp: 45, basePower: 6, baseMp: 0, aggroRange: 4, speed: 'slow',
    levelRange: [3, 7], lootTable: [{ itemId: 'stone', min: 1, max: 3, chance: 0.8 }],
    behaviorScript: ambusher, spriteFrame: 'sand_worm.png',
  },
  {
    // Undead — slow to notice but relentlessly follows last known player position
    id: 'mummy_weak', baseType: 'mummy', variant: 'weak', displayName: 'Mummy',
    baseHp: 55, basePower: 7, baseMp: 0, aggroRange: 5, speed: 'slow',
    levelRange: [3, 7], lootTable: [{ itemId: 'gold_coin', min: 3, max: 10, chance: 0.7 }],
    behaviorScript: patrolPersistent, spriteFrame: 'mummy.png',
  },
  {
    // Desert raider — winds up then commits to a charge at a saved target position
    id: 'desert_bandit_strong', baseType: 'desert_bandit', variant: 'strong', displayName: 'Desert Raider',
    baseHp: 90, basePower: 11, baseMp: 0, aggroRange: 7, speed: 'fast',
    levelRange: [6, 11], lootTable: [{ itemId: 'gold_coin', min: 20, max: 40, chance: 1 }],
    behaviorScript: charger, spriteFrame: 'desert_bandit.png',
    stealGold: [8, 25],
  },

  // ── Village outskirts ─────────────────────────────────────────────────────
  {
    // Pure coward — runs away; attacks only if cornered (gold thief)
    id: 'thief_weak', baseType: 'thief', variant: 'weak', displayName: 'Thief',
    baseHp: 25, basePower: 4, baseMp: 0, aggroRange: 5, speed: 'fast',
    levelRange: [1, 4], lootTable: [{ itemId: 'gold_coin', min: 3, max: 10, chance: 0.9 }],
    behaviorScript: patrolFlee, spriteFrame: 'thief.png',
    stealGold: [3, 12],
  },
  {
    // Dark mage — strikes nearby opponents and briefly retreats
    id: 'dark_mage_weak', baseType: 'dark_mage', variant: 'weak', displayName: 'Dark Mage',
    baseHp: 35, basePower: 8, baseMp: 40, aggroRange: 8, speed: 'normal',
    levelRange: [3, 6], lootTable: [{ itemId: 'gold_coin', min: 8, max: 18, chance: 0.8 }],
    behaviorScript: skirmisher, spriteFrame: 'dark_mage_weak.png',
  },
  {
    // Powerful warlock — defends its territory and returns when intruders leave
    id: 'dark_mage_strong', baseType: 'dark_mage', variant: 'strong', displayName: 'Warlock',
    baseHp: 65, basePower: 13, baseMp: 80, aggroRange: 9, speed: 'normal',
    levelRange: [7, 12], lootTable: [{ itemId: 'gold_coin', min: 15, max: 35, chance: 1 }],
    behaviorScript: guardian, spriteFrame: 'dark_mage_strong.png',
    special: ['area'],
  },

  // ── Dungeon floor 1 ───────────────────────────────────────────────────────
  {
    // Skeleton — follows four guard routes through its home position
    id: 'skeleton_weak', baseType: 'skeleton', variant: 'weak', displayName: 'Skeleton',
    baseHp: 35, basePower: 5, baseMp: 0, aggroRange: 6, speed: 'normal',
    levelRange: [1, 5], lootTable: [{ itemId: 'gold_coin', min: 2, max: 8, chance: 0.7 }, { itemId: 'stone', min: 1, max: 2, chance: 0.3 }],
    behaviorScript: patrolCrossroads, spriteFrame: 'skeleton.png',
  },
  {
    // Dumb blob — oozes slowly, attacks only when touched
    id: 'slime_weak', baseType: 'slime', variant: 'weak', displayName: 'Slime',
    baseHp: 25, basePower: 3, baseMp: 0, aggroRange: 4, speed: 'slow',
    levelRange: [1, 4], lootTable: [],
    behaviorScript: patrolOnly, spriteFrame: 'slime_weak.png',
  },
  {
    // Corrosive slime — oozes between local waypoints and pursues nearby prey
    id: 'slime_corrosive', baseType: 'slime', variant: 'corrosive', displayName: 'Corrosive Slime',
    baseHp: 40, basePower: 6, baseMp: 0, aggroRange: 4, speed: 'slow',
    levelRange: [3, 7], lootTable: [],
    behaviorScript: patrolRoaming, spriteFrame: 'slime_corrosive.png',
    special: ['poison'],
  },
  {
    // Classic zombie — short detection range, relentlessly shambles after prey
    id: 'zombie_weak', baseType: 'zombie', variant: 'weak', displayName: 'Zombie',
    baseHp: 45, basePower: 5, baseMp: 0, aggroRange: 5, speed: 'slow',
    levelRange: [2, 6], lootTable: [{ itemId: 'gold_coin', min: 1, max: 5, chance: 0.5 }],
    behaviorScript: patrolPersistent, spriteFrame: 'zombie.png',
  },
  {
    // Armoured zombie — holds its assigned guard area
    id: 'zombie_armoured', baseType: 'zombie', variant: 'armoured', displayName: 'Armoured Zombie',
    baseHp: 75, basePower: 8, baseMp: 0, aggroRange: 5, speed: 'slow',
    levelRange: [4, 8], lootTable: [{ itemId: 'iron_ore', min: 1, max: 2, chance: 0.3 }, { itemId: 'gold_coin', min: 5, max: 12, chance: 0.8 }],
    behaviorScript: guardian, spriteFrame: 'zombie.png',
  },

  // ── Dungeon floor 2+ ──────────────────────────────────────────────────────
  {
    // Trained soldier — patrols a square perimeter and intercepts intruders
    id: 'dark_knight_weak', baseType: 'dark_knight', variant: 'weak', displayName: 'Dark Knight',
    baseHp: 80, basePower: 11, baseMp: 0, aggroRange: 6, speed: 'normal',
    levelRange: [5, 9], lootTable: [{ itemId: 'iron_ore', min: 2, max: 4, chance: 0.6 }, { itemId: 'gold_coin', min: 10, max: 25, chance: 1 }],
    behaviorScript: patrolPerimeter, spriteFrame: 'dark_knight_weak.png',
  },
  {
    // Death knight — deliberate wind-up strikes followed by recovery
    id: 'dark_knight_elite', baseType: 'dark_knight', variant: 'elite', displayName: 'Death Knight',
    baseHp: 130, basePower: 17, baseMp: 0, aggroRange: 7, speed: 'normal',
    levelRange: [8, 14], lootTable: [{ itemId: 'iron_ore', min: 3, max: 6, chance: 0.8 }, { itemId: 'gold_coin', min: 20, max: 50, chance: 1 }],
    behaviorScript: duelist, spriteFrame: 'dark_knight_elite.png',
  },
  {
    // Haunter — shadows nearby players before closing in
    id: 'ghost_weak', baseType: 'ghost', variant: 'weak', displayName: 'Ghost',
    baseHp: 50, basePower: 9, baseMp: 30, aggroRange: 7, speed: 'normal',
    levelRange: [4, 8], lootTable: [{ itemId: 'gold_coin', min: 8, max: 18, chance: 0.7 }],
    behaviorScript: stalker, spriteFrame: 'ghost.png',
    special: ['ignores_walls'],
  },
  {
    // Wraith — fully enraged, aggressive, passes through walls
    id: 'ghost_enraged', baseType: 'ghost', variant: 'enraged', displayName: 'Wraith',
    baseHp: 80, basePower: 14, baseMp: 60, aggroRange: 9, speed: 'fast',
    levelRange: [8, 13], lootTable: [{ itemId: 'gold_coin', min: 15, max: 35, chance: 0.9 }],
    behaviorScript: patrolAggressive, spriteFrame: 'ghost.png',
    special: ['ignores_walls'],
  },
  {
    // Necromancer — retreats at low HP rather than fighting to the death
    id: 'necromancer_weak', baseType: 'necromancer', variant: 'weak', displayName: 'Necromancer',
    baseHp: 55, basePower: 10, baseMp: 70, aggroRange: 8, speed: 'normal',
    levelRange: [6, 10], lootTable: [{ itemId: 'gold_coin', min: 12, max: 28, chance: 1 }],
    behaviorScript: coward, spriteFrame: 'necromancer.png',
    special: ['summons_skeletons'],
  },
  {
    // Arch necromancer — guards its lair with a wide territorial radius
    id: 'necromancer_strong', baseType: 'necromancer', variant: 'strong', displayName: 'Arch Necromancer',
    baseHp: 95, basePower: 16, baseMp: 120, aggroRange: 9, speed: 'normal',
    levelRange: [10, 16], lootTable: [{ itemId: 'gold_coin', min: 25, max: 60, chance: 1 }, { itemId: 'iron_ore', min: 2, max: 4, chance: 0.5 }],
    behaviorScript: guardian, spriteFrame: 'necromancer.png',
    special: ['summons_skeletons', 'area'],
  },

  // ── Dungeon boss ──────────────────────────────────────────────────────────
  {
    // Dragon Lord — aggressive pursuit becomes wider below 40% HP
    id: 'dungeon_boss_strong', baseType: 'dungeon_boss', variant: 'strong', displayName: 'Dragon Lord',
    baseHp: 400, basePower: 27, baseMp: 150, aggroRange: 12, speed: 'normal',
    levelRange: [10, 20],
    lootTable: [
      { itemId: 'gold_coin', min: 100, max: 300, chance: 1 },
      { itemId: 'iron_ore',  min: 5,   max: 10,  chance: 1 },
    ],
    behaviorScript: berserker, spriteFrame: 'dungeon_boss_strong.png', frameSize: 32,
    special: ['area', 'ignores_walls'],
  },
  {
    id: 'final_red_dragon', baseType: 'dungeon_boss', variant: 'final', displayName: 'Digon the Dragon',
    baseHp: 400, basePower: 27, baseMp: 150, aggroRange: 12, speed: 'normal',
    levelRange: [100, 100],
    lootTable: [
      { itemId: 'gold_coin', min: 100, max: 300, chance: 1 },
      { itemId: 'iron_ore', min: 5, max: 10, chance: 1 },
    ],
    behaviorScript: berserker, spriteFrame: 'red_dragon.png', frameSize: 88,
    special: ['area', 'ignores_walls'],
  },
]
