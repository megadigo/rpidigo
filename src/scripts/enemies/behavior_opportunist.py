# behavior_opportunist.py
# Description:
#   Prefer lower-level targets and retreat from stronger replacements when wounded.
#
# Injected globals (read-only):
#   state: current entity state; change it with set_state().
#   hp / max_hp: current and maximum entity health.
#   x / y: current tile coordinates in the entity's room.
#   spawn_x / spawn_y: spawn coordinates (NPC home coordinates).
#   memory: persistent values; update them with set_memory().
#   nearby_players: list of {id, name, x, y, level} records.
#   aggro_range: enemy detection radius or configured NPC wander radius.
#   power: attack power; the NPC presets do not use attacks.
#   now_ms: current wall-clock timestamp in milliseconds.
#   random: Python's random module.
#
# Memory keys written externally (via E-key / DialogScene):
#   The current action key is A; E is the legacy action key.
#   None required; this script manages its own persistent memory.
#
# Memory keys used by this script:
#   opportunist_level
#
# Action callbacks:
#   move(dx, dy): request one sign-normalized, collision-checked tile step.
#   attack(player_id): request an enemy attack; NPC presets do not use it.
#   speak(text): emit a room system-chat message, limited to 120 characters.
#   set_state(value): update the entity state.
#   set_memory(key, value): persist a string, number, boolean, or None.

targets = [player for player in nearby_players if max(abs(player['x'] - x), abs(player['y'] - y)) <= aggro_range]
target = min(targets, key=lambda player: (player['level'], max(abs(player['x'] - x), abs(player['y'] - y))), default=None)
if target:
    distance = max(abs(target['x'] - x), abs(target['y'] - y))
    if hp <= max_hp * 0.5 and target['level'] > int(memory.get('opportunist_level', target['level'])):
        set_state('fleeing')
        move(x - target['x'] if distance else 1, y - target['y'])
    else:
        set_memory('opportunist_level', target['level'])
        set_state('chasing')
        if distance <= 1:
            attack(target['id'])
        else:
            move(target['x'] - x, target['y'] - y)
else:
    set_state('idle')
    if max(abs(x - spawn_x), abs(y - spawn_y)) > 4:
        move(spawn_x - x, spawn_y - y)
    elif random.random() < 0.4:
        move(random.randint(-1, 1), random.randint(-1, 1))