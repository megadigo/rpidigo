# vendor.py
# Description:
#   Remain at the market home tile and advertise wares at most once per minute.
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
#   vendor_at
#
# Action callbacks:
#   move(dx, dy): request one sign-normalized, collision-checked tile step.
#   attack(player_id): request an enemy attack; NPC presets do not use it.
#   speak(text): emit a room system-chat message, limited to 120 characters.
#   set_state(value): update the entity state.
#   set_memory(key, value): persist a string, number, boolean, or None.

set_state('trading')
if x != spawn_x or y != spawn_y:
    move(spawn_x - x, spawn_y - y)
elif any(max(abs(player['x'] - x), abs(player['y'] - y)) <= 3 for player in nearby_players):
    if now_ms >= int(memory.get('vendor_at', 0)):
        speak(random.choice(['Fine wares for a fair price!', 'Supplies for your next adventure.', 'Fresh stock, straight from the trade roads.']))
        set_memory('vendor_at', now_ms + 60000)