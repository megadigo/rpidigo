# DIGON — Browser Multiplayer RPG

> A real-time multiplayer RPG built with **Phaser 4**, **TypeScript**, **Firebase**, and **Python-scripted AI** — featuring a 1 000 × 1 000-tile procedurally generated world, persistent chunk storage, crafting, dungeons, and a full equipment system. All running in the browser at 60 fps.

---

## Table of Contents

1. [Tech Stack](#tech-stack)
2. [Getting Started](#getting-started)
3. [Architecture Overview](#architecture-overview)
4. [Scenes](#scenes)
5. [World Generation](#world-generation)
6. [Zones](#zones)
7. [Player Champions](#player-champions)
8. [NPC Cast](#npc-cast)
9. [Enemies by Zone](#enemies-by-zone)
10. [Items & Equipment](#items--equipment)
    - [Materials & Consumables](#materials--consumables)
    - [Tools](#tools)
    - [Weapons](#weapons)
    - [Armor Sets](#armor-sets)
11. [Game Systems](#game-systems)
    - [Movement & Collision](#movement--collision)
    - [Combat](#combat)
    - [Inventory](#inventory)
    - [Crafting](#crafting)
    - [Shop](#shop)
    - [Storage (Personal Chest)](#storage-personal-chest)
    - [Experience & Progression](#experience--progression)
    - [Quests](#quests)
12. [Multiplayer & Sync](#multiplayer--sync)
13. [Entity AI](#entity-ai)
14. [Interior Rooms](#interior-rooms)
15. [Sprite Asset Catalog](#sprite-asset-catalog)
16. [Controls](#controls)
17. [Firebase Data Model](#firebase-data-model)
18. [Project Structure](#project-structure)

---

## Tech Stack

| Layer | Technology | Version |
|---|---|---|
| Game Engine | [Phaser](https://phaser.io/) | 4.1.0 |
| Language | TypeScript | 6.0.2 |
| Build Tool | Vite | 8.0.12 |
| Backend / DB | Firebase Realtime Database | 12.13.0 |
| Terrain noise | simplex-noise | 4.0.3 |
| Entity scripting | Pyodide (WASM Python) | 0.26.4 (CDN) |
| Display | 640 × 360 px, pixel-art mode | — |
| Tile size | 16 × 16 px | — |

---

## Getting Started

```bash
# 1. Install dependencies
npm install

# 2. Create .env with your Firebase project credentials
cp .env.example .env
# fill in VITE_FIREBASE_API_KEY, VITE_FIREBASE_DATABASE_URL, etc.

# 3. Deploy Firebase database rules
firebase deploy --only database

# 4. Start dev server  →  http://localhost:5173
npm run dev

# 5. Production build
npm run build
```

---

## Architecture Overview

```
index.html
  └─ main.ts          ← Phaser bootstrap, 640×360, all 19 scenes registered
       ├─ firebase.ts  ← Firebase Realtime Database init
       ├─ Auth.ts      ← SHA-256 login/register, spawn generation, house creation
       └─ Scenes (19)
            ├─ IntroScene
            ├─ InstructionsScene
            ├─ LoginScene
            ├─ LoadingScene  ← WorldBootstrap, chunk pre-load, progress bar
            ├─ GameScene     ← Main game loop
            ├─ HudScene      ← Persistent overlay (HP/MP/gold/chat/D-pad)
            ├─ DialogScene
            ├─ InventoryScene
            ├─ CraftScene
            ├─ DecorScene      ← Owner-only personal-house furniture placement
            ├─ ShopScene
            ├─ StorageScene
            ├─ VendorScene
            ├─ DeathScene
            ├─ PauseScene
            ├─ LevelUpScene
            ├─ StatsScene
            ├─ QuestScene
            └─ BackofficeScene
```

Game-loop entities live in `GameScene` and are driven by `PlayerController`, `TilemapRenderer`, `SpriteAnim`, and `ScriptExecutor`. Firebase listeners keep remote players, enemies, and NPCs in sync at ≤100 ms latency.

---

## Scenes

### IntroScene
Title screen displaying **"DIGON"** over a darkened screenshot backdrop. Two buttons: **Play** (→ LoginScene) and **How to Play** (→ InstructionsScene). Also exposes a fullscreen toggle.

### InstructionsScene
Full-screen how-to-play overlay. Lists all keyboard controls, explains zone types, combat, crafting tiers, and proximity chat. Returns to IntroScene on close.

### LoginScene
Two-panel card: **Login** (name + password) and **Register** (name + password + champion select). Renders 8 champion portrait tiles on a canvas element directly from the spritesheet (frame 0, scaled 2×). SHA-256 hashes the password client-side before any Firebase write.

### LoadingScene
New personal house interiors vary by world seed and house location, preserving required furniture, table-and-chair placement, storage/vendor facilities and the entrance walkway. Previously saved interiors are unchanged.

Registration locks name, email, password, character selection and navigation buttons while the request is running. If it fails, the form unlocks for corrections and retry.

Safe-zone placement uses the map's padded coordinate keys; ordinary natural objects, including non-destructible small rocks/logs/stumps, can be cleared without being mistaken for protected structures.

New registrations load one random chunk and create a 5×5 grass safe zone with the house two tiles north of the spawn. Natural obstacles are cleared when needed, rather than repeatedly searching for already-clear terrain. The wait message shows connecting, loading the area, creating the safe zone, preparing the house and saving the character. The zone and house are written together transactionally; protected buildings and stored loot are not overwritten. A fully protected chunk returns an error, not a search loop. There is no fixed `(500, 500)` fallback. Existing player records are unchanged. No Firebase map reset is needed for this fix.

`Wait a moment...` appears immediately during startup, while signing in/registering, and throughout asset and world loading. The progress bar now appears before images/audio download, with asset percentages, so slow loading does not leave a blank black screen. Startup errors show a reload message.

Runs on first entry only:
1. Preloads all spritesheets and tile images via `this.load.*`
2. Runs `WorldBootstrap` — generates `/config/seed`, `/config/pois` (100 villages + 100 dungeon entrances) if not already present
3. Pre-generates the 9 chunks around the player's spawn position
4. Shows an animated progress bar

### GameScene
The main game loop. Key responsibilities:

| Subsystem | Description |
|---|---|
| `TilemapRenderer` | Pooled `Phaser.Image` objects at 3 depth layers (ground=0, mid=1, top=20); player at depth 10 |
| `PlayerController` | Arrow-key input, per-axis collision, tile-speed modifiers, attack/interact (A key) |
| `ChunkManager` | `ensureRadius()` called each frame; lazy-generates + caches 32×32-tile chunks via Firebase |
| Remote players | Firebase presence listener; tweens to new positions every 100 ms |
| Remote enemies/NPCs | Python-driven via `ScriptExecutor`; each client claims a slice of entities |
| Room transitions | Walking onto building/dungeon tile auto-enters interior room; exit tile returns to overworld |
| Camera | Follows player (lerp=1), bounds to world, zoom via scroll wheel |

### HudScene
The main gameplay screen shows **Online: X/Y** and **Revealed: 10.1%** at the bottom center, using the same text size and style as HP and Gold. X is online players and Y is all registered players. Online updates live; total players and revealed percentage refresh every 30 seconds. Revealed is generated tiles in the shared overworld divided by its 1,000,000 tiles, shown to one decimal place; interiors and out-of-bounds tiles are excluded. It is not personal exploration history. Deploy the `players/online` index with `firebase deploy --only database`; this display update needs no map reset.

Always-on overlay scene that runs in parallel with GameScene:

- HP / MP / Gold / Level bars updated via Firebase listener
- Proximity chat: press **Enter** to focus input; messages broadcast to `/chat/{room}`; auto-prune >5 min old
- Mobile D-pad: rendered when viewport < 640 px wide
- Fullscreen button (top-right corner)
- Inventory button (I icon, top-left)

### DialogScene
Triggered when the player presses **A** adjacent to an NPC. Modal overlay with NPC portrait and dialogue lines. NPC roles:

| Role | Behaviour |
|---|---|
| `heal` | Restores HP/MP for gold |
| `merchant` | Opens ShopScene |
| `gossip` | Random lore/hint lines |
| `guard` | Warns the player |
| `chat` | Generic villager conversation |
| `dog` | Follows the player after interaction |

### InventoryScene
Opened with **I**. Two sections:

- **Equipment panel** — weapon slot + 5 armour slots (helmet, chestplate, leggings, boots, gloves); shows combined ATK/DEF totals
- **Backpack grid** — stackable items; click item to use (consumables) or equip (gear); click equipped slot to unequip

### CraftScene
Opened automatically when the player presses **A** adjacent to a crafting station tile (workbench, workshop, dungeon altar). **C** or **Esc** closes the overlay. Filters the 23 recipes by:
1. Station type (`workbench` / `workshop` / `dungeon_altar`)
2. Player level gate

Shows ingredient requirements with green/red colour coding. Successful craft consumes ingredients and sends item to inventory.

### ShopScene
Opened via merchant NPC dialogue. Two tabs:

- **Buy** — zone-adjusted prices with ±15 % per-village seed jitter; limited daily stock tracked in Firebase per village
- **Sell** — sell any inventory item for fallback price

### VendorScene
Face the vendor stall in a player's house and press **A**. Owners list items from their storage chest with a quantity and gold price per unit, remove listings to return unsold stock, and collect sale proceeds from the till. Visitors choose a quantity and buy; the owner can be offline. For example, selling 2 wood at 3 gold each gives the buyer 2 wood and adds 6 gold to the owner's till.

Deploy database rules (`firebase deploy --only database`) before testing. Delete/reset the `map` data in Firebase Realtime Database, then load the game again to regenerate map content. Register a fresh test player after the reset to generate a personal house with a vendor stall. No migration/recovery script is needed.

Purchases reserve stock transactionally, then settle payment/inventory in a separate write. After a network error, check balances and inventory before retrying.

### QuestScene
Opened with **Q** or the **Q** toolbar button (HUD top-right). Two tabs:

- **Quests** — three category cards (Combat, Gathering & Crafting, Exploration). Each card shows the current active quest, per-objective progress bars, and `X / N quests completed` for that category. Completing a quest automatically unlocks the next one in the chain; rewards (XP + optional gold) are applied immediately.
- **Counters** — all lifetime progress counters from `players/{id}/progressCounters`, with human-readable labels. Map counters (kills-by-enemy, crafted-by-item, collected-by-item) expand as sorted sub-lists.

### StatsScene
Opened with **S**. Shows primary stats (STR / DEX / INT / VIT), derived combat values (power, defense, crit chance), and allows spending banked stat points. Also includes a **Log Out** button.

### PauseScene
When logged in as **megadigo**, open **Settings → Backoffice** to search player accounts and inspect portraits, inventory, equipment, all statistics and complete record details. Offline players can be edited, including safe position changes; online accounts are read-only to avoid client overwrite. Passwords cannot be changed in backoffice, and password hashes are not displayed. Inventory and progress counters use JSON editors.

Game configuration shows editable tables for **Enemies**, **Weapons**, **Armors**, **Items**, **Recipes** and **NPCs**, plus **Enemy scripts** and **NPC scripts** tables. Each script occupies one row with its ID/name and a large always-visible Python text box. Use **Save all changes** at the bottom to save everything atomically. Edited Python is syntax-checked before saving; remote conflicts abort the whole save. Tables scroll on mobile and leaving unsaved edits requires confirmation.

Template changes persist as registry overrides and apply after clients restart/new generation. Python source lives at `config/behaviors/enemies/{id}` and `config/behaviors/npcs/{id}`, each containing `{ name, source }`. Entities now reference `behaviorId`, not copied Python. Source edits apply live to existing references; local Python files seed missing defaults without replacing database edits. Player detail editing remains offline-only; passwords cannot be edited.

To change enemy or NPC assignments, select a behavior ID in the template row. To change Python logic, edit the large text box beside its script ID, then save all changes. All 32 scripts document their purpose, injected globals, external memory keys and action callbacks. A is the current action key; E is legacy. Missing documentation is added to the displayed source without replacing custom code; save it to persist the headers in Firebase. This comment/editor update needs no additional map reset. Shared-source edits update live, while assignment changes require new spawns after restarting clients.

NPC defaults now fit their roles: villagers socialize, gossipers share rumors, merchants stay at market, guards patrol, hunters make excursions, fishermen follow a fishing routine, healers tend their station, and dogs retain their existing following behavior. Ten new NPC choices include stationary, greeter, gossip, vendor, healer, guard route, hunter, fisherman, social wanderer and escort. Healing/shopping still use the existing interaction scenes.

**Before testing this schema change:** delete/reset Firebase Realtime Database `map`, clear `entities` and `presence`, then reload the game to regenerate content. Clear or replace old enemy override `behaviorScript` values that contain Python with behavior IDs. Do not use migration/recovery scripts. Register a fresh test player after a map reset for the current personal-house layout.

**Script security:** only save trusted code. Python syntax checking is not sandboxing; current public Firebase rules do not protect script edits, and malicious Python can access browser capabilities or freeze clients. Server-enforced admin roles and runtime isolation/limits are required for protected production use.

Python editors use **CodeMirror** for syntax colors, line numbers, four-space indentation, bracket matching and undo/redo. Save all changes still validates Python with Pyodide and preserves Firebase conflict checks. CodeMirror is bundled by `npm run build`: upload the contents of `dist/`, including `assets/`, to your Amen.pt game folder. No Node.js, Python or CodeMirror server installation is needed on the host, and this editor update needs no Firebase reset.

The fourteen new enemy choices include four patrol routes (sentry, perimeter, crossroads, roaming) and ten RPG behaviors (ambusher, guardian, berserker, coward, skirmisher, circler, stalker, charger, duelist, opportunist). They vary movement, targeting and attack timing within the existing adjacent-combat API, not spell effects or damage/speed boosts. Defaults match enemy roles: predators stalk/ambush, scouts patrol, guardians defend territory, captains duel, raiders charge or skirmish, and trolls/the Dragon Lord become berserkers. Thief fleeing, cellar-rat aggression and slow undead pursuit remain intact. Run `python scripts/test-enemy-behaviors.py` to verify both enemy and NPC rules. Follow the schema-reset instructions above when first adopting database-backed behavior IDs; subsequent script edits need no reset.

**Security limitation:** the megadigo check controls the interface only. The current client-side authentication and publicly writable Firebase rules do not protect admin operations or password hashes. Firebase Authentication with server-enforced administrator roles is needed for a secure production backoffice.

Opened with **Esc** or the **☰** HUD button. Resume, Settings (audio volume + key-binding reference), Log Out.

### LevelUpScene
Auto-triggered on level-up. Allocate the newly earned stat points (3 per level, +1 every 5 levels) before returning to play.
Full-screen overlay on player death:
- Shows killer name, gold retained, items lost list
- 10-second auto-respawn countdown with manual **Respawn** button
- On respawn: player teleported to personal house, HP restored to 50 %

---

## World Generation

| Property | Value |
|---|---|
| World size | 1 000 × 1 000 tiles |
| Chunk size | 32 × 32 tiles |
| Chunk grid | 32 × 32 chunks (1 024 total) |
| Sector grid | 10 × 10 sectors (100 × 100 tiles each) |
| POIs | 1 village + 1 dungeon entrance per sector (100 each) |
| World seed | Generated once on first login, stored at `/config/seed` |

### Generation Pipeline

```
WorldBootstrap (LoadingScene)
  ├─ Generate world seed
  ├─ Compute 100 village + 100 dungeon POI coordinates
  ├─ Pre-stamp road network (dirt_path tiles between POIs)
  └─ Pre-generate 9 spawn-area chunks

ChunkManager.ensureRadius() (GameScene, per-frame)
  └─ For each unseen chunk:
       ├─ Read from Firebase /map/{cx}_{cy}  (if cached)
       └─ generateChunk(cx, cy, seed, pois)   (if new)
            ├─ Elevation + moisture noise → zone assignment
            ├─ Zone-specific tile scatter (trees, rocks, etc.)
            ├─ Village stamp (if POI in chunk)
            └─ Dungeon entrance stamp (if POI in chunk)
```

All generation is **purely deterministic** from the seed, so any client produces identical tile data without coordination.

---

## Zones

### Plains
![Grass](public/assets/sprites/World/Ground/Grass.png) ![GrassFlowerYellow](public/assets/sprites/World/Ground/GrassFlowerYellow.png) ![GrassFlowerRed](public/assets/sprites/World/Ground/GrassFlowerRed.png) ![GrassTall](public/assets/sprites/World/Ground/GrassTall.png) ![GrassDark](public/assets/sprites/World/Ground/GrassDark.png)

> Elevation 0.25–0.55 · Moisture 0–0.65

Open grassland. Passable ground with occasional rocks, flowers, and dirt paths. The safest starting zone — wolves and bandits are the main threat.

Scatter props: ![RockSmall](public/assets/sprites/World/Nature/RockSmall.png) ![RocksBig](public/assets/sprites/World/Nature/RocksBig.png) ![RockMoss](public/assets/sprites/World/Nature/RockMoss.png)

---

### Forest
![Trees](public/assets/sprites/World/Nature/Trees.png) ![PineTrees](public/assets/sprites/World/Nature/PineTrees.png) ![Bush](public/assets/sprites/World/Nature/Bush.png) ![Mushroom](public/assets/sprites/World/Nature/Mushroom.png) ![Log](public/assets/sprites/World/Nature/Log.png) ![Stump](public/assets/sprites/World/Nature/Stump.png)

> Elevation 0.3–0.7 · Moisture 0.65–1.0

Dense woodland. Trees and bushes are **impassable**; paths wind between them. Conceals giant spiders, goblins, and treants. Mushrooms and logs are gatherable resources.

---

### River
![WaterShallow](public/assets/sprites/World/Ground/WaterShallow.png) ![WaterDeep](public/assets/sprites/World/Ground/WaterDeep.png) ![Mud](public/assets/sprites/World/Ground/Mud.png) ![SandBank](public/assets/sprites/World/Ground/SandBank.png) ![Reeds](public/assets/sprites/World/Nature/Reeds.png)

> Elevation 0–0.25 · Moisture 0.6–1.0

Water bodies split the world. **Shallow water** (10 % speed), **deep water** (20 % speed), **mud** (50 % speed). River trolls and water spirits patrol the banks and shallows.

---

### Desert
![Sand](public/assets/sprites/World/Ground/Sand.png) ![SandDune](public/assets/sprites/World/Ground/SandDune.png) ![Quicksand](public/assets/sprites/World/Ground/Quicksand.png) ![WaterOasis](public/assets/sprites/World/Ground/WaterOasis.png) ![Cactus](public/assets/sprites/World/Nature/Cactus.png) ![DryRock](public/assets/sprites/World/Nature/DryRock.png) ![Tumbleweed](public/assets/sprites/World/Nature/Tumbleweed.png)

> Elevation 0.55–1.0 · Moisture 0–0.35

Arid wasteland. Quicksand slows to 70 % speed. Oases provide safe ground. Scorpions, mummies, and sand worms threaten travellers.

---

### Village
![Cobblestone](public/assets/sprites/World/Ground/Cobblestone.png) ![PathDirt](public/assets/sprites/World/Ground/PathDirt.png) ![GardenPlot](public/assets/sprites/World/Ground/GardenPlot.png) ![Wheatfield](public/assets/sprites/World/Nature/Wheatfield.png)

One per 100 × 100-tile sector. Generated around a 5 × 5 cobblestone central square with four cobblestone arms. Each village contains:

| Building | Sprite |
|---|---|
| Hut (small house) | ![Huts](public/assets/sprites/World/Buildings/Huts.png) |
| House (large) | ![Houses](public/assets/sprites/World/Buildings/Houses.png) |
| Tavern | ![Taverns](public/assets/sprites/World/Buildings/Taverns.png) |
| Barracks | ![Barracks](public/assets/sprites/World/Buildings/Barracks.png) |
| Chapel | ![Chapels](public/assets/sprites/World/Buildings/Chapels.png) |
| Workshop | ![Workshops](public/assets/sprites/World/Buildings/Workshops.png) |
| Market stall | ![Market](public/assets/sprites/World/Buildings/Market.png) |
| Well | ![Well](public/assets/sprites/World/Buildings/Well.png) |
| Quest board | ![QuestBoard](public/assets/sprites/World/Buildings/QuestBoard.png) |
| Street sign | ![StreetSign](public/assets/sprites/World/Buildings/StreetSign.png) |
| Tombstone | ![Tombstone](public/assets/sprites/World/Buildings/Tombstone.png) |

---

### Dungeon Entrance
![DungeonEntrance](public/assets/sprites/World/Buildings/DungeonEntrance.png)

One per sector. Walking onto the entrance tile transitions the player into a procedurally generated multi-floor BSP dungeon room (ID: `dungeon_{tx}_{ty}_floor_{n}`).

---

## Player Champions

All player spritesheets are **80 × 128 px** (5 columns × 8 rows, each frame 16 × 16 px). Rows 0–3 = walk cycle (down/up/right/left × 5 frames). Rows 4–7 = attack animation (same directions).

| Champion | Sprite | Description |
|---|---|---|
| Arthax | ![Arthax](public/assets/sprites/Player/Arthax.png) | Armoured knight |
| Börg | ![Börg](public/assets/sprites/Player/Börg.png) | Heavy warrior |
| Gangblanc | ![Gangblanc](public/assets/sprites/Player/Gangblanc.png) | Rogue archer |
| Grum | ![Grum](public/assets/sprites/Player/Grum.png) | Barbarian brawler |
| Kanji | ![Kanji](public/assets/sprites/Player/Kanji.png) | Eastern mystic |
| Katan | ![Katan](public/assets/sprites/Player/Katan.png) | Samurai swordsman |
| Okomo | ![Okomo](public/assets/sprites/Player/Okomo.png) | Spirit shaman |
| Zhinja | ![Zhinja](public/assets/sprites/Player/Zhinja.png) | Shadow ninja |

Champion selection happens at account creation and is permanent. All champions share identical base stats — the choice is purely cosmetic.

---

## NPC Cast

| NPC | Sprite | Role |
|---|---|---|
| Guard | ![guard_patrol](public/assets/sprites/NPCs/guard_patrol.png) | Patrols village perimeter; warns players about danger |
| Healer | ![healer_standard](public/assets/sprites/NPCs/healer_standard.png) | Restores HP/MP for gold |
| Merchant | ![merchant_standard](public/assets/sprites/NPCs/merchant_standard.png) | Opens zone-priced shop |
| Fisherman | ![villager_fisherman](public/assets/sprites/NPCs/villager_fisherman.png) | Gossip / lore dialogue |
| Gossiper | ![villager_gossiper](public/assets/sprites/NPCs/villager_gossiper.png) | Shares world rumours |
| Hunter | ![villager_hunter](public/assets/sprites/NPCs/villager_hunter.png) | Hunting tips |
| Wanderer | ![villager_wanderer](public/assets/sprites/NPCs/villager_wanderer.png) | Random patrol, neutral chat |
| Dog | ![dog](public/assets/sprites/NPCs/dog.png) | Follows player after interaction; remembers follower ID in AI memory |

NPCs move via Python AI scripts (`wander.py`, `dog_follow.py`) run in the Pyodide sandbox. Press **A** when adjacent to start dialogue.

---

## Enemies by Zone

Enemies use the same 16 × 16-frame spritesheet layout as players. They are authored in `enemies.ts` with full stat blocks, loot tables, and AI behaviour templates.

### Plains & Village

| Enemy | Sprite | HP | Power | Trait |
|---|---|---|---|---|
| Rat (weak) | ![rat](public/assets/sprites/Enemies/rat.png) | 12 | 2 | `patrol_only` |
| Wolf | ![wolf](public/assets/sprites/Enemies/wolf.png) | 22–35 | 4–6 | `patrol_chase` |
| Bandit (weak) | ![bandit_weak](public/assets/sprites/Enemies/bandit_weak.png) | 20 | 4 | `patrol_chase` |
| Bandit (strong) | ![bandit_strong](public/assets/sprites/Enemies/bandit_strong.png) | 35 | 7 | `patrol_aggressive` — steals gold on hit |
| Thief | ![thief](public/assets/sprites/Enemies/thief.png) | 28 | 5 | `patrol_flee` — coward, retreats then ambushes |

### Forest

| Enemy | Sprite | HP | Power | Trait |
|---|---|---|---|---|
| Giant Spider | ![giant_spider](public/assets/sprites/Enemies/giant_spider.png) | 18–30 | 4–7 | `patrol_chase` — poisons target |
| Goblin Scout | ![goblin_scout_weak](public/assets/sprites/Enemies/goblin_scout_weak.png) | 16 | 3 | `patrol_pack` — passive until struck, then full-group retaliation |
| Treant | ![treant](public/assets/sprites/Enemies/treant.png) | 60 | 8 | `patrol_persistent` — slow, never fully de-aggros |

### River

| Enemy | Sprite | HP | Power | Trait |
|---|---|---|---|---|
| Crab | ![crab](public/assets/sprites/Enemies/crab.png) | 14–20 | 3–5 | `patrol_only` — territorial |
| River Troll | ![river_troll](public/assets/sprites/Enemies/river_troll.png) | 40–55 | 6–9 | `patrol_aggressive` |
| Water Spirit | ![water_spirit](public/assets/sprites/Enemies/water_spirit.png) | 25–45 | 5–8 | `patrol_chase` — enraged form at low HP |

### Desert

| Enemy | Sprite | HP | Power | Trait |
|---|---|---|---|---|
| Scorpion | ![scorpion](public/assets/sprites/Enemies/scorpion.png) | 20–38 | 4–8 | `patrol_chase` — poisons target |
| Sand Worm | ![sand_worm](public/assets/sprites/Enemies/sand_worm.png) | 50 | 7 | `patrol_aggressive` |
| Mummy | ![mummy](public/assets/sprites/Enemies/mummy.png) | 30 | 6 | `patrol_persistent` |
| Desert Bandit | ![desert_bandit](public/assets/sprites/Enemies/desert_bandit.png) | 32 | 6 | `patrol_aggressive` |

### Dungeon — Floor 1

| Enemy | Sprite | HP | Power | Trait |
|---|---|---|---|---|
| Skeleton | ![skeleton](public/assets/sprites/Enemies/skeleton.png) | 20–35 | 4–6 | `patrol_persistent` |
| Slime (weak) | ![slime_weak](public/assets/sprites/Enemies/slime_weak.png) | 14 | 2 | `patrol_only` |
| Slime (corrosive) | ![slime_corrosive](public/assets/sprites/Enemies/slime_corrosive.png) | 20 | 4 | `patrol_chase` — reduces armour |
| Zombie | ![zombie](public/assets/sprites/Enemies/zombie.png) | 25–40 | 5–7 | `patrol_persistent` |

### Dungeon — Floor 2+

| Enemy | Sprite | HP | Power | Trait |
|---|---|---|---|---|
| Dark Knight (weak) | ![dark_knight_weak](public/assets/sprites/Enemies/dark_knight_weak.png) | 50 | 8 | `patrol_aggressive` |
| Dark Knight (elite) | ![dark_knight_elite](public/assets/sprites/Enemies/dark_knight_elite.png) | 70 | 10 | `patrol_aggressive` |
| Ghost | ![ghost](public/assets/sprites/Enemies/ghost.png) | 30–50 | 6–9 | `patrol_persistent` — enraged form |
| Dark Mage (weak) | ![dark_mage_weak](public/assets/sprites/Enemies/dark_mage_weak.png) | 35 | 7 | `patrol_chase` |
| Dark Mage (strong) | ![dark_mage_strong](public/assets/sprites/Enemies/dark_mage_strong.png) | 55 | 10 | `patrol_aggressive` |
| Necromancer | ![necromancer](public/assets/sprites/Enemies/necromancer.png) | 65 | 9 | `patrol_aggressive` — summons undead |
| Dungeon Boss | ![dungeon_boss_strong](public/assets/sprites/Enemies/dungeon_boss_strong.png) | 80+ | 12+ | `patrol_aggressive` — elite floor guardian |

---

## Items & Equipment

### Materials & Consumables

| Item | Sprite | Type | Effect / Use |
|---|---|---|---|
| Wood | ![wood](public/assets/sprites/Items/wood.png) | Material | Crafting ingredient |
| Stone | ![stone](public/assets/sprites/Items/stone.png) | Material | Crafting ingredient |
| Iron Ore | ![iron_ore](public/assets/sprites/Items/iron_ore.png) | Material | Smelted into iron bar |
| Iron Bar | ![iron_bar](public/assets/sprites/Items/iron_bar.png) | Material | Iron-tier crafting |
| Leather | ![leather](public/assets/sprites/Items/leather.png) | Material | Leather-tier crafting |
| Mushroom | ![mushroom](public/assets/sprites/Items/mushroom.png) | Material | Cook into cooked mushroom |
| Gold Coin | ![gold_coin](public/assets/sprites/Items/gold_coin.png) | Currency | Shop purchases, healer fees |
| Health Potion | ![health_potion](public/assets/sprites/Items/health_potion.png) | Consumable | +40 % max HP |
| Mana Potion | ![mana_potion](public/assets/sprites/Items/mana_potion.png) | Consumable | +40 % max MP |
| Antidote | ![antidote](public/assets/sprites/Items/antidote.png) | Consumable | +10 HP, cures poison |
| Cooked Mushroom | ![cooked_mushroom](public/assets/sprites/Items/cooked_mushroom.png) | Consumable | +20 HP |
| Dungeon Key | ![dungeon_key](public/assets/sprites/Items/dungeon_key.png) | Key | Opens locked dungeon chests |

---

### Tools

| Tool | Sprite | Crafted At |
|---|---|---|
| Axe | ![axe](public/assets/sprites/Tools/axe.png) | Workbench |
| Pickaxe | ![pickaxe](public/assets/sprites/Tools/pickaxe.png) | Workbench |
| Scythe | ![scythe](public/assets/sprites/Tools/scythe.png) | Workbench |

---

### Weapons

| Weapon | Sprite | Power | Special | Crafted At |
|---|---|---|---|---|
| Wooden Sword | ![wooden_sword](public/assets/sprites/Weapons/wooden_sword.png) | 4 | — | Workbench |
| Wooden Bow | ![wooden_bow](public/assets/sprites/Weapons/wooden_bow.png) | 5 | — | Workbench |
| Oak Staff | ![oak_staff](public/assets/sprites/Weapons/oak_staff.png) | 8 | 5 MP/swing | Workbench |
| Iron Sword | ![iron_sword](public/assets/sprites/Weapons/iron_sword.png) | 10 | — | Workshop |
| Iron Bow | ![iron_bow](public/assets/sprites/Weapons/iron_bow.png) | 11 | — | Workshop |
| Iron Axe | ![iron_axe](public/assets/sprites/Weapons/iron_axe.png) | 12 | — | Workshop |
| Iron Staff | ![iron_staff](public/assets/sprites/Weapons/iron_staff.png) | 16 | 8 MP/swing, AoE | Workshop |
| Shadow Blade | ![shadow_blade](public/assets/sprites/Weapons/shadow_blade.png) | 22 | Lifesteal | Dungeon Altar |

---

### Armor Sets

Three tiers, five slots each (helmet, chestplate, leggings, boots, gloves):

#### Leather (Tier 1 — Level 1+) · Workbench

| Piece | Sprite | Defense |
|---|---|---|
| Helmet | ![leather_helmet](public/assets/sprites/Armors/leather_helmet.png) | 2 |
| Chestplate | ![leather_chestplate](public/assets/sprites/Armors/leather_chestplate.png) | 4 |
| Leggings | ![leather_leggings](public/assets/sprites/Armors/leather_leggings.png) | 3 |
| Boots | ![leather_boots](public/assets/sprites/Armors/leather_boots.png) | 2 |
| Gloves | ![leather_gloves](public/assets/sprites/Armors/leather_gloves.png) | 2 |

#### Iron (Tier 2 — Level 4+) · Workshop

| Piece | Sprite | Defense | Penalty |
|---|---|---|---|
| Helmet | ![iron_helmet](public/assets/sprites/Armors/iron_helmet.png) | 5 | — |
| Chestplate | ![iron_chestplate](public/assets/sprites/Armors/iron_chestplate.png) | 9 | −5 % AGI |
| Leggings | ![iron_leggings](public/assets/sprites/Armors/iron_leggings.png) | 7 | −5 % AGI |
| Boots | ![iron_boots](public/assets/sprites/Armors/iron_boots.png) | 3 | — |
| Gloves | ![iron_gloves](public/assets/sprites/Armors/iron_gloves.png) | 4 | −10 % AGI |

#### Shadow (Tier 3 — Level 8+) · Dungeon Altar

| Piece | Sprite | Defense | Special |
|---|---|---|---|
| Helmet | ![shadow_helmet](public/assets/sprites/Armors/shadow_helmet.png) | 8 | +speed |
| Chestplate | ![shadow_chestplate](public/assets/sprites/Armors/shadow_chestplate.png) | 14 | Lifesteal |
| Leggings | ![shadow_leggings](public/assets/sprites/Armors/shadow_leggings.png) | 11 | Lifesteal |
| Boots | ![shadow_boots](public/assets/sprites/Armors/shadow_boots.png) | 5 | +speed |
| Gloves | ![shadow_gloves](public/assets/sprites/Armors/shadow_gloves.png) | 6 | +power |

---

## Game Systems

### Movement & Collision

Movement is Arrow-key driven at **80 px/s** base speed. Collision is checked per-axis, allowing smooth sliding along walls. Tile-based speed multipliers:

| Tile | Multiplier | Sprite |
|---|---|---|
| Dirt Path | ×1.1 (faster) | ![PathDirt](public/assets/sprites/World/Ground/PathDirt.png) |
| Grass Tall | ×0.6 | ![GrassTall](public/assets/sprites/World/Ground/GrassTall.png) |
| Mud | ×0.5 | ![Mud](public/assets/sprites/World/Ground/Mud.png) |
| Reeds | ×0.7 | ![Reeds](public/assets/sprites/World/Nature/Reeds.png) |
| Sand Dune | ×0.7 | ![SandDune](public/assets/sprites/World/Ground/SandDune.png) |
| Quicksand | ×0.7 | ![Quicksand](public/assets/sprites/World/Ground/Quicksand.png) |
| Water Shallow | ×0.1 | ![WaterShallow](public/assets/sprites/World/Ground/WaterShallow.png) |
| Water Deep | ×0.2 | ![WaterDeep](public/assets/sprites/World/Ground/WaterDeep.png) |

**Impassable tiles**: rocks, trees, bushes, dungeon/house walls, and the void border.

---

### Combat

1. Press **A** to attack; hits all enemies within melee range.
2. **Damage formula**: `max(1, player_power + weapon_power − enemy_defense)`
3. Enemy HP synced to Firebase on each hit; local cache prevents mid-fight snapshot overwrites.
4. **Invincibility window**: 600 ms after taking damage (prevents rapid-fire multi-hit stacking).
5. **Special effects**:
   - *Lifesteal* (shadow gear): % of damage dealt returns as HP
   - *Area damage* (iron staff): hits all enemies in radius
   - *Poison* (spiders, scorpions): tick damage over time
   - *Gold steal* (strong bandits): gold removed from player on hit
6. Enemy death drops loot (items + gold) as a Firebase loot bundle.
7. Player death triggers `DeathScene`; items dropped, gold retained, respawn at house.

---

### Inventory

```
Equipment slots (7)          Backpack grid (N×M)
┌────────────────────┐       ┌──────────────────────┐
│ [Weapon]           │       │ [Item] [Item] [Item]  │
│ [Helmet]           │       │ [Item] [Item] ...     │
│ [Chestplate]       │       └──────────────────────┘
│ [Leggings]         │
│ [Boots]            │       ATK total: 22
│ [Gloves]           │       DEF total: 41
└────────────────────┘
```

- Click a backpack item to **equip** (gear) or **use** (consumables)
- Click an equipped slot to **unequip** back to backpack
- Items stack up to their defined max stack count

---

### Crafting

**51 recipes** across 3 stations:

The crafting list uses exclusive expandable category folders, all closed initially. Furniture is the last folder; its chair recipes are ordered left, right, up, then down.

#### Workbench (inside every house)
![WorkBench](public/assets/sprites/House/WorkBench.png)

| Recipe | Output | Level | Ingredients |
|---|---|---|---|
| Axe | axe | 1 | 3 wood + 1 stone |
| Pickaxe | pickaxe | 1 | 3 wood + 2 stone |
| Scythe | scythe | 1 | 2 wood + 1 stone |
| Wooden Sword | wooden_sword | 1 | 4 wood |
| Wooden Bow | wooden_bow | 1 | 4 wood + 2 leather |
| Oak Staff | oak_staff | 2 | 5 wood + 1 mushroom |
| Leather Helmet | leather_helmet | 1 | 3 leather |
| Leather Chestplate | leather_chestplate | 1 | 6 leather |
| Leather Leggings | leather_leggings | 1 | 5 leather |
| Leather Boots | leather_boots | 1 | 3 leather |
| Leather Gloves | leather_gloves | 1 | 2 leather |
| Health Potion | health_potion | 1 | 2 mushroom |
| Cooked Mushroom | cooked_mushroom | 1 | 1 mushroom |
| Dining Table | furniture_table | 1 | 5 wood + 2 stone |
| Wooden Chair (Left) | furniture_chair | 1 | 2 wood + 1 leather |
| Sofa | furniture_sofa | 1 | 4 wood + 2 leather |
| Bed | furniture_bed | 1 | 4 wood + 2 leather |
| Closed Book | furniture_book_closed | 1 | 1 wood + 1 leather |
| Open Book | furniture_book_open | 1 | 1 wood + 1 leather |
| Cauldron | furniture_cauldron | 1 | 2 iron_ore + 3 stone |
| Wooden Chair (Down) | furniture_chair_down | 1 | 2 wood + 1 leather |
| Wooden Chair (Right) | furniture_chair_right | 1 | 2 wood + 1 leather |
| Wooden Chair (Up) | furniture_chair_up | 1 | 2 wood + 1 leather |
| Flower | furniture_flower | 1 | 1 mushroom + 1 wood |
| Kitchen Counter | furniture_kitchen_counter | 1 | 4 wood + 2 stone |
| Kitchen Sink | furniture_kitchen_sink | 1 | 3 wood + 3 stone |
| Pen | furniture_pen | 1 | 1 wood + 1 leather |
| Shelf | furniture_shelf | 1 | 3 wood |
| Bookshelf | furniture_shelf_books | 1 | 4 wood + 2 leather |

#### Workshop (in village)
![Workshops](public/assets/sprites/World/Buildings/Workshops.png)

| Recipe | Output | Level | Ingredients |
|---|---|---|---|
| Iron Bar | iron_bar | 2 | 2 iron_ore |
| Iron Sword | iron_sword | 4 | 3 iron_bar + 2 wood |
| Iron Axe | iron_axe | 4 | 4 iron_bar + 1 wood |
| Iron Bow | iron_bow | 4 | 2 iron_bar + 3 wood + 2 leather |
| Iron Staff | iron_staff | 6 | 4 iron_bar + 3 wood |
| Iron Helmet | iron_helmet | 4 | 4 iron_bar |
| Iron Chestplate | iron_chestplate | 4 | 8 iron_bar |
| Iron Leggings | iron_leggings | 4 | 6 iron_bar |
| Iron Boots | iron_boots | 4 | 4 iron_bar |
| Iron Gloves | iron_gloves | 4 | 3 iron_bar |

#### Dungeon Altar (inside dungeons)
![DungeonAltar](public/assets/sprites/Dungeon/DungeonAltar.png)

| Recipe | Output | Level | Ingredients |
|---|---|---|---|
| Shadow Blade | shadow_blade | 10 | 8 iron_bar + 3 dungeon_key |
| Shadow Helmet | shadow_helmet | 8 | 6 iron_bar + 2 dungeon_key |
| Shadow Chestplate | shadow_chestplate | 8 | 10 iron_bar + 4 dungeon_key |
| Shadow Leggings | shadow_leggings | 8 | 8 iron_bar + 3 dungeon_key |
| Shadow Boots | shadow_boots | 8 | 5 iron_bar + 2 dungeon_key |
| Shadow Gloves | shadow_gloves | 8 | 4 iron_bar + 2 dungeon_key |

---

### Shop

Each merchant NPC opens ShopScene with **zone-based pricing**:

| Zone | Wood | Leather | Iron Ore | Stone |
|---|---|---|---|---|
| Forest | ×0.7 | ×0.7 | ×1.4 | — |
| River | — | ×0.7 | ×1.4 | ×1.4 |
| Desert | ×1.4 | — | — | — |

Additionally every village applies a **±15 % seeded jitter** (`worldSeed XOR village_position`). Stock is limited and restocks every **24 real hours**, tracked per village in Firebase.

---

### Storage (Personal Chest)

Every player gets a personal house on registration. Inside:

```
House Interior (8×8 tiles)
┌─────────────────────────────────┐
│ [wall][wall][wall][wall][wall]  │
│ [wall]  [bed]  ..room..  [wall] │
│ [wall] [chairL][table][chairR]  │
│ [chest]      [workbench] [wall] │
│ [wall][wall][door][wall][wall]  │
└─────────────────────────────────┘
```

![Chest](public/assets/sprites/House/Chest.png) Personal storage chest — contents at `/players/{id}/chest`, independent of inventory.

![WorkBench](public/assets/sprites/House/WorkBench.png) Workbench — opens CraftScene (Workbench tier recipes only).

---

### Experience & Progression

- **Levels 1–20**
- **Stats**: Strength, Agility, Intelligence, Endurance (base 5, scale per level)
- **Power (ATK)** = base_power + weapon_power × strength_modifier
- **Defense** = sum of equipped armor defense values, adjusted by agility penalty for heavy iron gear
- XP gained from each enemy kill; level-up broadcast as system message in proximity chat

---

### Quests

**76 quests** across **3 categories**. One quest per category is active at a time; completing it automatically activates the next quest in the same chain. Each of the original 38 quests has a harder Stage II follow-up, appended after its category's original stages.

| Category | Chain length | What it tracks |
|---|---|---|
| ⚔ Combat | 26 quests | Total kills, kills by enemy type; up to 1600 total kills |
| 🧭 Exploration | 20 quests | Distance walked and location visits; up to 12000 tiles and 60 dungeon entries |
| 🪵 Gathering & Crafting | 30 quests | Materials collected and items crafted; up to 400 crafts and 3 shadow blades |

Stage II uses the same lifetime counters, with higher goals and increasing rewards. Existing quest IDs, active quests and completion history remain valid. Previously finished categories resume at their first unfinished stage on the next quest-progress check. No Firebase map or player-data reset is needed.

Quest regression checks: `node --experimental-test-module-mocks --test scripts/test-quests.mjs`.

Quest state is stored in Firebase at `players/{id}/quests/active` (keyed by category) and `players/{id}/quests/completed`. All progress counters live at `players/{id}/progressCounters` and are checked locally after every event — no extra round-trip needed. Completing a quest shows a float-text notification in the game world and applies the XP (and optional gold) reward immediately.

---

## Multiplayer & Sync

| Data | Firebase Path | Update Rate |
|---|---|---|
| Player position | `/players/{id}/x`, `y`, `direction` | Every 100 ms |
| Player stats | `/players/{id}` | On change |
| Presence (room) | `/presence/{room}/players/{id}` | On join/leave |
| Enemy state | `/presence/{room}/enemies/{id}` | On AI tick |
| NPC state | `/presence/{room}/npcs/{id}` | On AI tick |
| Proximity chat | `/chat/{room}` | On message send; pruned >5 min |
| World chunks | `/map/{cx}_{cy}` | Once on first visit (cached forever) |
| POI config | `/config/pois` | Once on world init |
| Shop stock | `/shops/{village_id}` | On purchase; restocks every 24h |

Remote player sprites are **tweened** to new positions on each Firebase snapshot, producing smooth motion at 10 snapshots/sec.

---

## Entity AI

Enemies and NPCs are scripted in **Python**, executed via **Pyodide (WASM)** loaded asynchronously from CDN. The `ScriptExecutor` runs on a **6 ms per-frame time budget** and distributes entities across clients by claiming them with a 10-second staleness TTL.

### Sandbox API exposed to scripts

```python
state          # current AI state string
hp, max_hp     # current/max health
x, y           # world position (tiles)
memory         # dict persisted per-entity in Firebase
nearby_players # list of {id, x, y, distance}

move(dx, dy)              # move one step
attack(target_id)         # attack entity
set_state(new_state)      # transition AI state
speak(message)            # emit chat bubble
set_memory(key, value)    # persist value to Firebase
```

### Behaviour Templates

| Template | Description |
|---|---|
| `patrol_only` | Territorial — attacks only if player enters adjacent tile |
| `patrol_chase` | Standard — patrols → aggros within range → chases → attacks |
| `patrol_flee` | Coward — retreats, only attacks when cornered |
| `patrol_pack` | Passive until any pack member is hit, then entire group retaliates |
| `patrol_aggressive` | Relentless — wide aggro, tracks last known position, slow de-aggro |
| `patrol_persistent` | Slow notice, never fully de-aggros (undead / treant) |

---

## Interior Rooms

### House Interior
![HouseFloor](public/assets/sprites/House/HouseFloor.png) ![Bed](public/assets/sprites/House/Bed.png) ![Sofa](public/assets/sprites/House/Sofa.png) ![Table](public/assets/sprites/House/Table.png) ![ChairLeft](public/assets/sprites/House/ChairLeft.png) ![ChairRight](public/assets/sprites/House/ChairRight.png) ![Forge](public/assets/sprites/House/Forge.png) ![Door](public/assets/sprites/House/Door.png)

Room ID: `house_{tx}_{ty}` (derived from building tile position — fully deterministic).  
Size: **8 × 8 tiles**. Contains border walls, house floor, seeded-random furniture, workbench, storage chest, and exit door. Generated dining sets keep their paired chairs; owners can craft furniture and move any existing furniture in their personal house with **D** or **Pause → Decorate Home**. Moved functional furniture keeps working. Some houses have a **cellar staircase**.

### Cellar
![CellarFloor](public/assets/sprites/Cellars/CellarFloor.png) ![CellarWall](public/assets/sprites/Cellars/CellarWall.png) ![CellarChest](public/assets/sprites/Cellars/CellarChest.png) ![CellarBarrel](public/assets/sprites/Cellars/CellarBarrel.png) ![CellarBox](public/assets/sprites/Cellars/CellarBox.png) ![CellarTrap](public/assets/sprites/Cellars/CellarTrap.png) ![CellarStairsUp](public/assets/sprites/Cellars/CellarStairsUp.png)

Room ID: `cellar_{tx}_{ty}`.  
Small underground room (20×20) — an optional chest, 8–13 destructible `CellarBarrel`/`CellarBox` containers scattered across the floor (press `A` to break, sometimes drop gold/materials/potions), and 2–4 aggressive `rat_weak` enemies using `patrol_chase` (they hunt the player on sight, unlike overworld rats which flee). Exit via stairs up.

### Dungeon (BSP Multi-floor)
![DungeonFloor](public/assets/sprites/Dungeon/DungeonFloor.png) ![DungeonWall](public/assets/sprites/Dungeon/DungeonWall.png) ![DungeonPillar](public/assets/sprites/Dungeon/DungeonPillar.png) ![DungeonTrap](public/assets/sprites/Dungeon/DungeonTrap.png) ![Chest](public/assets/sprites/Dungeon/Chest.png) ![DungeonAltar](public/assets/sprites/Dungeon/DungeonAltar.png) ![StairDown](public/assets/sprites/Dungeon/StairDown.png) ![StairUp](public/assets/sprites/Dungeon/StairUp.png) ![Tombstone](public/assets/sprites/Dungeon/Tombstone.png)

Room ID: `dungeon_{tx}_{ty}_floor_{n}`.  
Size: **40 × 40 tiles** per floor. BSP-split into connected rooms with corridors. Each floor features:
- Floor tiles, walls, and decorative pillars
- Traps (damage tiles)
- Locked chests (require dungeon key)
- Dungeon altar (shadow-tier crafting)
- Stairs up / stairs down between floors
- Tombstones (lore/decoration)
- Progressively harder enemy spawns on deeper floors

---

## Sprite Asset Catalog

Complete listing of all 145+ sprites in `public/assets/sprites/`:

```
sprites/
├── Armors/
│   ├── iron_boots.png          iron_chestplate.png     iron_gloves.png
│   ├── iron_helmet.png         iron_leggings.png
│   ├── leather_boots.png       leather_chestplate.png  leather_gloves.png
│   ├── leather_helmet.png      leather_leggings.png
│   └── shadow_boots.png        shadow_chestplate.png   shadow_gloves.png
│       shadow_helmet.png       shadow_leggings.png
├── Cellars/
│   ├── CellarBarrel.png CellarBox.png      CellarChest.png
│   ├── CellarFloor.png  CellarStairsUp.png
│   ├── CellarTrap.png   CellarWall.png
├── Dungeon/
│   ├── Chest.png         DungeonAltar.png    DungeonFloor.png
│   ├── DungeonPillar.png DungeonTrap.png     DungeonWall.png
│   ├── StairDown.png     StairUp.png         Tombstone.png
├── Enemies/   (26 enemy sprites — see Enemies section)
├── House/
│   ├── Bed.png  ChairLeft.png  ChairRight.png  Chest.png
│   ├── Door.png  Forge.png  HouseFloor.png
│   ├── Sofa.png  Table.png  WorkBench.png
├── Items/     (12 item sprites — see Items section)
├── NPCs/      (8 NPC sprites — see NPC section)
├── Player/    (8 champion sprites)
├── Tools/     axe.png  pickaxe.png  scythe.png
├── Weapons/   (8 weapon sprites — see Weapons section)
└── World/
    ├── Buildings/   (12 building sprites)
    ├── Ground/      (15 terrain sprites)
    └── Nature/      (15 nature props)
```

---

## Controls

| Key / Input | Action |
|---|---|
| **Arrow keys** | Move |
| **A** | Attack enemy / interact with NPC / open crafting station / open chest |
| **I** | Open / close Inventory |
| **S** | Open / close Character Stats |
| **Q** | Open / close Quest Log |
| **T** | Teleport to the front of your house / return to your saved location |
| **D** | Open the home decorator while inside your personal house |
| **C** / **Esc** | Close Crafting overlay |
| **Esc** | Close any active overlay / pause menu |
| **Enter** | Focus proximity chat input / send message |
| **Scroll wheel** | Zoom camera in/out |
| **Tap adjacent tile** (touch) | Interact (equivalent to A key) |
| **Pinch** (touch) | Zoom camera in/out |
| **Mobile D-pad** | Move + action button (auto-shown on screen < 640 px wide) |
| **Q button** (HUD) | Open Quest Log |
| **T button** (HUD toolbar and large right-side touch button, like Q) | Teleport home / return to saved location |
| **☰ button** (HUD) | Open Pause menu |
| **Decorate Home** (Pause menu, inside your house) | Place crafted furniture or move any existing house furniture |
| **♪ button** (HUD) | Music settings panel |
| **Fullscreen button** | Toggle fullscreen (HUD, top-right) |

**Home travel (step 26):** Press **T** or click the HUD **T** button while exploring to save your room and position and travel home. A system chat message confirms your last position was saved and reminds you to press T to return there. The next **T** returns you to the same place, including dungeon floors, cellars, or house interiors; the saved point survives logout/login. Landings are checked for walkability, occupancy, and space to move, with a nearby fallback if blocked. Travel is unavailable while typing, dead, in an overlay, or loading another trip. Bosses do not block dungeon exits or home travel, so you can retreat after one awakens. Use your house storage or vendor stall (step 27), close the overlay, then press **T** to resume your trip.

---

## Firebase Data Model

```
/config
  /seed              ← world seed (number, set once)
  /pois              ← array of {type, tx, ty} for all POIs

/map/{cx}_{cy}       ← flat array of 1024 tile keys (chunk data, immutable after gen)

/players/{id}
  name, sprite, passwordHash
  x, y, room, direction
  hp, mp, gold, xp, level
  stats: { strength, agility, intelligence, endurance }
  statPoints
  power, totalDefense
  inventory: { ... }
  equipment: { weapon, helmet, chestplate, leggings, boots, gloves }
  chest: { ... }
  house: { room, x, y }
  homeTravelReturn: { room, x, y, returnX, returnY } (optional)
  vendor: { listings: { listingId: { itemId, quantity, price } }, till }
  progressCounters:
    enemiesKilledTotal, killsByEnemyId/{baseType}
    goldCollectedTotal, collectedByItemId/{itemId}
    houseEntered, dungeonsVisited, villagesVisited
    craftsDone, craftedByItemId/{itemId}
    chatMessagesSent, deaths, distanceTraveled
  quests:
    active/{category}    ← { id, title, objectives[], rewardXp, acceptedAt }
    completed/{questId}  ← { completedAt }

/presence/{room}
  /players/{id}      ← name, level, sprite, x, y, direction, state
  /enemies/{id}      ← entityId, type, x, y, hp, state, direction
  /npcs/{id}         ← entityId, type, x, y, state, direction, memory

/chat/{room}/{msgId} ← sender, message, x, y, timestamp

/shops/{village_id}  ← stock counts + lastRestock timestamp
```

---

## Project Structure

```
rpidigo/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── database.rules.json
├── src/
│   ├── main.ts                  ← Phaser bootstrap (19 scenes)
│   ├── firebase.ts              ← Firebase init
│   ├── style.css
│   ├── audio/
│   │   └── MusicDirector.ts     ← Adaptive playlist controller
│   ├── data/
│   │   ├── items.ts
│   │   ├── weapons.ts
│   │   ├── armors.ts
│   │   ├── enemies.ts
│   │   ├── recipes.ts
│   │   ├── zones.ts
│   │   ├── shop.ts
│   │   └── quests.ts            ← 76 quest templates across 3 categories
│   ├── input/
│   │   └── VirtualInput.ts      ← Mobile D-pad virtual input
│   ├── player/
│   │   ├── Auth.ts              ← Login / register, initial quest assignment
│   │   └── PlayerController.ts  ← Input, movement, collision, attacks
│   ├── registry/
│   │   ├── bootstrap.ts
│   │   ├── registries.ts
│   │   └── types.ts
│   ├── renderer/
│   │   ├── TilemapRenderer.ts   ← Pooled sprite renderer
│   │   └── SpriteAnim.ts        ← Walk/attack animation FSM
│   ├── scenes/
│   │   ├── IntroScene.ts
│   │   ├── InstructionsScene.ts
│   │   ├── LoginScene.ts
│   │   ├── LoadingScene.ts
│   │   ├── GameScene.ts         ← Main game loop + counter writes
│   │   ├── HudScene.ts          ← Persistent overlay (HP/MP/gold/chat/D-pad)
│   │   ├── DialogScene.ts
│   │   ├── InventoryScene.ts
│   │   ├── CraftScene.ts        ← craftsDone + craftedByItemId counters
│   │   ├── DecorScene.ts        ← Owner-only saved home decoration
│   │   ├── ShopScene.ts
│   │   ├── StorageScene.ts
│   │   ├── DeathScene.ts
│   │   ├── PauseScene.ts
│   │   ├── LevelUpScene.ts
│   │   ├── StatsScene.ts
│   │   └── QuestScene.ts        ← Quest log + counters overlay
│   └── world/
│       ├── ChunkGen.ts          ← Deterministic tile generation
│       ├── ChunkManager.ts      ← Lazy chunk load/cache
│       ├── VillageGen.ts        ← Village stamp algorithm
│       ├── DungeonGen.ts        ← BSP dungeon floors
│       ├── CellarGen.ts
│       ├── HouseGen.ts
│       ├── RoadNetwork.ts       ← Pre-computed dirt-path routes
│       ├── CollisionMap.ts
│       ├── ProjectileSystem.ts
│       ├── ScriptExecutor.ts    ← Pyodide AI runner
│       ├── WorldBootstrap.ts    ← Seed + POI generation
│       ├── playerStats.ts
│       ├── questUtils.ts        ← checkAndAdvanceQuestsLocally()
│       ├── RoomState.ts
│       ├── types.ts             ← PlayerInstance, QuestTemplate, ActiveQuest …
│       └── utils.ts             ← Seeded RNG, SHA-256, tile helpers
└── public/
    └── assets/
        └── sprites/             ← All 145+ PNG spritesheets
```

---

## License

This project is licensed under the MIT License.

You are free to use, modify, and distribute this project. Please credit the original authors and maintain the same license when distributing modified versions.

### Attribution

Sprites - https://merchant-shade.itch.io/16x16-mini-world-sprites (credit to merchant-shade)
