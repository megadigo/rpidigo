# patrol_roaming.py
# Description:
#   Visit random local waypoints, expire unreachable destinations, and pursue nearby targets.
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
#   roaming_x, roaming_y, roaming_deadline
#
# Action callbacks:
#   move(dx, dy): request one sign-normalized, collision-checked tile step.
#   attack(player_id): request an enemy attack; NPC presets do not use it.
#   speak(text): emit a room system-chat message, limited to 120 characters.
#   set_state(value): update the entity state.
#   set_memory(key, value): persist a string, number, boolean, or None.

target = min(nearby_players, key=lambda player: max(abs(player['x'] - x), abs(player['y'] - y)), default=None)
distance = max(abs(target['x'] - x), abs(target['y'] - y)) if target else 9999
if target and distance <= aggro_range and max(abs(x - spawn_x), abs(y - spawn_y)) <= 8:
    set_state('chasing')
    if distance <= 1:
        attack(target['id'])
    else:
        move(target['x'] - x, target['y'] - y)
else:
    set_state('patrolling')
    destination_x = int(memory.get('roaming_x', spawn_x))
    destination_y = int(memory.get('roaming_y', spawn_y))
    deadline = int(memory.get('roaming_deadline', 0))
    if (x == destination_x and y == destination_y) or now_ms >= deadline:
        destination_x = spawn_x + random.randint(-5, 5)
        destination_y = spawn_y + random.randint(-5, 5)
        set_memory('roaming_x', destination_x)
        set_memory('roaming_y', destination_y)
        set_memory('roaming_deadline', now_ms + 6000)
    move(destination_x - x, destination_y - y)