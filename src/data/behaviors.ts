import patrolOnly from '../scripts/enemies/patrol_only.py?raw'
import patrolChase from '../scripts/enemies/patrol_chase.py?raw'
import patrolFlee from '../scripts/enemies/patrol_flee.py?raw'
import patrolPack from '../scripts/enemies/patrol_pack.py?raw'
import patrolAggressive from '../scripts/enemies/patrol_aggressive.py?raw'
import patrolPersistent from '../scripts/enemies/patrol_persistent.py?raw'
import patrolSentry from '../scripts/enemies/patrol_sentry.py?raw'
import patrolPerimeter from '../scripts/enemies/patrol_perimeter.py?raw'
import patrolCrossroads from '../scripts/enemies/patrol_crossroads.py?raw'
import patrolRoaming from '../scripts/enemies/patrol_roaming.py?raw'
import ambusher from '../scripts/enemies/behavior_ambusher.py?raw'
import guardian from '../scripts/enemies/behavior_guardian.py?raw'
import berserker from '../scripts/enemies/behavior_berserker.py?raw'
import coward from '../scripts/enemies/behavior_coward.py?raw'
import skirmisher from '../scripts/enemies/behavior_skirmisher.py?raw'
import circler from '../scripts/enemies/behavior_circler.py?raw'
import stalker from '../scripts/enemies/behavior_stalker.py?raw'
import charger from '../scripts/enemies/behavior_charger.py?raw'
import duelist from '../scripts/enemies/behavior_duelist.py?raw'
import opportunist from '../scripts/enemies/behavior_opportunist.py?raw'
import wander from '../scripts/npcs/wander.py?raw'
import dogFollow from '../scripts/npcs/dog_follow.py?raw'
import stationary from '../scripts/npcs/stationary.py?raw'
import greeter from '../scripts/npcs/greeter.py?raw'
import gossip from '../scripts/npcs/gossip.py?raw'
import vendor from '../scripts/npcs/vendor.py?raw'
import healer from '../scripts/npcs/healer.py?raw'
import guardRoute from '../scripts/npcs/guard_route.py?raw'
import hunter from '../scripts/npcs/hunter.py?raw'
import fisherman from '../scripts/npcs/fisherman.py?raw'
import socialWander from '../scripts/npcs/social_wander.py?raw'
import escort from '../scripts/npcs/escort.py?raw'

export interface BehaviorDefinition { name: string; source: string }
export type BehaviorKind = 'enemies' | 'npcs'
export type BehaviorCatalog = Record<BehaviorKind, Record<string, BehaviorDefinition>>

export const defaultBehaviors: BehaviorCatalog = {
  enemies: {
    patrol_only: { name: 'Territorial patrol', source: patrolOnly },
    patrol_chase: { name: 'Patrol and chase', source: patrolChase },
    patrol_flee: { name: 'Flee from players', source: patrolFlee },
    patrol_pack: { name: 'Retaliate when attacked', source: patrolPack },
    patrol_aggressive: { name: 'Aggressive pursuit', source: patrolAggressive },
    patrol_persistent: { name: 'Persistent pursuit', source: patrolPersistent },
    patrol_sentry: { name: 'Sentry patrol', source: patrolSentry },
    patrol_perimeter: { name: 'Perimeter patrol', source: patrolPerimeter },
    patrol_crossroads: { name: 'Crossroads patrol', source: patrolCrossroads },
    patrol_roaming: { name: 'Roaming patrol', source: patrolRoaming },
    behavior_ambusher: { name: 'Ambusher', source: ambusher },
    behavior_guardian: { name: 'Guardian', source: guardian },
    behavior_berserker: { name: 'Berserker', source: berserker },
    behavior_coward: { name: 'Coward', source: coward },
    behavior_skirmisher: { name: 'Skirmisher', source: skirmisher },
    behavior_circler: { name: 'Circler', source: circler },
    behavior_stalker: { name: 'Stalker', source: stalker },
    behavior_charger: { name: 'Charger', source: charger },
    behavior_duelist: { name: 'Duelist', source: duelist },
    behavior_opportunist: { name: 'Opportunist', source: opportunist },
  },
  npcs: {
    wander: { name: 'Basic wander', source: wander },
    dog_follow: { name: 'Dog follow', source: dogFollow },
    stationary: { name: 'Stationary', source: stationary },
    greeter: { name: 'Village greeter', source: greeter },
    gossip: { name: 'Gossiper', source: gossip },
    vendor: { name: 'Market vendor', source: vendor },
    healer: { name: 'Healer attendant', source: healer },
    guard_route: { name: 'Guard route', source: guardRoute },
    hunter: { name: 'Hunter excursions', source: hunter },
    fisherman: { name: 'Fisherman routine', source: fisherman },
    social_wander: { name: 'Social wanderer', source: socialWander },
    escort: { name: 'Short escort', source: escort },
  },
}

export function withBehaviorDocumentation(kind: BehaviorKind, id: string, source: string): string {
  const sections = ['# Description:', '# Injected globals (read-only):', '# Memory keys written externally (via E-key / DialogScene):', '# Action callbacks:']
  if (sections.every(section => source.includes(section))) return source
  const template = defaultBehaviors[kind][id]?.source ?? defaultBehaviors[kind][kind === 'enemies' ? 'patrol_only' : 'wander'].source
  const lines = template.split('\n')
  if (!defaultBehaviors[kind][id]) {
    lines[0] = `# ${id.replace(/[\r\n]/g, ' ')}.py`
    lines[2] = '#   Custom database behavior; update this description to match its logic.'
  }
  let end = 0
  while (end < lines.length && (!lines[end].trim() || lines[end].trimStart().startsWith('#'))) end++
  const header = lines.slice(0, end).join('\n')
  return `${header}\n${source}`
}