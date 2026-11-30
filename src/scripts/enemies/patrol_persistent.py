# patrol_persistent.py
# Description:
#   Notice players at short range and keep hunting their last known position.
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
#   last_x, last_y
#
# Action callbacks:
#   move(dx, dy): request one sign-normalized, collision-checked tile step.
#   attack(player_id): request an enemy attack; NPC presets do not use it.
#   speak(text): emit a room system-chat message, limited to 120 characters.
#   set_state(value): update the entity state.
#   set_memory(key, value): persist a string, number, boolean, or None.

NOTICE_RADIUS = max(1, aggro_range // 2)

# ── idle ─────────────────────────────────────────────────────────────────────
if state == 'idle':
    # Slow, oblivious patrol — only notices very close players
    target = None
    for p in nearby_players:
        if max(abs(p['x'] - x), abs(p['y'] - y)) <= NOTICE_RADIUS:
            target = p
            break

    if target:
        set_state('hunting')
        set_memory('last_x', target['x'])
        set_memory('last_y', target['y'])
    else:
        dist_from_spawn = max(abs(x - spawn_x), abs(y - spawn_y))
        if dist_from_spawn > aggro_range:
            dx = 1 if spawn_x > x else (-1 if spawn_x < x else 0)
            dy = 1 if spawn_y > y else (-1 if spawn_y < y else 0)
            move(dx, dy)
        elif random.random() < 0.30:
            move(random.randint(-1, 1), random.randint(-1, 1))

# ── hunting ──────────────────────────────────────────────────────────────────
elif state == 'hunting':
    # Update last known position whenever the player is visible
    target = None
    for p in nearby_players:
        target = p
        set_memory('last_x', p['x'])
        set_memory('last_y', p['y'])
        break

    lx = int(memory.get('last_x', spawn_x))
    ly = int(memory.get('last_y', spawn_y))

    if target:
        dist = max(abs(target['x'] - x), abs(target['y'] - y))
        if dist <= 1:
            attack(target['id'])
        else:
            dx = 1 if target['x'] > x else (-1 if target['x'] < x else 0)
            dy = 1 if target['y'] > y else (-1 if target['y'] < y else 0)
            move(dx, dy)
    else:
        # Shamble toward last known position
        dist_to_last = max(abs(lx - x), abs(ly - y))
        if dist_to_last <= 1:
            # Reached last known spot — player gone
            dist_from_spawn = max(abs(x - spawn_x), abs(y - spawn_y))
            if dist_from_spawn > aggro_range * 2:
                # Too far from home — reluctantly drift back
                dx = 1 if spawn_x > x else (-1 if spawn_x < x else 0)
                dy = 1 if spawn_y > y else (-1 if spawn_y < y else 0)
                move(dx, dy)
            else:
                set_state('idle')
        else:
            dx = 1 if lx > x else (-1 if lx < x else 0)
            dy = 1 if ly > y else (-1 if ly < y else 0)
            move(dx, dy)
