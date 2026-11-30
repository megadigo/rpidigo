# escort.py
# Description:
#   Escort a nearby traveller for up to 20 seconds within the home radius, then return and cool down.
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
#   escort_target, escort_until, escort_cooldown
#
# Action callbacks:
#   move(dx, dy): request one sign-normalized, collision-checked tile step.
#   attack(player_id): request an enemy attack; NPC presets do not use it.
#   speak(text): emit a room system-chat message, limited to 120 characters.
#   set_state(value): update the entity state.
#   set_memory(key, value): persist a string, number, boolean, or None.

target_id = memory.get('escort_target', '')
deadline = int(memory.get('escort_until', 0))
cooldown = int(memory.get('escort_cooldown', 0))
if not target_id and now_ms >= cooldown:
    target = min(nearby_players, key=lambda player: max(abs(player['x'] - x), abs(player['y'] - y)), default=None)
    if target and max(abs(target['x'] - x), abs(target['y'] - y)) <= 2:
        target_id = target['id']
        deadline = now_ms + 20000
        set_memory('escort_target', target_id)
        set_memory('escort_until', deadline)
        speak('I will walk with you a little way.')
target = next((player for player in nearby_players if player['id'] == target_id), None)
if target and now_ms < deadline and max(abs(x - spawn_x), abs(y - spawn_y)) < aggro_range:
    set_state('escorting')
    if max(abs(target['x'] - x), abs(target['y'] - y)) > 2:
        move(target['x'] - x, target['y'] - y)
else:
    set_state('returning')
    if target_id:
        set_memory('escort_target', '')
        set_memory('escort_cooldown', now_ms + 60000)
    if x != spawn_x or y != spawn_y:
        move(spawn_x - x, spawn_y - y)