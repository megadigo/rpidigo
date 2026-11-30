# patrol_crossroads.py
# Description:
#   Patrol four spokes through home, skip stalled waypoints, and chase nearby intruders.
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
#   crossroads_waypoint, crossroads_stalled, crossroads_x, crossroads_y
#
# Action callbacks:
#   move(dx, dy): request one sign-normalized, collision-checked tile step.
#   attack(player_id): request an enemy attack; NPC presets do not use it.
#   speak(text): emit a room system-chat message, limited to 120 characters.
#   set_state(value): update the entity state.
#   set_memory(key, value): persist a string, number, boolean, or None.

target = min(nearby_players, key=lambda player: max(abs(player['x'] - x), abs(player['y'] - y)), default=None)
distance = max(abs(target['x'] - x), abs(target['y'] - y)) if target else 9999
if target and distance <= aggro_range and max(abs(x - spawn_x), abs(y - spawn_y)) <= 6:
    set_state('chasing')
    if distance <= 1:
        attack(target['id'])
    else:
        move(target['x'] - x, target['y'] - y)
else:
    set_state('patrolling')
    route = [(0, 0), (0, -4), (0, 0), (4, 0), (0, 0), (0, 4), (0, 0), (-4, 0)]
    waypoint = int(memory.get('crossroads_waypoint', 0)) % len(route)
    offset_x, offset_y = route[waypoint]
    stalled = int(memory.get('crossroads_stalled', 0)) + 1 if memory.get('crossroads_x') == x and memory.get('crossroads_y') == y else 0
    if (x == spawn_x + offset_x and y == spawn_y + offset_y) or stalled >= 4:
        waypoint = (waypoint + 1) % len(route)
        offset_x, offset_y = route[waypoint]
        stalled = 0
    set_memory('crossroads_waypoint', waypoint)
    set_memory('crossroads_stalled', stalled)
    set_memory('crossroads_x', x)
    set_memory('crossroads_y', y)
    move(spawn_x + offset_x - x, spawn_y + offset_y - y)