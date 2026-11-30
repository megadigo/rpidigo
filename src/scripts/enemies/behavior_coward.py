# behavior_coward.py
# Description:
#   Engage nearby targets but retreat below 35 percent HP until recovering to 60 percent.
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
#   coward_retreating
#
# Action callbacks:
#   move(dx, dy): request one sign-normalized, collision-checked tile step.
#   attack(player_id): request an enemy attack; NPC presets do not use it.
#   speak(text): emit a room system-chat message, limited to 120 characters.
#   set_state(value): update the entity state.
#   set_memory(key, value): persist a string, number, boolean, or None.

target = min(nearby_players, key=lambda player: max(abs(player['x'] - x), abs(player['y'] - y)), default=None)
distance = max(abs(target['x'] - x), abs(target['y'] - y)) if target else 9999
retreating = hp <= max_hp * 0.35 or (memory.get('coward_retreating', False) and hp < max_hp * 0.6)
set_memory('coward_retreating', retreating)
if target and distance <= aggro_range * 2 and retreating:
    set_state('fleeing')
    if distance == 0:
        move(random.choice([-1, 1]), random.choice([-1, 1]))
    else:
        move(x - target['x'], y - target['y'])
elif target and distance <= aggro_range:
    set_state('chasing')
    if distance <= 1:
        attack(target['id'])
    else:
        move(target['x'] - x, target['y'] - y)
else:
    set_state('idle')
    if x != spawn_x or y != spawn_y:
        move(spawn_x - x, spawn_y - y)