# hunter.py
# Description:
#   Alternate scouting excursions and returning home; comment on tracks near players.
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
#   hunter_deadline, hunter_x, hunter_y, hunter_returning, hunter_at
#
# Action callbacks:
#   move(dx, dy): request one sign-normalized, collision-checked tile step.
#   attack(player_id): request an enemy attack; NPC presets do not use it.
#   speak(text): emit a room system-chat message, limited to 120 characters.
#   set_state(value): update the entity state.
#   set_memory(key, value): persist a string, number, boolean, or None.

deadline = int(memory.get('hunter_deadline', 0))
destination_x = int(memory.get('hunter_x', spawn_x))
destination_y = int(memory.get('hunter_y', spawn_y))
if now_ms >= deadline:
    returning = not memory.get('hunter_returning', True)
    radius = max(1, min(6, aggro_range))
    destination_x = spawn_x if returning else spawn_x + random.randint(-radius, radius)
    destination_y = spawn_y if returning else spawn_y + random.randint(-radius, radius)
    set_memory('hunter_returning', returning)
    set_memory('hunter_x', destination_x)
    set_memory('hunter_y', destination_y)
    set_memory('hunter_deadline', now_ms + 12000)
set_state('returning' if memory.get('hunter_returning', False) else 'scouting')
if x != destination_x or y != destination_y:
    move(destination_x - x, destination_y - y)
if any(max(abs(player['x'] - x), abs(player['y'] - y)) <= 2 for player in nearby_players) and now_ms >= int(memory.get('hunter_at', 0)):
    speak('Fresh tracks. Something passed this way.')
    set_memory('hunter_at', now_ms + 60000)