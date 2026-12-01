import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { QUEST_TEMPLATES, getFirstQuestsByCategory } from '../src/data/quests.ts'

mock.module(new URL('../src/player/Auth.ts', import.meta.url).href, {
  namedExports: { setLocalPlayer: () => {} },
})
mock.module(new URL('../src/firebase.ts', import.meta.url).href, {
  namedExports: { db: {} },
})
mock.module('firebase/database', {
  namedExports: { ref: () => ({}), push: async () => {} },
})

const { checkAndAdvanceQuestsLocally } = await import('../src/world/questUtils.ts')
const categories = ['combat', 'gathering', 'exploration']
const originals = QUEST_TEMPLATES.filter(quest => !quest.id.endsWith('_stage_2'))

function player() {
  return {
    id: 'quest-test', name: 'Quest Test', room: '0', x: 0, y: 0,
    level: 1, xp: 0, gold: 0, hp: 100, maxHp: 100, mp: 50, maxMp: 50,
    stats: { endurance: 5, intelligence: 5 }, statPoints: 0,
    progressCounters: {}, quests: { active: {}, completed: {} },
  }
}

function completeOriginals(target) {
  target.quests.completed = Object.fromEntries(
    originals.map(quest => [quest.id, { completedAt: 1 }]),
  )
}

function setCounter(target, key, value) {
  const [field, entry] = key.split('.')
  if (entry) {
    target.progressCounters[field] ??= {}
    target.progressCounters[field][entry] = value
  } else {
    target.progressCounters[field] = value
  }
}

test('doubles every category with a harder follow-up for every original quest', () => {
  assert.equal(QUEST_TEMPLATES.length, 76)
  assert.equal(new Set(QUEST_TEMPLATES.map(quest => quest.id)).size, 76)
  for (const [category, count] of [['combat', 26], ['gathering', 30], ['exploration', 20]]) {
    const chain = QUEST_TEMPLATES.filter(quest => quest.category === category)
      .sort((a, b) => a.order - b.order)
    assert.equal(chain.length, count)
    assert.deepEqual(chain.map(quest => quest.order), Array.from({ length: count }, (_, i) => i + 1))
    const previousGoals = new Map()
    for (const quest of chain) {
      for (const objective of quest.objectives) {
        assert.ok(objective.goal > (previousGoals.get(objective.counterKey) ?? 0), quest.id)
        previousGoals.set(objective.counterKey, objective.goal)
      }
    }
    for (const original of originals.filter(quest => quest.category === category)) {
      const sequel = chain.find(quest => quest.id === `${original.id}_stage_2`)
      assert.equal(sequel.title, `${original.title} II`)
      assert.deepEqual(sequel.objectives.map(objective => objective.counterKey),
        original.objectives.map(objective => objective.counterKey))
      assert.ok(sequel.rewardXp > original.rewardXp)
    }
    for (let i = 1; i < chain.length; i++) {
      assert.ok(chain[i].rewardXp > chain[i - 1].rewardXp)
    }
  }
})

test('new players retain original opening quests without reordering the catalog', () => {
  const order = QUEST_TEMPLATES.map(quest => quest.id)
  const first = getFirstQuestsByCategory()
  assert.deepEqual(Object.keys(first).sort(), [...categories].sort())
  assert.deepEqual(categories.map(category => first[category].id), ['combat_1', 'gather_3', 'explore_1'])
  assert.deepEqual(QUEST_TEMPLATES.map(quest => quest.id), order)
})

test('finished categories resume at Stage II without resetting history or awarding rewards twice', () => {
  const target = player()
  completeOriginals(target)
  const result = checkAndAdvanceQuestsLocally(target)
  assert.deepEqual(categories.map(category => target.quests.active[category].id),
    ['combat_1_stage_2', 'gather_3_stage_2', 'explore_1_stage_2'])
  assert.equal(Object.keys(target.quests.completed).length, originals.length)
  assert.equal(result.xpGained, 0)
  assert.equal(result.goldGained, 0)
  for (const category of categories) {
    assert.equal(result.updates[`players/quest-test/quests/active/${category}`].id,
      target.quests.active[category].id)
  }
})

test('the original final quest advances into Stage II while other active quests stay unchanged', () => {
  const target = player()
  const first = getFirstQuestsByCategory()
  const final = originals.find(quest => quest.id === 'combat_13')
  target.quests.active = { ...first, combat: { ...final, acceptedAt: 1 } }
  target.progressCounters.enemiesKilledTotal = 150
  const result = checkAndAdvanceQuestsLocally(target)
  assert.equal(target.quests.active.combat.id, 'combat_1_stage_2')
  assert.equal(target.quests.active.gathering, first.gathering)
  assert.equal(target.quests.active.exploration, first.exploration)
  assert.equal(result.xpGained, final.rewardXp)
  assert.equal(result.goldGained, final.rewardGold)
})

test('advancement skips already-completed follow-ups without paying their rewards again', () => {
  const target = player()
  completeOriginals(target)
  target.quests.completed.combat_2_stage_2 = { completedAt: 1 }
  target.progressCounters.enemiesKilledTotal = 200
  const firstFollowUp = QUEST_TEMPLATES.find(quest => quest.id === 'combat_1_stage_2')
  const result = checkAndAdvanceQuestsLocally(target)
  assert.equal(target.quests.active.combat.id, 'combat_3_stage_2')
  assert.deepEqual(result.completedTitles, [firstFollowUp.title])
  assert.equal(result.xpGained, firstFollowUp.rewardXp)
  assert.equal(result.goldGained, firstFollowUp.rewardGold)
  assert.equal(target.quests.completed.combat_2_stage_2.completedAt, 1)
})

test('bulk progress completes all new stages once and leaves fully finished chains closed', () => {
  const target = player()
  completeOriginals(target)
  for (const quest of QUEST_TEMPLATES) {
    for (const objective of quest.objectives) setCounter(target, objective.counterKey, 1000000)
  }
  const followUps = QUEST_TEMPLATES.filter(quest => quest.id.endsWith('_stage_2'))
  const result = checkAndAdvanceQuestsLocally(target)
  assert.equal(result.completedTitles.length, 38)
  assert.equal(result.xpGained, followUps.reduce((total, quest) => total + quest.rewardXp, 0))
  assert.equal(result.goldGained, followUps.reduce((total, quest) => total + quest.rewardGold, 0))
  assert.equal(Object.keys(target.quests.completed).length, 76)
  assert.deepEqual(Object.keys(target.quests.active), [])
  const repeated = checkAndAdvanceQuestsLocally(target)
  assert.equal(repeated.xpGained, 0)
  assert.equal(repeated.goldGained, 0)
  assert.deepEqual(repeated.completedTitles, [])
})
