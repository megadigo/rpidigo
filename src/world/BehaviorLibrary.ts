import { get, onValue, ref, runTransaction } from 'firebase/database'
import { db } from '../firebase.ts'
import { defaultBehaviors } from '../data/behaviors.ts'
import type { BehaviorCatalog, BehaviorDefinition, BehaviorKind } from '../data/behaviors.ts'

let catalog: BehaviorCatalog = { enemies: {}, npcs: {} }
let initialization: Promise<void> | null = null

export function initializeBehaviorLibrary(): Promise<void> {
  if (initialization) return initialization
  initialization = (async () => {
    const path = ref(db, 'config/behaviors')
    const initial = (await get(path)).val() ?? {}
    const result = await runTransaction(path, current => {
      const saved = current ?? initial
      return {
        ...saved,
        enemies: { ...defaultBehaviors.enemies, ...(saved.enemies ?? {}) },
        npcs: { ...defaultBehaviors.npcs, ...(saved.npcs ?? {}) },
      }
    }, { applyLocally: false })
    if (!result.committed) throw new Error('Behavior library could not be initialized.')
    catalog = result.snapshot.val()
    onValue(path, snapshot => { catalog = snapshot.val() ?? { enemies: {}, npcs: {} } })
  })().catch(error => { initialization = null; throw error })
  return initialization
}

export function getBehaviors(kind: BehaviorKind): Record<string, BehaviorDefinition> {
  return catalog[kind] ?? {}
}

export function getBehaviorSource(kind: BehaviorKind, id: string): string | null {
  const source = getBehaviors(kind)[id]?.source
  return typeof source === 'string' && source.trim() ? source : null
}