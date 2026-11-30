# patrol_flee.py
# Description:
#   Flee approaching players, panic-attack adjacent threats, and calm down at a safe distance.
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
#   stoleGoldOnce: combat bookkeeping; this script does not read it.
#   Combat can externally set the fleeing state.
#
# Memory keys used by this script:
#   flee_from_id
#
# Action callbacks:
#   move(dx, dy): request one sign-normalized, collision-checked tile step.
#   attack(player_id): request an enemy attack; NPC presets do not use it.
#   speak(text): emit a room system-chat message, limited to 120 characters.
#   set_state(value): update the entity state.
#   set_memory(key, value): persist a string, number, boolean, or None.

WANDER_RADIUS = 5
FLEE_LINES = ['Help!', 'Run!', 'Back off!', 'Eek!', 'Not today!']

# ── idle ─────────────────────────────────────────────────────────────────────
if state == 'idle':
    closest = None
    closest_dist = aggro_range + 1
    for p in nearby_players:
        d = max(abs(p['x'] - x), abs(p['y'] - y))
        if d <= aggro_range and d < closest_dist:
            closest, closest_dist = p, d

    if closest:
        set_state('fleeing')
        set_memory('flee_from_id', closest['id'])
        if random.random() < 0.30:
            speak(random.choice(FLEE_LINES))
    else:
        dist_from_spawn = max(abs(x - spawn_x), abs(y - spawn_y))
        if dist_from_spawn > WANDER_RADIUS:
            dx = 1 if spawn_x > x else (-1 if spawn_x < x else 0)
            dy = 1 if spawn_y > y else (-1 if spawn_y < y else 0)
            move(dx, dy)
        elif random.random() < 0.40:
            move(random.randint(-1, 1), random.randint(-1, 1))

# ── fleeing ──────────────────────────────────────────────────────────────────
elif state == 'fleeing':
    # Prefer stored target, fall back to nearest visible player
    threat = None
    for p in nearby_players:
        if p['id'] == memory.get('flee_from_id'):
            threat = p
            break
    if not threat and nearby_players:
        threat = nearby_players[0]

    if not threat:
        # No player in sight — safe to return to patrol
        set_state('idle')
    else:
        dist = max(abs(threat['x'] - x), abs(threat['y'] - y))

        if dist > aggro_range * 1.5:
            # Far enough — de-escalate
            set_state('idle')
        elif dist <= 1:
            # Cornered — panic-attack
            attack(threat['id'])
        else:
            # Move directly away; add slight jitter to avoid wall-hugging
            dx = -1 if threat['x'] > x else (1 if threat['x'] < x else 0)
            dy = -1 if threat['y'] > y else (1 if threat['y'] < y else 0)
            if dx == 0:
                dx = random.choice([-1, 0, 1])
            if dy == 0:
                dy = random.choice([-1, 0, 1])
            move(dx, dy)
