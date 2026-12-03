import { get, onValue, ref, runTransaction } from 'firebase/database'
import { db } from '../firebase.ts'
import type { EnemyInstance } from './types.ts'
import { FINAL_BOSS_ID } from './DungeonGen.ts'

export function watchWorldEnding(onEnding: () => void, onError: (error: Error) => void): () => void {
  return onValue(ref(db, `entities/enemies/${FINAL_BOSS_ID}/hp`), snapshot => {
    if (snapshot.exists() && Number(snapshot.val()) <= 0) onEnding()
  }, onError)
}

export async function damageFinalEnemy(id: string, damage: number): Promise<{ hp: number; killed: boolean } | null> {
  if (!Number.isFinite(damage) || damage <= 0) throw new Error('Enemy damage must be positive')
  const enemyRef = ref(db, `entities/enemies/${id}`)
  await get(enemyRef)
  const result = await runTransaction(enemyRef, (current: EnemyInstance | null) => {
    if (!current || current.hp <= 0) return undefined
    return { ...current, hp: Math.max(0, current.hp - damage) }
  }, { applyLocally: false })
  if (!result.committed) return null
  const enemy = result.snapshot.val() as EnemyInstance
  return { hp: enemy.hp, killed: enemy.hp <= 0 }
}
