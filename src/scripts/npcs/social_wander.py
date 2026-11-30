# social_wander.py
# Description:
#   Stroll near home and greet nearby players with a 45-second speech cooldown.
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
#   social_at
#
# Action callbacks:
#   move(dx, dy): request one sign-normalized, collision-checked tile step.
#   attack(player_id): request an enemy attack; NPC presets do not use it.
#   speak(text): emit a room system-chat message, limited to 120 characters.
#   set_state(value): update the entity state.
#   set_memory(key, value): persist a string, number, boolean, or None.

set_state('wandering')
if max(abs(x - spawn_x), abs(y - spawn_y)) >= aggro_range:
    move(spawn_x - x, spawn_y - y)
elif random.random() < 0.3:
    move(random.randint(-1, 1), random.randint(-1, 1))
if any(max(abs(player['x'] - x), abs(player['y'] - y)) <= 2 for player in nearby_players) and now_ms >= int(memory.get('social_at', 0)):
    speak(random.choice(['Good day, neighbour!', 'A lovely day for a walk.', 'May your journey be peaceful.']))
    set_memory('social_at', now_ms + 45000)