# patrol_pack.py
# Description:
#   Remain passive until HP drops, then retaliate and pursue visible players.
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
#   last_hp
#
# Action callbacks:
#   move(dx, dy): request one sign-normalized, collision-checked tile step.
#   attack(player_id): request an enemy attack; NPC presets do not use it.
#   speak(text): emit a room system-chat message, limited to 120 characters.
#   set_state(value): update the entity state.
#   set_memory(key, value): persist a string, number, boolean, or None.

WANDER_RADIUS = 4
ALERT_LINES = ["You'll pay for that!", 'Get them!', 'Attack!', 'For the pack!']

# ── idle ─────────────────────────────────────────────────────────────────────
if state == 'idle':
    last_hp = memory.get('last_hp', max_hp)

    if hp < last_hp:
        # We took a hit — wake up and fight back
        set_state('alerted')
        set_memory('last_hp', hp)
        if random.random() < 0.40:
            speak(random.choice(ALERT_LINES))
    else:
        set_memory('last_hp', hp)
        # Passive patrol near spawn; ignore all players
        dist_from_spawn = max(abs(x - spawn_x), abs(y - spawn_y))
        if dist_from_spawn > WANDER_RADIUS:
            dx = 1 if spawn_x > x else (-1 if spawn_x < x else 0)
            dy = 1 if spawn_y > y else (-1 if spawn_y < y else 0)
            move(dx, dy)
        elif random.random() < 0.40:
            move(random.randint(-1, 1), random.randint(-1, 1))

# ── alerted ──────────────────────────────────────────────────────────────────
elif state == 'alerted':
    set_memory('last_hp', hp)

    # Chase the nearest visible player
    target = None
    for p in nearby_players:
        target = p
        break

    if not target:
        # No players visible — cool down back to idle
        set_state('idle')
    else:
        dist = max(abs(target['x'] - x), abs(target['y'] - y))
        if dist <= 1:
            attack(target['id'])
        else:
            dx = 1 if target['x'] > x else (-1 if target['x'] < x else 0)
            dy = 1 if target['y'] > y else (-1 if target['y'] < y else 0)
            move(dx, dy)
