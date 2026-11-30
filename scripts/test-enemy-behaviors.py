import pathlib
import random
import unittest


SCRIPT_DIRECTORY = pathlib.Path(__file__).resolve().parents[1] / 'src' / 'scripts' / 'enemies'
NEW_BEHAVIORS = [
    'patrol_sentry', 'patrol_perimeter', 'patrol_crossroads', 'patrol_roaming',
    'behavior_ambusher', 'behavior_guardian', 'behavior_berserker', 'behavior_coward',
    'behavior_skirmisher', 'behavior_circler', 'behavior_stalker', 'behavior_charger',
    'behavior_duelist', 'behavior_opportunist',
]


class Enemy:
    def __init__(self, name, hp=100, directory=SCRIPT_DIRECTORY):
        self.code = compile((directory / (name + '.py')).read_text(encoding='utf-8'), name, 'exec')
        self.position = [50, 50]
        self.state = 'idle'
        self.memory = {}
        self.hp = hp
        self.random = random.Random(42)

    def tick(self, players=(), now=1000, blocked=False):
        actions = {'moves': [], 'attacks': [], 'memory': {}}
        context = {
            'state': self.state, 'hp': self.hp, 'max_hp': 100,
            'x': self.position[0], 'y': self.position[1], 'spawn_x': 50, 'spawn_y': 50,
            'memory': dict(self.memory), 'nearby_players': list(players),
            'aggro_range': 6, 'power': 10, 'now_ms': now, 'random': self.random,
            'move': lambda dx, dy: actions['moves'].append((dx, dy)),
            'attack': lambda target: actions['attacks'].append(target),
            'set_state': lambda state: actions.update(state=state),
            'set_memory': lambda key, value: actions['memory'].update({key: value}),
            'speak': lambda text: actions.update(speech=text),
        }
        exec(self.code, context)
        self.state = actions.get('state', self.state)
        self.memory.update(actions['memory'])
        for value in actions['memory'].values():
            if not isinstance(value, (str, int, float, bool, type(None))):
                raise AssertionError('Memory must contain scalar values')
        if len(actions['moves']) > 1 or len(actions['attacks']) > 1:
            raise AssertionError('Only one move and attack action per tick is supported')
        for target_id in actions['attacks']:
            target = next(player for player in players if player['id'] == target_id)
            if max(abs(target['x'] - self.position[0]), abs(target['y'] - self.position[1])) > 1:
                raise AssertionError('New presets must only attack adjacent players')
        if actions['moves'] and not blocked:
            offset_x, offset_y = actions['moves'][0]
            self.position[0] += (offset_x > 0) - (offset_x < 0)
            self.position[1] += (offset_y > 0) - (offset_y < 0)
        return actions


def player(identifier='hero', x=51, y=50, level=5):
    return {'id': identifier, 'name': identifier, 'x': x, 'y': y, 'level': level}


class EnemyBehaviorTests(unittest.TestCase):
    def test_all_scripts_document_the_injected_api(self):
        sections = [
            '# Description:',
            '# Injected globals (read-only):',
            '# Memory keys written externally (via E-key / DialogScene):',
            '# Action callbacks:',
        ]
        for directory in (SCRIPT_DIRECTORY, SCRIPT_DIRECTORY.parent / 'npcs'):
            for filename in directory.glob('*.py'):
                with self.subTest(script=filename.name):
                    source = filename.read_text(encoding='utf-8')
                    for section in sections:
                        self.assertIn(section, source)
                    self.assertIn('The current action key is A', source)
                    compile(source, str(filename), 'exec')

    def test_all_presets_survive_idle_combat_and_target_loss(self):
        for name in NEW_BEHAVIORS:
            for hp in (100, 20):
                with self.subTest(name=name, hp=hp):
                    enemy = Enemy(name, hp)
                    for tick in range(30):
                        players = [] if tick < 5 or tick >= 20 else [player(x=enemy.position[0] + 1, y=enemy.position[1])]
                        enemy.tick(players, now=1000 + tick * 500, blocked=tick % 3 == 0)

    def test_patrol_routes_are_bounded_and_distinct(self):
        routes = set()
        for name in NEW_BEHAVIORS[:4]:
            enemy = Enemy(name)
            positions = []
            for tick in range(50):
                enemy.tick(now=1000 + tick * 500)
                positions.append(tuple(enemy.position))
                self.assertLessEqual(max(abs(enemy.position[0] - 50), abs(enemy.position[1] - 50)), 5)
            routes.add(tuple(positions))
        self.assertEqual(len(routes), 4)

    def test_ambusher_guardian_and_berserker(self):
        ambusher = Enemy('behavior_ambusher')
        ambusher.tick([player(x=55)])
        self.assertEqual(ambusher.state, 'lurking')
        self.assertTrue(ambusher.tick([player()])['attacks'])
        guardian = Enemy('behavior_guardian')
        guardian.position = [55, 50]
        guardian.tick([player(x=57)])
        self.assertEqual(guardian.state, 'returning')
        berserker = Enemy('behavior_berserker', hp=20)
        berserker.tick([player(x=60)])
        self.assertEqual(berserker.state, 'charging')

    def test_coward_and_skirmisher_retreat(self):
        coward = Enemy('behavior_coward', hp=20)
        actions = coward.tick([player()])
        self.assertEqual(coward.state, 'fleeing')
        self.assertFalse(actions['attacks'])
        self.assertLess(coward.position[0], 50)
        skirmisher = Enemy('behavior_skirmisher')
        self.assertTrue(skirmisher.tick([player()])['attacks'])
        skirmisher.tick([player()], now=1500)
        self.assertEqual(skirmisher.state, 'fleeing')

    def test_circling_and_stalking(self):
        circler = Enemy('behavior_circler')
        circler.tick([player(x=52)])
        self.assertEqual(circler.state, 'circling')
        stalker = Enemy('behavior_stalker')
        stalker.tick([player(x=53)])
        self.assertEqual(stalker.state, 'stalking')
        self.assertEqual(stalker.position, [50, 50])
        stalker.tick([player(x=53)], now=4500)
        self.assertEqual(stalker.state, 'chasing')

    def test_charge_and_duel_timing(self):
        charger = Enemy('behavior_charger')
        charger.tick([player(x=54)], now=1000)
        self.assertEqual(charger.state, 'winding_up')
        charger.tick([player(x=54)], now=1500)
        self.assertEqual(charger.position, [50, 50])
        charger.tick([player(x=54)], now=2000)
        self.assertEqual(charger.state, 'charging')
        self.assertEqual(charger.position, [51, 50])
        duelist = Enemy('behavior_duelist')
        self.assertFalse(duelist.tick([player()], now=1000)['attacks'])
        self.assertTrue(duelist.tick([player()], now=1900)['attacks'])
        self.assertFalse(duelist.tick([player()], now=2200)['attacks'])
        self.assertEqual(duelist.state, 'recovering')

    def test_opportunist_selects_lower_level_target(self):
        enemy = Enemy('behavior_opportunist')
        actions = enemy.tick([player('strong', level=20), player('weak', level=1)])
        self.assertEqual(actions['attacks'], ['weak'])


class NpcBehaviorTests(unittest.TestCase):
    directory = SCRIPT_DIRECTORY.parent / 'npcs'
    behaviors = ['stationary', 'greeter', 'gossip', 'vendor', 'healer', 'guard_route', 'hunter', 'fisherman', 'social_wander', 'escort']

    def test_all_new_npcs_are_non_combat_and_handle_target_loss(self):
        for name in self.behaviors:
            with self.subTest(name=name):
                npc = Enemy(name, directory=self.directory)
                for tick in range(80):
                    players = [player(x=npc.position[0] + 1, y=npc.position[1])] if 5 <= tick < 40 else []
                    actions = npc.tick(players, now=1000 + tick * 1000, blocked=tick % 4 == 0)
                    self.assertFalse(actions['attacks'])
                    self.assertLessEqual(max(abs(npc.position[0] - 50), abs(npc.position[1] - 50)), 6)

    def test_vendor_remains_at_home_and_limits_speech(self):
        npc = Enemy('vendor', directory=self.directory)
        self.assertIn('speech', npc.tick([player()], now=1000))
        self.assertNotIn('speech', npc.tick([player()], now=2000))
        self.assertEqual(npc.position, [50, 50])
        self.assertIn('speech', npc.tick([player()], now=62000))

    def test_dog_follow_is_preserved(self):
        npc = Enemy('dog_follow', directory=self.directory)
        npc.state = 'following'
        npc.memory = {'follow_player_id': 'hero', 'last_interact_at': 1000}
        npc.tick([player(x=54)], now=2000)
        self.assertEqual(npc.position, [51, 50])
        npc.tick([player(x=54)], now=302000)
        self.assertEqual(npc.state, 'idle')
        self.assertIsNone(npc.memory['follow_player_id'])

    def test_escort_expires(self):
        npc = Enemy('escort', directory=self.directory)
        npc.tick([player()], now=1000)
        self.assertEqual(npc.state, 'escorting')
        npc.tick([player()], now=22000)
        self.assertEqual(npc.state, 'returning')
        self.assertEqual(npc.memory['escort_target'], '')


if __name__ == '__main__':
    unittest.main()