# behavior_charger.py
# Description:
#   Pause for a one-second wind-up, then approach a saved target position at normal speed.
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
#   charge_start, charge_end, charge_x, charge_y
#
# Action callbacks:
#   move(dx, dy): request one sign-normalized, collision-checked tile step.
#   attack(player_id): request an enemy attack; NPC presets do not use it.
#   speak(text): emit a room system-chat message, limited to 120 characters.
#   set_state(value): update the entity state.
#   set_memory(key, value): persist a string, number, boolean, or None.

target = min(nearby_players, key=lambda player: max(abs(player['x'] - x), abs(player['y'] - y)), default=None)
distance = max(abs(target['x'] - x), abs(target['y'] - y)) if target else 9999
charge_start = int(memory.get('charge_start', 0))
charge_end = int(memory.get('charge_end', 0))
if target and distance <= aggro_range * 2:
    if now_ms >= charge_end:
        set_state('winding_up')
        set_memory('charge_start', now_ms + 1000)
        set_memory('charge_end', now_ms + 3000)
        set_memory('charge_x', target['x'])
        set_memory('charge_y', target['y'])
    elif now_ms >= charge_start:
        set_state('charging')
        if distance <= 1:
            attack(target['id'])
            set_memory('charge_end', now_ms)
        else:
            move(int(memory.get('charge_x', x)) - x, int(memory.get('charge_y', y)) - y)
    else:
        set_state('winding_up')
else:
    set_state('idle')
    set_memory('charge_end', 0)
    if x != spawn_x or y != spawn_y:
        move(spawn_x - x, spawn_y - y)