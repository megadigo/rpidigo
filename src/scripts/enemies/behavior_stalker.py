# behavior_stalker.py
# Description:
#   Shadow a target at three tiles, then close in after a three-second delay.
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
#   stalker_target, stalker_strike_at
#
# Action callbacks:
#   move(dx, dy): request one sign-normalized, collision-checked tile step.
#   attack(player_id): request an enemy attack; NPC presets do not use it.
#   speak(text): emit a room system-chat message, limited to 120 characters.
#   set_state(value): update the entity state.
#   set_memory(key, value): persist a string, number, boolean, or None.

target = min(nearby_players, key=lambda player: max(abs(player['x'] - x), abs(player['y'] - y)), default=None)
distance = max(abs(target['x'] - x), abs(target['y'] - y)) if target else 9999
if target and distance <= aggro_range * 2:
    if memory.get('stalker_target') != target['id']:
        set_memory('stalker_target', target['id'])
        set_memory('stalker_strike_at', now_ms + 3000)
        strike_at = now_ms + 3000
    else:
        strike_at = int(memory.get('stalker_strike_at', now_ms))
    if distance <= 1:
        set_state('striking')
        attack(target['id'])
        set_memory('stalker_strike_at', now_ms + 3000)
    elif now_ms >= strike_at or distance > 3:
        set_state('chasing')
        move(target['x'] - x, target['y'] - y)
    elif distance < 3:
        set_state('stalking')
        move(x - target['x'], y - target['y'])
    else:
        set_state('stalking')
else:
    set_state('idle')
    set_memory('stalker_target', '')
    if x != spawn_x or y != spawn_y:
        move(spawn_x - x, spawn_y - y)