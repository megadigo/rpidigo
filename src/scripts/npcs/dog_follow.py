# dog_follow.py
# Description:
#   Wander near home or follow the interacting player at a two-tile gap; stop after five minutes.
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
#   follow_player_id: player ID selected by the dog interaction.
#   last_interact_at: interaction timestamp in milliseconds.
#
# Memory keys used by this script:
#   follow_player_id, last_interact_at
#
# Action callbacks:
#   move(dx, dy): request one sign-normalized, collision-checked tile step.
#   attack(player_id): request an enemy attack; NPC presets do not use it.
#   speak(text): emit a room system-chat message, limited to 120 characters.
#   set_state(value): update the entity state.
#   set_memory(key, value): persist a string, number, boolean, or None.

FOLLOW_TIMEOUT_MS = 300_000  # 5 minutes — dog loses interest
HOME_RADIUS       = 8        # max tiles to wander from spawn when idle
FOLLOW_GAP        = 2        # stay this many tiles away from the player

follow_id = memory.get('follow_player_id')
last_at   = memory.get('last_interact_at', 0)

if state == 'idle' or not follow_id:
    # Wander lazily near home
    dist = max(abs(x - spawn_x), abs(y - spawn_y))
    if dist > HOME_RADIUS:
        dx = 1 if spawn_x > x else (-1 if spawn_x < x else 0)
        dy = 1 if spawn_y > y else (-1 if spawn_y < y else 0)
        move(dx, dy)
    elif random.random() < 0.3:
        move(random.randint(-1, 1), random.randint(-1, 1))

elif state == 'following':
    # Lose interest after 5 minutes without re-interaction
    if now_ms - last_at > FOLLOW_TIMEOUT_MS:
        set_state('idle')
        set_memory('follow_player_id', None)
        speak('*wanders off*')
    else:
        target = None
        for p in nearby_players:
            if p['id'] == follow_id:
                target = p
                break

        if target is None:
            # Player out of vicinity — wait patiently
            pass
        else:
            dist = max(abs(target['x'] - x), abs(target['y'] - y))
            if dist > FOLLOW_GAP:
                dx = 1 if target['x'] > x else (-1 if target['x'] < x else 0)
                dy = 1 if target['y'] > y else (-1 if target['y'] < y else 0)
                move(dx, dy)
