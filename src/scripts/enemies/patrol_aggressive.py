# patrol_aggressive.py
# Description:
#   Pursue aggressively, remember the last target position, and disengage only at long range.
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
#   target_id, last_x, last_y
#
# Action callbacks:
#   move(dx, dy): request one sign-normalized, collision-checked tile step.
#   attack(player_id): request an enemy attack; NPC presets do not use it.
#   speak(text): emit a room system-chat message, limited to 120 characters.
#   set_state(value): update the entity state.
#   set_memory(key, value): persist a string, number, boolean, or None.

CHARGE_LINES = ['CHARGE!', 'Kill!', 'No escape!', "You're mine!", 'Face me!']

# ── idle ─────────────────────────────────────────────────────────────────────
if state == 'idle':
    target = None
    for p in nearby_players:
        if max(abs(p['x'] - x), abs(p['y'] - y)) <= aggro_range:
            target = p
            break

    if target:
        set_state('charging')
        set_memory('target_id', target['id'])
        set_memory('last_x', target['x'])
        set_memory('last_y', target['y'])
        if random.random() < 0.25:
            speak(random.choice(CHARGE_LINES))
    else:
        # Wander freely — more movement than weaker enemies
        if random.random() < 0.55:
            move(random.randint(-1, 1), random.randint(-1, 1))

# ── charging ─────────────────────────────────────────────────────────────────
elif state == 'charging':
    # Prefer stored target, re-assign to nearest if lost
    target = None
    for p in nearby_players:
        if p['id'] == memory.get('target_id'):
            target = p
            break
    if not target and nearby_players:
        target = nearby_players[0]
        if target:
            set_memory('target_id', target['id'])

    if target:
        # Keep last known position fresh
        set_memory('last_x', target['x'])
        set_memory('last_y', target['y'])

        dist = max(abs(target['x'] - x), abs(target['y'] - y))
        if dist > aggro_range * 3:
            # Only give up when extremely far
            set_state('idle')
        elif dist <= 1:
            attack(target['id'])
        else:
            dx = 1 if target['x'] > x else (-1 if target['x'] < x else 0)
            dy = 1 if target['y'] > y else (-1 if target['y'] < y else 0)
            move(dx, dy)
    else:
        # Target out of sight — charge toward last known position
        lx = memory.get('last_x')
        ly = memory.get('last_y')
        if lx is not None and ly is not None:
            dist = max(abs(int(lx) - x), abs(int(ly) - y))
            if dist <= 1:
                set_state('idle')
            else:
                dx = 1 if int(lx) > x else (-1 if int(lx) < x else 0)
                dy = 1 if int(ly) > y else (-1 if int(ly) < y else 0)
                move(dx, dy)
        else:
            set_state('idle')
