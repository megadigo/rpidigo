# patrol_perimeter.py
# Description:
#   Follow a square perimeter, skip stalled waypoints, and intercept nearby targets.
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
#   perimeter_waypoint, perimeter_stalled, perimeter_x, perimeter_y
#
# Action callbacks:
#   move(dx, dy): request one sign-normalized, collision-checked tile step.
#   attack(player_id): request an enemy attack; NPC presets do not use it.
#   speak(text): emit a room system-chat message, limited to 120 characters.
#   set_state(value): update the entity state.
#   set_memory(key, value): persist a string, number, boolean, or None.

target = min(nearby_players, key=lambda player: max(abs(player['x'] - x), abs(player['y'] - y)), default=None)
distance = max(abs(target['x'] - x), abs(target['y'] - y)) if target else 9999
if target and distance <= aggro_range and max(abs(x - spawn_x), abs(y - spawn_y)) <= 7:
    set_state('chasing')
    if distance <= 1:
        attack(target['id'])
    else:
        move(target['x'] - x, target['y'] - y)
else:
    set_state('patrolling')
    corners = [(-3, -3), (3, -3), (3, 3), (-3, 3)]
    waypoint = int(memory.get('perimeter_waypoint', 0)) % 4
    offset_x, offset_y = corners[waypoint]
    stalled = int(memory.get('perimeter_stalled', 0)) + 1 if memory.get('perimeter_x') == x and memory.get('perimeter_y') == y else 0
    if (x == spawn_x + offset_x and y == spawn_y + offset_y) or stalled >= 4:
        waypoint = (waypoint + 1) % 4
        offset_x, offset_y = corners[waypoint]
        stalled = 0
    set_memory('perimeter_waypoint', waypoint)
    set_memory('perimeter_stalled', stalled)
    set_memory('perimeter_x', x)
    set_memory('perimeter_y', y)
    move(spawn_x + offset_x - x, spawn_y + offset_y - y)