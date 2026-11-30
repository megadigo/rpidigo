# patrol_chase.py
# Description:
#   Wander until detecting a player, then pursue and attack nearby targets.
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
#   target_id
#
# Action callbacks:
#   move(dx, dy): request one sign-normalized, collision-checked tile step.
#   attack(player_id): request an enemy attack; NPC presets do not use it.
#   speak(text): emit a room system-chat message, limited to 120 characters.
#   set_state(value): update the entity state.
#   set_memory(key, value): persist a string, number, boolean, or None.

if state == 'idle':
    found = None
    for p in nearby_players:
        if max(abs(p['x'] - x), abs(p['y'] - y)) <= aggro_range:
            found = p
            break
    if found:
        set_state('chasing')
        set_memory('target_id', found['id'])
    else:
        move(random.randint(-1, 1), random.randint(-1, 1))

elif state == 'chasing':
    target = None
    for p in nearby_players:
        if p['id'] == memory.get('target_id'):
            target = p
            break
    if target is None and nearby_players:
        target = nearby_players[0]
    if target is None:
        set_state('idle')
    else:
        dist = max(abs(target['x'] - x), abs(target['y'] - y))
        if dist > aggro_range * 2:
            set_state('idle')
        elif dist <= 1:
            attack(target['id'])
        else:
            dx = 1 if target['x'] > x else (-1 if target['x'] < x else 0)
            dy = 1 if target['y'] > y else (-1 if target['y'] < y else 0)
            move(dx, dy)
