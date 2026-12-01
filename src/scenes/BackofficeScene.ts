import Phaser from 'phaser'
import { get, ref, runTransaction } from 'firebase/database'
import { db } from '../firebase.ts'
import { getLocalPlayer } from '../player/Auth.ts'
import type { PlayerInstance } from '../world/types.ts'
import { applyDerivedCombatStats } from '../world/playerStats.ts'
import { isTileImpassable, isTileRoomExit, getTileEntryType } from '../renderer/TilemapRenderer.ts'
import { weapons } from '../data/weapons.ts'
import { armors } from '../data/armors.ts'
import { items } from '../data/items.ts'
import { EnemyRegistry, WeaponRegistry, ArmorRegistry, ItemRegistry, RecipeRegistry, NpcRegistry } from '../registry/registries.ts'
import { getBehaviors } from '../world/BehaviorLibrary.ts'
import { validateBehaviorSource } from '../world/ScriptExecutor.ts'
import type { BehaviorCatalog, BehaviorKind } from '../data/behaviors.ts'
import { withBehaviorDocumentation } from '../data/behaviors.ts'
import { basicSetup } from 'codemirror'
import { python } from '@codemirror/lang-python'
import { oneDark } from '@codemirror/theme-one-dark'
import { Compartment, EditorState } from '@codemirror/state'
import { EditorView, keymap } from '@codemirror/view'
import { indentWithTab } from '@codemirror/commands'
import { indentUnit } from '@codemirror/language'

const TUNING_FIELDS: Record<string, string[]> = {
  enemies: ['baseHp', 'basePower', 'baseMp', 'aggroRange'],
  weapons: ['power', 'levelRequired', 'mpCostPerSwing', 'cooldownMs', 'projectileSpeed', 'projectileRange'],
  armors: ['defense', 'levelRequired'],
  items: ['maxStack'],
  recipes: ['quantity', 'levelRequired'],
  npcs: ['baseHp', 'baseMp', 'wanderRadius'],
}

const CONFIG_OPTIONS: Record<string, Record<string, string[]>> = {
  enemies: { speed: ['slow', 'normal', 'fast'] },
  weapons: { weaponType: ['melee', 'ranged', 'magic'] },
  armors: { armorSlot: ['helmet', 'chestplate', 'leggings', 'boots', 'gloves'] },
  items: {},
  recipes: { station: ['workbench', 'workshop', 'dungeon_altar'] },
  npcs: {},
}

const CHAMPIONS: Record<string, string> = {
  arthax: 'Arthax', borg: 'Börg', gangblanc: 'Gangblanc', grum: 'Grum',
  kanji: 'Kanji', katan: 'Katan', okomo: 'Okomo', zhinja: 'Zhinja',
}

const escapeHtml = (value: unknown): string => String(value ?? '').replace(/[&<>"']/g, character =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!)

export class BackofficeScene extends Phaser.Scene {
  private overlay: HTMLDivElement | null = null
  private players: PlayerInstance[] = []
  private selected: PlayerInstance | null = null
  private busy = false
  private configuration: Record<string, Record<string, Record<string, unknown>>> = {}
  private configurationRows = new Map<string, Record<string, unknown>>()
  private configurationDirty = false
  private behaviorDrafts: BehaviorCatalog = { enemies: {}, npcs: {} }
  private behaviorBaseline: BehaviorCatalog = { enemies: {}, npcs: {} }
  private scriptEditors = new Map<string, { view: EditorView; editable: Compartment }>()

  constructor() { super({ key: 'BackofficeScene' }) }

  create(): void {
    if (getLocalPlayer().name !== 'megadigo') { this.scene.stop(); return }
    this.overlay = document.createElement('div')
    this.overlay.id = 'backoffice'
    this.overlay.innerHTML = `
      <style>
        #backoffice { position:fixed; inset:0; z-index:250; background:#141414; color:#eee; font:13px monospace; overflow:auto; }
        #backoffice header { display:flex; justify-content:space-between; align-items:center; padding:16px; border-bottom:1px solid #555; }
        #backoffice main { display:grid; grid-template-columns:260px minmax(0,1fr); gap:20px; padding:16px; }
        #backoffice nav { display:flex; flex-direction:column; gap:8px; }
        #backoffice button, #backoffice input, #backoffice select, #backoffice textarea { font:inherit; color:#eee; background:#222; border:1px solid #666; padding:8px; border-radius:3px; max-width:100%; }
        #backoffice button { cursor:pointer; } #backoffice button:disabled { opacity:.5; cursor:default; }
        #backoffice label { display:flex; flex-direction:column; gap:4px; min-width:0; }
        #backoffice .fields { display:grid; grid-template-columns:repeat(auto-fit,minmax(140px,1fr)); gap:12px; margin:16px 0; }
        #backoffice textarea { width:100%; min-height:140px; resize:vertical; }
        #backoffice .script-table { table-layout:fixed; min-width:840px; }
        #backoffice .script-table th:first-child { width:210px; }
        #backoffice .script-table td { vertical-align:top; }
        #backoffice .script-table td input { width:100%; margin-top:8px; }
        #backoffice .script-source { width:100%; min-height:400px; }
        #backoffice h2, #backoffice h3 { font-size:16px; margin:16px 0 10px; }
        #backoffice .identity { display:flex; gap:12px; align-items:center; } #backoffice canvas { image-rendering:pixelated; width:48px; height:48px; }
        #backoffice details { margin:16px 0; } #backoffice pre { white-space:pre-wrap; overflow-wrap:anywhere; }
        #backoffice .table-scroll { overflow:auto; max-width:100%; margin-bottom:24px; }
        #backoffice table { border-collapse:collapse; width:100%; }
        #backoffice th, #backoffice td { padding:8px; border-bottom:1px solid #444; text-align:left; vertical-align:middle; }
        #backoffice th { white-space:nowrap; background:#202020; }
        #backoffice td input[type=number] { width:92px; }
        #backoffice td input[type=text] { width:180px; }
        #backoffice td select { min-width:130px; max-width:280px; }
        #backoffice td canvas { width:32px; height:32px; }
        #backoffice .entry-id { display:block; color:#aaa; font-size:11px; white-space:nowrap; }
        #backoffice .config-actions { padding:16px 0; border-top:1px solid #555; }
        #backoffice input:invalid { border-color:#d77; }
        #bo-status { padding:8px 16px; color:#ffdd88; } #bo-editor { min-width:0; }
        @media(max-width:640px) { #backoffice main { grid-template-columns:1fr; } #bo-list { max-height:180px; overflow:auto; } }
      </style>
      <header><strong>Backoffice</strong><button id="bo-close" title="Close backoffice" aria-label="Close backoffice">X</button></header>
      <div id="bo-status" role="status">Loading...</div>
      <main><nav><input id="bo-search" type="search" placeholder="Search name or email" aria-label="Search players">
      <button id="bo-refresh">Refresh players</button><button id="bo-config">Game configuration</button><div id="bo-list"></div></nav>
      <section id="bo-editor"></section></main>`
    document.body.appendChild(this.overlay)
    this.overlay.querySelector('#bo-close')!.addEventListener('click', () => this.close())
    this.overlay.querySelector('#bo-refresh')!.addEventListener('click', () => void this.loadPlayers())
    this.overlay.querySelector('#bo-search')!.addEventListener('input', () => this.renderList())
    this.overlay.querySelector('#bo-config')!.addEventListener('click', () => void this.loadConfiguration())
    this.input.keyboard?.on('keydown-ESC', () => this.close())
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.destroyScriptEditors()
      this.overlay?.remove()
      this.overlay = null
    })
    void this.loadPlayers()
  }

  private status(message: string): void {
    const element = this.overlay?.querySelector('#bo-status')
    if (element) element.textContent = message
  }

  private async loadPlayers(): Promise<void> {
    if (this.busy) return
    try {
      const snapshot = await get(ref(db, 'players'))
      this.players = []
      snapshot.forEach(child => {
        const player = child.val()
        this.players.push({
          ...player, id: child.key,
          stats: { strength: 0, agility: 0, intelligence: 0, endurance: 0, ...(player.stats ?? {}) },
          equippedArmor: { helmet: null, chestplate: null, leggings: null, boots: null, gloves: null, ...(player.equippedArmor ?? {}) },
          equippedWeapon: player.equippedWeapon ?? null,
          inventory: (player.inventory ?? []).map((slot: PlayerInstance['inventory'][number]) => ({ ...slot, metadata: slot.metadata ?? {} })),
          progressCounters: player.progressCounters ?? {},
        })
      })
      this.players.sort((first, second) => first.name.localeCompare(second.name))
      this.renderList()
      this.status(`${this.players.length} players. Editing requires the target player to be offline.`)
    } catch { this.status('Unable to load players.') }
  }

  private renderList(): void {
    const list = this.overlay?.querySelector('#bo-list')
    if (!list) return
    const search = this.overlay!.querySelector<HTMLInputElement>('#bo-search')!.value.toLowerCase()
    const filtered = this.players.filter(player => `${player.name} ${player.email}`.toLowerCase().includes(search))
    list.innerHTML = filtered.map(player => `<button data-player="${escapeHtml(player.id)}" style="display:block;width:100%;text-align:left;margin-bottom:6px">
      <canvas width="16" height="16" style="width:32px;height:32px;float:left;margin-right:8px"></canvas>
      ${escapeHtml(player.name)} (${player.online ? 'Online' : 'Offline'})<br>${escapeHtml(player.email)}</button>`).join('')
    list.querySelectorAll<HTMLButtonElement>('[data-player]').forEach(button => {
      const player = this.players.find(player => player.id === button.dataset.player)!
      this.drawPortrait(button.querySelector('canvas')!, player.championId)
      button.addEventListener('click', () => {
        if (this.busy || !this.discardConfiguration()) return
        this.selected = player
        this.renderPlayer()
      })
    })
  }

  private drawPortrait(canvas: HTMLCanvasElement, champion: string): void {
    if (!CHAMPIONS[champion]) return
    const image = new Image()
    image.onload = () => { canvas.getContext('2d')?.drawImage(image, 0, 0, 16, 16, 0, 0, 16, 16) }
    image.src = `assets/sprites/Player/${CHAMPIONS[champion]}.png`
  }

  private numberField(name: string, value: number, minimum = 0): string {
    return `<label>${escapeHtml(name)}<input data-number="${name}" type="number" min="${minimum}" step="1" value="${value ?? 0}"></label>`
  }

  private renderPlayer(): void {
    const player = this.selected
    const editor = this.overlay?.querySelector('#bo-editor')
    if (!player || !editor) return
    this.destroyScriptEditors()
    const options = (ids: string[], selected: string | null) => ['<option value="">None</option>', ...ids.map(id =>
      `<option value="${escapeHtml(id)}" ${id === selected ? 'selected' : ''}>${escapeHtml(id)}</option>`)].join('')
    const { passwordHash: _passwordHash, ...details } = player
    editor.innerHTML = `<div class="identity"><canvas width="16" height="16" id="bo-avatar"></canvas><h2>${escapeHtml(player.name)}</h2></div>
      <form id="bo-player-form"><fieldset ${player.online ? 'disabled' : ''} style="border:0;padding:0">
      <div class="fields"><label>Name<input id="bo-name" required maxlength="24" value="${escapeHtml(player.name)}"></label>
      <label>Email<input id="bo-email" type="email" value="${escapeHtml(player.email)}"></label>
      <label>Character<select id="bo-champion">${Object.keys(CHAMPIONS).map(id => `<option ${id === player.championId ? 'selected' : ''}>${id}</option>`).join('')}</select></label>
      </div>
      <h3>Statistics</h3><div class="fields">${['level', 'xp', 'gold', 'hp', 'mp', 'maxHp', 'maxMp', 'statPoints'].map(name => this.numberField(name, player[name as keyof PlayerInstance] as number, ['level', 'maxHp'].includes(name) ? 1 : 0)).join('')}
      ${Object.entries(player.stats).map(([name, value]) => this.numberField(name, value)).join('')}</div>
      <div>Power: ${player.power} | Defense: ${player.totalDefense}</div>
      <h3>Position</h3><div class="fields"><label>Room<input id="bo-room" required value="${escapeHtml(player.room)}"></label>${this.numberField('x', player.x)}${this.numberField('y', player.y)}${this.numberField('returnX', player.returnX ?? player.house.x)}${this.numberField('returnY', player.returnY ?? player.house.y + 2)}</div>
      <h3>Equipment</h3><div class="fields"><label>Weapon<select id="bo-weapon">${options(weapons.map(weapon => weapon.id), player.equippedWeapon)}</select></label>
      ${Object.entries(player.equippedArmor).map(([slot, id]) => `<label>${slot}<select data-armor="${slot}">${options(armors.filter(armor => armor.armorSlot === slot).map(armor => armor.id), id)}</select></label>`).join('')}</div>
      <h3>Inventory</h3><div class="fields">${(player.inventory ?? []).map((slot, index) => `<div class="identity"><canvas width="16" height="16" data-item="${index}"></canvas><span>${escapeHtml(slot.itemId)} x${slot.quantity}</span></div>`).join('')}</div>
      <textarea id="bo-inventory" aria-label="Inventory JSON">${escapeHtml(JSON.stringify(player.inventory ?? [], null, 2))}</textarea>
      <h3>Progress counters</h3><textarea id="bo-counters" aria-label="Progress counters JSON">${escapeHtml(JSON.stringify(player.progressCounters ?? {}, null, 2))}</textarea>
      <button type="submit" style="margin-top:12px">Save player</button></fieldset></form>
      <details><summary>House, quests, vendor and complete player record</summary><pre>${escapeHtml(JSON.stringify(details, null, 2))}</pre></details>`
    const canvas = editor.querySelector<HTMLCanvasElement>('#bo-avatar')!
    this.drawPortrait(canvas, player.championId)
    editor.querySelectorAll<HTMLCanvasElement>('[data-item]').forEach(canvas => {
      const slot = player.inventory[Number(canvas.dataset.item)]
      const definition = [...items, ...weapons, ...armors].find(item => item.id === slot.itemId)
      if (!definition) return
      const directory = definition.category === 'weapon' ? 'Weapons' : definition.category === 'armor' ? 'Armors' : definition.category === 'furniture' ? 'House' : definition.category === 'tool' ? 'Tools' : 'Items'
      const image = new Image()
      image.onload = () => { canvas.getContext('2d')?.drawImage(image, 0, 0, 16, 16, 0, 0, 16, 16) }
      image.src = `assets/sprites/${directory}/${definition.spriteFrame}`
    })
    editor.querySelector('form')!.addEventListener('submit', event => { event.preventDefault(); void this.savePlayer() })
  }

  private async savePlayer(): Promise<void> {
    if (this.busy || !this.selected || getLocalPlayer().name !== 'megadigo') return
    this.busy = true
    try {
      const original = this.selected
      const draft = structuredClone(original)
      const input = (id: string) => this.overlay!.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(`#bo-${id}`)!.value
      draft.name = input('name').trim()
      draft.email = input('email').trim()
      if (draft.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email)) throw new Error('Invalid email.')
      draft.championId = input('champion')
      if (!draft.name || !CHAMPIONS[draft.championId]) throw new Error('Invalid name or character.')
      if ((original.name === 'megadigo' || draft.name === 'megadigo') && draft.name !== original.name) throw new Error('The administrator name is reserved.')
      if (this.players.some(player => player.id !== draft.id && player.name === draft.name)) throw new Error('Name already exists.')
      this.overlay!.querySelectorAll<HTMLInputElement>('[data-number]').forEach(element => {
        const value = Number(element.value)
        if (!element.value || !Number.isSafeInteger(value) || value < Number(element.min) || value > 1_000_000_000) throw new Error(`Invalid ${element.dataset.number}.`)
        const name = element.dataset.number!
        if (name in draft.stats) draft.stats[name as keyof typeof draft.stats] = value
        else Object.assign(draft, { [name]: value })
      })
      if (draft.hp > draft.maxHp || draft.mp > draft.maxMp) throw new Error('HP/MP cannot exceed their maximum.')
      draft.equippedWeapon = input('weapon') || null
      this.overlay!.querySelectorAll<HTMLSelectElement>('[data-armor]').forEach(element => {
        draft.equippedArmor[element.dataset.armor as keyof typeof draft.equippedArmor] = element.value || null
      })
      draft.inventory = JSON.parse(input('inventory'))
      if (Array.isArray(draft.inventory)) draft.inventory = draft.inventory.map(slot => slot && ({ ...slot, metadata: slot.metadata ?? {} }))
      const knownItems = new Set([...items, ...weapons, ...armors].map(item => item.id))
      if (!Array.isArray(draft.inventory) || draft.inventory.some(slot => !slot || !knownItems.has(slot.itemId) || !Number.isSafeInteger(slot.quantity) || slot.quantity < 1 || !slot.metadata || typeof slot.metadata !== 'object' || Array.isArray(slot.metadata))) throw new Error('Invalid inventory. Each slot needs itemId, positive quantity, and metadata object.')
      draft.progressCounters = JSON.parse(input('counters'))
      const validCounters = (value: unknown): boolean => typeof value === 'number'
        ? Number.isSafeInteger(value) && value >= 0
        : !!value && typeof value === 'object' && !Array.isArray(value) && Object.values(value).every(validCounters)
      if (!draft.progressCounters || typeof draft.progressCounters !== 'object' || Array.isArray(draft.progressCounters) || !validCounters(draft.progressCounters)) throw new Error('Invalid progress counters.')
      draft.room = input('room').trim()
      const moved = draft.room !== original.room || draft.x !== original.x || draft.y !== original.y
      if (moved) {
        await this.validatePosition(draft)
      }
      if (draft.room !== '0' && (moved || draft.returnX !== original.returnX || draft.returnY !== original.returnY)) {
        await this.validatePosition({ ...draft, room: '0', x: draft.returnX!, y: draft.returnY! })
      }
      applyDerivedCombatStats(draft)
      const changed: Record<string, unknown> = {}
      for (const key of ['name', 'email', 'championId', 'level', 'xp', 'gold', 'hp', 'mp', 'maxHp', 'maxMp', 'statPoints', 'stats', 'power', 'totalDefense', 'equippedWeapon', 'equippedArmor', 'inventory', 'progressCounters', 'room', 'x', 'y', 'returnX', 'returnY'] as const) {
        if (JSON.stringify(draft[key]) !== JSON.stringify(original[key])) changed[key] = draft[key]
      }
      if (moved) {
        changed.homeTravelReturn = null
      }
      const playerRef = ref(db, `players/${draft.id}`)
      await get(playerRef)
      const result = await runTransaction(playerRef, current => {
        if (!current || current.online) return undefined
        for (const key of Object.keys(changed)) {
          if (key === 'homeTravelReturn') continue
          const previous = original[key as keyof PlayerInstance]
          let saved = current[key] ?? (key === 'inventory' ? [] : key === 'progressCounters' ? {} : null)
          if (key === 'equippedArmor') saved = { helmet: null, chestplate: null, leggings: null, boots: null, gloves: null, ...(current[key] ?? {}) }
          if (key === 'inventory') saved = (current[key] ?? []).map((slot: PlayerInstance['inventory'][number]) => ({ ...slot, metadata: slot.metadata ?? {} }))
          if (JSON.stringify(saved) !== JSON.stringify(previous ?? null)) return undefined
        }
        return { ...current, ...changed }
      }, { applyLocally: false })
      if (!result.committed) throw new Error('Player is online or data changed. Refresh before editing.')
      const savedPlayer = result.snapshot.val()
      this.selected = {
        ...draft, ...savedPlayer, id: draft.id,
        equippedArmor: { helmet: null, chestplate: null, leggings: null, boots: null, gloves: null, ...(savedPlayer.equippedArmor ?? {}) },
        inventory: (savedPlayer.inventory ?? []).map((slot: PlayerInstance['inventory'][number]) => ({ ...slot, metadata: slot.metadata ?? {} })),
      }
      this.players = this.players.map(player => player.id === draft.id ? this.selected! : player)
      this.renderList()
      this.renderPlayer()
      this.status('Player saved.')
    } catch (error) { this.status(error instanceof Error ? error.message : 'Save failed.') }
    finally { this.busy = false }
  }

  private async validatePosition(player: PlayerInstance): Promise<void> {
    const room = player.room
    if (room !== '0' && !/^(house_\d{4}_\d{4}|cellar_\d{4}_\d{4}|dungeon_\d{4}_\d{4}_floor_\d+)$/.test(room)) throw new Error('Invalid room ID.')
    const size = room === '0' ? 1000 : room.startsWith('house_') ? 8 : room.startsWith('cellar_') ? 20 : 40
    if (player.x >= size || player.y >= size) throw new Error('Position outside room bounds.')
    const path = (x: number, y: number) => room === '0'
      ? `map/0/${String(Math.floor(x / 32)).padStart(2, '0')}_${String(Math.floor(y / 32)).padStart(2, '0')}/${x}_${y}`
      : `map/${room}/${x}_${y}`
    const tile = (await get(ref(db, path(player.x, player.y)))).val()
    if (!tile || [tile.g, ...(tile.m ?? [])].some(type => isTileImpassable(type) || isTileRoomExit(type) || getTileEntryType(type) !== null || type.includes('stairs'))) throw new Error('Destination must be an existing walkable tile, not a portal.')
    let canMove = false
    for (const [offsetX, offsetY] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      const neighborX = player.x + offsetX
      const neighborY = player.y + offsetY
      if (neighborX < 0 || neighborY < 0 || neighborX >= size || neighborY >= size) continue
      const neighbor = (await get(ref(db, path(neighborX, neighborY)))).val()
      if (!neighbor) continue
      if (room === '0' && offsetY === -1 && [neighbor.g, ...(neighbor.m ?? [])].some(type => getTileEntryType(type) === 'house')) throw new Error('Destination would immediately enter a house.')
      if (![neighbor.g, ...(neighbor.m ?? [])].some(isTileImpassable)) canMove = true
    }
    if (!canMove) throw new Error('Destination has no walkable neighbor.')
  }

  private async loadConfiguration(): Promise<void> {
    if (this.busy || !this.discardConfiguration()) return
    this.busy = true
    try {
      const snapshot = await get(ref(db, 'config'))
      this.configuration = snapshot.val()?.extensions ?? {}
      this.behaviorDrafts = {
        enemies: snapshot.val()?.behaviors?.enemies ?? getBehaviors('enemies'),
        npcs: snapshot.val()?.behaviors?.npcs ?? getBehaviors('npcs'),
      }
      this.behaviorBaseline = structuredClone(this.behaviorDrafts)
      const editor = this.overlay?.querySelector('#bo-editor')
      if (!editor) return
      this.renderConfigurationTables()
      this.status('Template changes apply on restart/new spawns. Script edits apply live by behavior ID. Only save trusted Python: it runs in players\' browsers.')
    } catch { this.status('Unable to load configuration.') }
    finally { this.busy = false }
  }

  private async saveConfiguration(): Promise<void> {
    if (this.busy || getLocalPlayer().name !== 'megadigo') return
    this.busy = true
    const form = this.overlay!.querySelector<HTMLFormElement>('#bo-config-form')!
    try {
      const edits: { category: string; id: string; definition: Record<string, unknown>; changes: Record<string, unknown> }[] = []
      form.querySelectorAll<HTMLTableRowElement>('tr[data-category]').forEach(row => {
        const category = row.dataset.category!
        const id = row.dataset.id!
        const definition = this.configurationRows.get(`${category}/${id}`)!
        const changes: Record<string, unknown> = {}
        row.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-field]').forEach(control => {
          const field = control.dataset.field!
          let value: unknown = control.value
          if (field === 'behaviorScript' || field === 'behaviorId') {
            if (control.value === definition[field]) return
            const kind = category === 'npcs' ? 'npcs' : 'enemies'
            if (!Object.hasOwn(this.behaviorDrafts[kind], control.value)) throw new Error(`Invalid AI behavior: ${id}.`)
          } else if (TUNING_FIELDS[category].includes(field)) {
            if (!control.value && definition[field] === undefined) return
            value = Number(control.value)
            if (!control.value || !Number.isSafeInteger(value) || Number(value) < Number((control as HTMLInputElement).min) || Number(value) > 1_000_000) throw new Error(`Invalid ${field}: ${id}.`)
          } else if (field === 'stackable') {
            value = (control as HTMLInputElement).checked
          } else if (CONFIG_OPTIONS[category][field]) {
            if (control.value === definition[field]) return
            if (!CONFIG_OPTIONS[category][field].includes(control.value)) throw new Error(`Invalid ${field}: ${id}.`)
          } else if (field === 'produces') {
            if (control.value === definition[field]) return
            if (!this.itemDefinitions().some(item => item.id === control.value)) throw new Error(`Invalid recipe output: ${id}.`)
          } else if (field === 'name' || field === 'displayName') {
            value = control.value.trim()
            if (!value || String(value).length > 80) throw new Error(`Invalid name: ${id}.`)
          } else {
            throw new Error(`Unsupported field: ${field}.`)
          }
          if (JSON.stringify(value) !== JSON.stringify(definition[field])) changes[field] = value
        })
        if (Object.keys(changes).length) edits.push({ category, id, definition, changes })
      })
      const scriptEdits: { kind: BehaviorKind; id: string; changes: { name: string; source: string } }[] = []
      form.querySelectorAll<HTMLTableRowElement>('tr[data-behavior-kind]').forEach(row => {
        const kind = row.dataset.behaviorKind as BehaviorKind
        const id = row.dataset.id!
        const name = row.querySelector<HTMLInputElement>('[data-script-name]')!.value.trim()
        const scriptEditor = this.scriptEditors.get(`${kind}/${id}`)
        if (!scriptEditor) throw new Error(`Script editor unavailable: ${id}.`)
        const source = scriptEditor.view.state.doc.toString()
        if (!name || name.length > 80) throw new Error(`Invalid script name: ${id}.`)
        const previous = this.behaviorBaseline[kind][id]
        if (source !== previous.source) validateBehaviorSource(source)
        if (name !== previous.name || source !== previous.source) scriptEdits.push({ kind, id, changes: { name, source } })
      })
      if (!edits.length && !scriptEdits.length) { this.configurationDirty = false; this.status('No changes to save.'); return }
      form.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLButtonElement | HTMLTextAreaElement>('input, select, button, textarea').forEach(control => { control.disabled = true })
      this.setScriptEditorsEditable(false)
      const baseline = structuredClone(this.configuration)
      const scriptsBaseline = structuredClone(this.behaviorBaseline)
      const path = ref(db, 'config')
      const latest = (await get(path)).val() ?? {}
      const result = await runTransaction(path, current => {
        const source = current ?? latest
        const next = { ...source, extensions: { ...(source.extensions ?? {}) }, behaviors: { ...(source.behaviors ?? {}) } }
        for (const edit of edits) {
          const existing = source.extensions?.[edit.category]?.[edit.id] ?? {}
          for (const field of Object.keys(edit.changes)) {
            if (JSON.stringify(existing[field] ?? null) !== JSON.stringify(baseline[edit.category]?.[edit.id]?.[field] ?? null)) return undefined
          }
          next.extensions[edit.category] = { ...(next.extensions[edit.category] ?? {}) }
          next.extensions[edit.category][edit.id] = { ...edit.definition, ...existing, ...edit.changes }
        }
        for (const edit of scriptEdits) {
          if (JSON.stringify(source.behaviors?.[edit.kind]?.[edit.id] ?? null) !== JSON.stringify(scriptsBaseline[edit.kind][edit.id] ?? null)) return undefined
          next.behaviors[edit.kind] = { ...(next.behaviors[edit.kind] ?? {}) }
          next.behaviors[edit.kind][edit.id] = edit.changes
        }
        return next
      }, { applyLocally: false })
      if (!result.committed) throw new Error('Settings changed remotely. Reload configuration before saving; no edits were saved.')
      this.configuration = result.snapshot.val()?.extensions ?? {}
      this.behaviorDrafts = result.snapshot.val()?.behaviors ?? { enemies: {}, npcs: {} }
      this.behaviorBaseline = structuredClone(this.behaviorDrafts)
      this.configurationDirty = false
      this.renderConfigurationTables()
      this.status(`Saved ${edits.length} templates and ${scriptEdits.length} scripts. Scripts update live; restart clients for template changes.`)
    } catch (error) { this.status(error instanceof Error ? error.message : 'Configuration save failed.') }
    finally {
      this.busy = false
      this.setScriptEditorsEditable(true)
      form.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLButtonElement | HTMLTextAreaElement>('input, select, button, textarea').forEach(control => { control.disabled = false })
    }
  }

  private definitions(category: string): Record<string, unknown>[] {
    const registries = { enemies: EnemyRegistry, weapons: WeaponRegistry, armors: ArmorRegistry, items: ItemRegistry, recipes: RecipeRegistry, npcs: NpcRegistry }
    const registry = registries[category as keyof typeof registries]
    return registry ? registry.getAll().map(definition => ({ ...definition })) : []
  }

  private itemDefinitions(): Record<string, unknown>[] {
    return [...this.definitions('items'), ...this.definitions('weapons'), ...this.definitions('armors')]
  }

  private renderConfigurationTables(): void {
    const editor = this.overlay?.querySelector('#bo-editor')
    if (!editor) return
    this.destroyScriptEditors()
    this.configurationRows.clear()
    const sections = Object.keys(TUNING_FIELDS).map(category => {
      const fields = [category === 'enemies' || category === 'npcs' ? 'displayName' : category === 'recipes' ? 'produces' : 'name', ...TUNING_FIELDS[category],
        ...Object.keys(CONFIG_OPTIONS[category]), ...(category === 'enemies' ? ['behaviorScript'] : category === 'npcs' ? ['behaviorId'] : category === 'items' ? ['stackable'] : [])]
      const rows = this.definitions(category).map(base => {
        const id = String(base.id)
        const definition = { ...base, ...(this.configuration[category]?.[id] ?? {}) }
        this.configurationRows.set(`${category}/${id}`, structuredClone(definition))
        return `<tr data-category="${category}" data-id="${escapeHtml(id)}"><td><canvas width="16" height="16" data-config-image="${escapeHtml(category + '/' + id)}"></canvas></td>
          <td><span class="entry-id">${escapeHtml(id)}</span></td>${fields.map(field => `<td>${this.configurationControl(category, id, field, definition)}</td>`).join('')}</tr>`
      }).join('')
      return `<section><h3>${category.charAt(0).toUpperCase() + category.slice(1)}</h3><div class="table-scroll"><table>
        <thead><tr><th>Image</th><th>ID</th>${fields.map(field => `<th>${field === 'behaviorScript' || field === 'behaviorId' ? 'AI behavior' : escapeHtml(field)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div></section>`
    }).join('')
    const scriptTables = (['enemies', 'npcs'] as const).map(kind => `<section><h3>${kind === 'enemies' ? 'Enemy' : 'NPC'} scripts</h3><div class="table-scroll"><table class="script-table">
      <thead><tr><th>Script ID / Name</th><th>Python source</th></tr></thead><tbody>${Object.entries(this.behaviorDrafts[kind]).map(([id, behavior]) =>
        `<tr data-behavior-kind="${kind}" data-id="${escapeHtml(id)}"><td><span class="entry-id">${escapeHtml(id)}</span><input data-script-name aria-label="${escapeHtml(kind + ' ' + id + ' name')}" maxlength="80" required value="${escapeHtml(behavior.name)}"></td>
        <td><div class="script-source" data-script-editor="${escapeHtml(kind + '/' + id)}"></div></td></tr>`).join('')}</tbody></table></div></section>`).join('')
    editor.innerHTML = `<h2>Game configuration</h2><form id="bo-config-form">${sections}${scriptTables}<div class="config-actions"><button type="submit">Save all changes</button></div></form>`
    const form = editor.querySelector<HTMLFormElement>('form')!
    form.addEventListener('submit', event => { event.preventDefault(); void this.saveConfiguration() })
    form.addEventListener('input', () => { this.configurationDirty = true })
    form.addEventListener('change', () => { this.configurationDirty = true })
    editor.querySelectorAll<HTMLDivElement>('[data-script-editor]').forEach(parent => {
      const key = parent.dataset.scriptEditor!
      const separator = key.indexOf('/')
      const kind = key.slice(0, separator) as BehaviorKind
      const id = key.slice(separator + 1)
      const editable = new Compartment()
      const view = new EditorView({
        parent,
        state: EditorState.create({
          doc: withBehaviorDocumentation(kind, id, this.behaviorDrafts[kind][id].source),
          extensions: [
            basicSetup, python(), oneDark, keymap.of([indentWithTab]),
            EditorState.tabSize.of(4),
            indentUnit.of('    '),
            editable.of([EditorState.readOnly.of(false), EditorView.editable.of(true)]),
            EditorView.contentAttributes.of({ 'aria-label': `${kind} ${id} Python source`, spellcheck: 'false' }),
            EditorView.theme({
              '&': { height: '400px', fontSize: '13px', border: '1px solid #666' },
              '.cm-scroller': { overflow: 'auto', fontFamily: 'monospace' },
              '.cm-content': { minHeight: '100%' },
            }),
            EditorView.updateListener.of(update => {
              if (update.docChanged) this.configurationDirty = true
            }),
          ],
        }),
      })
      this.scriptEditors.set(key, { view, editable })
    })
    editor.querySelectorAll<HTMLCanvasElement>('[data-config-image]').forEach(canvas => {
      const rowKey = canvas.dataset.configImage!
      const category = rowKey.split('/')[0]
      let definition = this.configurationRows.get(rowKey)!
      if (category === 'recipes') {
        const output = this.itemDefinitions().find(item => item.id === definition.produces)
        if (!output) return
        definition = output
      }
      const directory = category === 'enemies' ? 'Enemies' : category === 'npcs' ? 'NPCs' : definition.category === 'weapon' ? 'Weapons'
        : definition.category === 'armor' ? 'Armors' : definition.category === 'furniture' ? 'House' : definition.category === 'tool' ? 'Tools' : 'Items'
      const image = new Image()
      image.onload = () => {
        const size = category === 'enemies' ? Number(definition.frameSize ?? 16) : 16
        canvas.getContext('2d')?.drawImage(image, 0, 0, size, size, 0, 0, 16, 16)
      }
      image.src = `assets/sprites/${directory}/${String(definition.spriteFrame)}`
    })
  }

  private configurationControl(category: string, id: string, field: string, definition: Record<string, unknown>): string {
    const attributes = `data-field="${field}" aria-label="${escapeHtml(id + ' ' + field)}"`
    const value = definition[field]
    if (TUNING_FIELDS[category].includes(field)) {
      const minimum = ['baseHp', 'maxStack', 'quantity', 'cooldownMs', 'projectileSpeed', 'projectileRange'].includes(field) ? 1 : 0
      return `<input type="number" ${attributes} min="${minimum}" max="1000000" step="1" value="${escapeHtml(value)}" ${value === undefined ? '' : 'required'}>`
    }
    if (field === 'stackable') return `<input type="checkbox" ${attributes} ${value ? 'checked' : ''}>`
    if (field === 'behaviorScript' || field === 'behaviorId') {
      const kind = category === 'npcs' ? 'npcs' : 'enemies'
      return `<select ${attributes}>${typeof value === 'string' && !Object.hasOwn(this.behaviorDrafts[kind], value) ? `<option value="${escapeHtml(value)}" selected>Unknown behavior</option>` : ''}${Object.entries(this.behaviorDrafts[kind]).map(([key, behavior]) =>
        `<option value="${key}" ${key === value ? 'selected' : ''}>${escapeHtml(behavior.name)}</option>`).join('')}</select>`
    }
    const options = field === 'produces' ? this.itemDefinitions().map(item => String(item.id)) : CONFIG_OPTIONS[category][field]
    if (options) return `<select ${attributes}>${typeof value === 'string' && !options.includes(value) ? `<option value="${escapeHtml(value)}" selected>${escapeHtml(value)} (current)</option>` : ''}${options.map(option => `<option value="${escapeHtml(option)}" ${option === value ? 'selected' : ''}>${escapeHtml(option)}</option>`).join('')}</select>`
    return `<input type="text" ${attributes} maxlength="80" required value="${escapeHtml(value)}">`
  }

  private setScriptEditorsEditable(enabled: boolean): void {
    for (const { view, editable } of this.scriptEditors.values()) {
      view.dispatch({ effects: editable.reconfigure([
        EditorState.readOnly.of(!enabled), EditorView.editable.of(enabled),
      ]) })
    }
  }

  private destroyScriptEditors(): void {
    for (const { view } of this.scriptEditors.values()) view.destroy()
    this.scriptEditors.clear()
  }

  private discardConfiguration(): boolean {
    if (this.configurationDirty && !window.confirm('Discard unsaved configuration changes?')) return false
    this.configurationDirty = false
    return true
  }

  private close(): void { if (!this.busy && this.discardConfiguration()) this.scene.stop() }
}