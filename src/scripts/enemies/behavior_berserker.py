# behavior_berserker.py
# Description:
#   Pursue targets normally and triple the detection radius below 40 percent HP.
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
#   None.
#
# Action callbacks:
#   move(dx, dy): request one sign-normalized, collision-checked tile step.
#   attack(player_id): request an enemy attack; NPC presets do not use it.
#   speak(text): emit a room system-chat message, limited to 120 characters.
#   set_state(value): update the entity state.
#   set_memory(key, value): persist a string, number, boolean, or None.

enraged = hp <= max_hp * 0.4
radius = aggro_range * (3 if enraged else 1)
target = min(nearby_players, key=lambda player: max(abs(player['x'] - x), abs(player['y'] - y)), default=None)
distance = max(abs(target['x'] - x), abs(target['y'] - y)) if target else 9999
if target and distance <= radius:
    set_state('charging' if enraged else 'chasing')
    if distance <= 1:
        attack(target['id'])
    else:
        move(target['x'] - x, target['y'] - y)
else:
    set_state('idle')
    if max(abs(x - spawn_x), abs(y - spawn_y)) > 3:
        move(spawn_x - x, spawn_y - y)
    elif random.random() < 0.3:
        move(random.randint(-1, 1), random.randint(-1, 1))