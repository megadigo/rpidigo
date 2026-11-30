import type { NpcDefinition } from '../registry/types.ts'

export const npcs: NpcDefinition[] = [
  { id: 'villager_wanderer', displayName: 'Villager', baseType: 'villager', variant: 'wanderer', baseHp: 80, baseMp: 0, wanderRadius: 4, behaviorId: 'social_wander', spriteFrame: 'villager_wanderer.png' },
  { id: 'villager_gossiper', displayName: 'Gossiper', baseType: 'villager', variant: 'gossiper', baseHp: 80, baseMp: 0, wanderRadius: 3, behaviorId: 'gossip', spriteFrame: 'villager_gossiper.png' },
  { id: 'villager_fisherman', displayName: 'Fisherman', baseType: 'villager', variant: 'fisherman', baseHp: 80, baseMp: 0, wanderRadius: 2, behaviorId: 'fisherman', spriteFrame: 'villager_fisherman.png' },
  { id: 'villager_hunter', displayName: 'Hunter', baseType: 'villager', variant: 'hunter', baseHp: 80, baseMp: 0, wanderRadius: 6, behaviorId: 'hunter', spriteFrame: 'villager_hunter.png' },
  { id: 'merchant_standard', displayName: 'Merchant', baseType: 'merchant', variant: 'standard', baseHp: 80, baseMp: 0, wanderRadius: 1, behaviorId: 'vendor', spriteFrame: 'merchant_standard.png' },
  { id: 'guard_patrol', displayName: 'Guard', baseType: 'guard', variant: 'patrol', baseHp: 120, baseMp: 0, wanderRadius: 4, behaviorId: 'guard_route', spriteFrame: 'guard_patrol.png' },
  { id: 'healer_standard', displayName: 'Healer', baseType: 'healer', variant: 'standard', baseHp: 80, baseMp: 50, wanderRadius: 2, behaviorId: 'healer', spriteFrame: 'healer_standard.png' },
  { id: 'dog', displayName: 'Dog', baseType: 'dog', variant: 'standard', baseHp: 40, baseMp: 0, wanderRadius: 8, behaviorId: 'dog_follow', spriteFrame: 'dog.png' },
]