# gossip.py
# Description:
#   Share occasional rumors with nearby players and stroll within the home radius.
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
#   gossip_at
#
# Action callbacks:
#   move(dx, dy): request one sign-normalized, collision-checked tile step.
#   attack(player_id): request an enemy attack; NPC presets do not use it.
#   speak(text): emit a room system-chat message, limited to 120 characters.
#   set_state(value): update the entity state.
#   set_memory(key, value): persist a string, number, boolean, or None.

target = min(nearby_players, key=lambda player: max(abs(player['x'] - x), abs(player['y'] - y)), default=None)
if target and max(abs(target['x'] - x), abs(target['y'] - y)) <= 3:
    set_state('chatting')
    if now_ms >= int(memory.get('gossip_at', 0)):
        speak(random.choice(['I heard strange sounds below the old houses.', 'Travellers say the desert hides ancient treasure.', 'The village hunters have seen tracks near the forest.']))
        set_memory('gossip_at', now_ms + 60000)
else:
    set_state('idle')
    if max(abs(x - spawn_x), abs(y - spawn_y)) >= aggro_range:
        move(spawn_x - x, spawn_y - y)
    elif random.random() < 0.2:
        move(random.randint(-1, 1), random.randint(-1, 1))