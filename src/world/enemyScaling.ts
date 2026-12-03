import type { EnemyDefinition } from '../registry/types.ts'

export function enemyLevelAt(x: number, y: number): number {
  const distance = Math.max(Math.abs(x - 499.5), Math.abs(y - 499.5))
  const normalized = Math.max(0, Math.min(1, (distance - 0.5) / 499))
  return 1 + Math.floor(99 * (1 - normalized))
}

export function scaledEnemyStats(definition: EnemyDefinition, x: number, y: number): {
  level: number
  hp: number
  power: number
} {
  const level = enemyLevelAt(x, y)
  return {
    level,
    hp: Math.max(1, Math.round(definition.baseHp * (1 + 0.04 * (level - 1)))),
    power: Math.max(1, Math.round(definition.basePower * (1 + 0.02 * (level - 1)))),
  }
}
