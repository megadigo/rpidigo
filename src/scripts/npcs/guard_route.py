# guard_route.py
# Description:
#   Patrol between home-relative endpoints, reverse when stalled, and greet nearby travellers.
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
#   guard_direction, guard_stalled, guard_x, guard_y, guard_at
#
# Action callbacks:
#   move(dx, dy): request one sign-normalized, collision-checked tile step.
#   attack(player_id): request an enemy attack; NPC presets do not use it.
#   speak(text): emit a room system-chat message, limited to 120 characters.
#   set_state(value): update the entity state.
#   set_memory(key, value): persist a string, number, boolean, or None.

set_state('patrolling')
radius = max(1, min(4, aggro_range))
direction = int(memory.get('guard_direction', 1))
stalled = int(memory.get('guard_stalled', 0)) + 1 if memory.get('guard_x') == x and memory.get('guard_y') == y else 0
if (x == spawn_x + direction * radius and y == spawn_y) or stalled >= 4:
    direction = -direction
    stalled = 0
set_memory('guard_direction', direction)
set_memory('guard_stalled', stalled)
set_memory('guard_x', x)
set_memory('guard_y', y)
move(spawn_x + direction * radius - x, spawn_y - y)
if any(max(abs(player['x'] - x), abs(player['y'] - y)) <= 2 for player in nearby_players) and now_ms >= int(memory.get('guard_at', 0)):
    speak('Keep the peace. We watch these roads.')
    set_memory('guard_at', now_ms + 60000)