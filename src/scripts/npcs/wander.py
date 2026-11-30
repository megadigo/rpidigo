# wander.py
# Description:
#   Wander lazily around home and return when outside the configured radius.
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
#   None.
#
# Action callbacks:
#   move(dx, dy): request one sign-normalized, collision-checked tile step.
#   attack(player_id): request an enemy attack; NPC presets do not use it.
#   speak(text): emit a room system-chat message, limited to 120 characters.
#   set_state(value): update the entity state.
#   set_memory(key, value): persist a string, number, boolean, or None.

dist_from_home = max(abs(x - spawn_x), abs(y - spawn_y))

if dist_from_home > aggro_range:
    # Drift back toward home
    dx = 1 if spawn_x > x else (-1 if spawn_x < x else 0)
    dy = 1 if spawn_y > y else (-1 if spawn_y < y else 0)
    move(dx, dy)
else:
    # Wander randomly with a 40 % chance each tick
    if random.random() < 0.4:
        move(random.randint(-1, 1), random.randint(-1, 1))
