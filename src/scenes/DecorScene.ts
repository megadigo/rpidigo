import Phaser from 'phaser'
import { ref, update } from 'firebase/database'
import { db } from '../firebase.ts'
import { HOME_FURNITURE, HOME_MOVABLE_FURNITURE_TILES } from '../data/furniture.ts'
import { getLocalPlayer, setLocalPlayer } from '../player/Auth.ts'
import { ItemRegistry } from '../registry/registries.ts'
import { TILE_DEFS } from '../renderer/TilemapRenderer.ts'
import { getTile, setTile } from '../world/ChunkManager.ts'
import { houseRoomId, HOUSE_ROOM_SIZE } from '../world/HouseGen.ts'
import { remotePlayerTiles } from '../world/CollisionMap.ts'
import { tileKey } from '../world/utils.ts'
import type { TileData } from '../world/types.ts'

const DECOR_ITEM_IDS = new Set(Object.keys(HOME_FURNITURE))

export class DecorScene extends Phaser.Scene {
  private _overlay: HTMLDivElement | null = null
  private _style: HTMLStyleElement | null = null
  private _selectedItemId: string | null = null
  private _movingFurniture: { x: number; y: number; tile: TileData; name: string } | null = null
  private _busy = false
  private _toastTimer = 0

  constructor() {
    super({ key: 'DecorScene' })
  }

  create(): void {
    this.input.keyboard?.once('keydown-ESC', () => this._close())
    this._buildOverlay()
  }

  private _buildOverlay(): void {
    this._style = document.createElement('style')
    this._style.textContent = DECOR_CSS
    document.head.appendChild(this._style)

    this._overlay = document.createElement('div')
    this._overlay.id = 'decor-overlay'
    this._overlay.innerHTML = `
      <div id="decor-box">
        <header><span>HOME DECORATION</span><button id="decor-close" aria-label="Close">✕</button></header>
        <p>Choose crafted furniture to place, or tap any furniture in your house to move it.</p>
        <div id="decor-items"></div>
        <div id="decor-room" role="grid" aria-label="Your house floor plan"></div>
        <div id="decor-status" role="status">Select a furniture item, then tap an empty floor tile.</div>
      </div>`
    document.body.appendChild(this._overlay)
    this._overlay.querySelector('#decor-close')?.addEventListener('click', () => this._close())
    this._render()
  }

  private _render(): void {
    if (!this._overlay) return
    const player = getLocalPlayer()
    const inventory = player.inventory ?? []
    const itemCounts = new Map<string, number>()
    for (const slot of inventory) {
      if (DECOR_ITEM_IDS.has(slot.itemId)) {
        itemCounts.set(slot.itemId, (itemCounts.get(slot.itemId) ?? 0) + slot.quantity)
      }
    }

    if (this._selectedItemId && !itemCounts.has(this._selectedItemId)) this._selectedItemId = null
    const items = this._overlay.querySelector<HTMLElement>('#decor-items')
    if (items) {
      items.innerHTML = [...itemCounts.entries()].map(([itemId, quantity]) => {
        const item = ItemRegistry.get(itemId)
        const selected = this._selectedItemId === itemId
        return `<button class="decor-item${selected ? ' selected' : ''}" data-item="${itemId}" ${this._busy ? 'disabled' : ''}>
          <img src="assets/sprites/House/${_esc(item.spriteFrame)}" alt="">
          <span>${_esc(item.name)} ×${quantity}</span>
        </button>`
      }).join('') || '<span class="decor-empty">No furniture in your backpack. Craft some at your workbench.</span>'
      items.querySelectorAll<HTMLButtonElement>('.decor-item').forEach(button => {
        button.addEventListener('click', () => {
          this._movingFurniture = null
          this._selectedItemId = button.dataset.item ?? null
          this._setStatus('Tap an empty floor tile to place the selected furniture.')
          this._render()
        })
      })
    }

    const room = this._overlay.querySelector<HTMLElement>('#decor-room')
    if (!room) return
    room.innerHTML = ''
    for (let y = 0; y < HOUSE_ROOM_SIZE; y++) {
      for (let x = 0; x < HOUSE_ROOM_SIZE; x++) {
        const tile = getTile(x, y)
        const cell = document.createElement('button')
        cell.type = 'button'
        cell.className = 'decor-cell'
        cell.setAttribute('role', 'gridcell')
        cell.setAttribute('aria-label', `Room tile ${x}, ${y}`)
        cell.title = `(${x}, ${y})`
        if (tile) {
          const ground = TILE_DEFS[tile.g]?.sprite
          if (ground) cell.style.backgroundImage = `url("assets/sprites/${ground}.png")`
          for (const layer of tile.m ?? []) {
            const sprite = TILE_DEFS[layer]?.sprite
            if (!sprite) continue
            const image = document.createElement('img')
            image.src = `assets/sprites/${sprite}.png`
            image.alt = layer
            cell.appendChild(image)
          }
          const itemId = tile.metadata?.decorativeItemId
          if (itemId && DECOR_ITEM_IDS.has(itemId)) {
            cell.classList.add('decor-owned')
            cell.setAttribute('aria-label', `${ItemRegistry.get(itemId).name} at ${x}, ${y}; tap to pick up`)
          } else if (this._isMovableFurniture(tile)) {
            cell.classList.add('decor-movable')
            const name = (tile.m ?? []).find(layer => HOME_MOVABLE_FURNITURE_TILES.has(layer))?.replace(/_/g, ' ') ?? 'furniture'
            cell.setAttribute('aria-label', `${name} at ${x}, ${y}; tap to move`)
            if (this._movingFurniture?.x === x && this._movingFurniture.y === y) {
              cell.classList.add('decor-moving')
            }
          } else if (tile.g !== 'house_floor' || tile.m?.length || tile.t) {
            cell.classList.add('decor-blocked')
          } else if (this._isReserved(x, y)) {
            cell.classList.add('decor-reserved')
            cell.setAttribute('aria-label', `Keep the entrance path clear at ${x}, ${y}`)
          } else {
            cell.classList.add('decor-valid')
          }
        } else {
          cell.classList.add('decor-blocked')
        }
        cell.disabled = this._busy
        cell.addEventListener('click', () => void this._handleCell(x, y))
        room.appendChild(cell)
      }
    }
  }

  private async _handleCell(x: number, y: number): Promise<void> {
    if (this._busy || !this._isOwnerRoom()) {
      this._setStatus('Only the owner can change this house.')
      return
    }
    const tile = getTile(x, y)
    if (!tile) {
      this._setStatus('That room tile is not loaded.')
      return
    }
    if (this._movingFurniture) {
      if (this._movingFurniture.x === x && this._movingFurniture.y === y) {
        this._movingFurniture = null
        this._render()
        this._setStatus('Furniture move cancelled.')
        return
      }
      if (!this._canPlace(x, y, tile)) {
        this._setStatus('Choose an empty floor tile away from the entrance path.')
        return
      }
      await this._moveFurniture(x, y, tile)
      return
    }
    const placedItemId = tile.metadata?.decorativeItemId
    if (placedItemId && DECOR_ITEM_IDS.has(placedItemId)) {
      if (tile.g !== 'house_floor' || !tile.m?.includes(HOME_FURNITURE[placedItemId])) {
        this._setStatus('That furniture record is invalid and cannot be moved.')
        return
      }
      await this._pickUp(x, y, tile, placedItemId)
      return
    }
    if (this._isMovableFurniture(tile)) {
      const layer = (tile.m ?? []).find(id => HOME_MOVABLE_FURNITURE_TILES.has(id))
      this._movingFurniture = { x, y, tile, name: (layer ?? 'Furniture').replace(/_/g, ' ') }
      this._selectedItemId = null
      this._render()
      this._setStatus(`Moving ${this._movingFurniture.name}. Tap an empty floor tile, or tap it again to cancel.`)
      return
    }
    if (!this._selectedItemId) {
      this._setStatus('Select furniture from your backpack first.')
      return
    }
    if (!this._canPlace(x, y, tile)) {
      this._setStatus('Choose an empty floor tile away from the entrance path.')
      return
    }
    await this._place(x, y, tile, this._selectedItemId)
  }

  private async _place(x: number, y: number, tile: TileData, itemId: string): Promise<void> {
    const player = getLocalPlayer()
    const inventory = (player.inventory ?? []).map(slot => ({ ...slot }))
    const slot = inventory.find(entry => entry.itemId === itemId && entry.quantity > 0)
    if (!slot) {
      this._selectedItemId = null
      this._render()
      this._setStatus('That furniture is no longer in your backpack.')
      return
    }
    slot.quantity--
    const nextInventory = inventory.filter(entry => entry.quantity > 0)
    const nextTile: TileData = {
      ...tile,
      m: [HOME_FURNITURE[itemId]],
      metadata: { ...(tile.metadata ?? {}), decorativeItemId: itemId },
    }
    await this._saveChanges([{ x, y, tile: nextTile }], nextInventory, 'Furniture placed.')
  }

  private async _pickUp(x: number, y: number, tile: TileData, itemId: string): Promise<void> {
    const player = getLocalPlayer()
    const item = ItemRegistry.get(itemId)
    const inventory = (player.inventory ?? []).map(slot => ({ ...slot }))
    const slot = inventory.find(entry => entry.itemId === itemId && entry.quantity < item.maxStack)
    if (slot) slot.quantity++
    else inventory.push({ itemId, quantity: 1, metadata: {} })

    const metadata = { ...(tile.metadata ?? {}) }
    delete metadata.decorativeItemId
    const remainingLayers = (tile.m ?? []).filter(layer => layer !== HOME_FURNITURE[itemId])
    const nextTile: TileData = {
      g: tile.g,
      ...(remainingLayers.length ? { m: remainingLayers } : {}),
      ...(tile.t ? { t: tile.t } : {}),
      ...(Object.keys(metadata).length ? { metadata } : {}),
    }
    this._selectedItemId = itemId
    await this._saveChanges([{ x, y, tile: nextTile }], inventory, `${item.name} picked up. Tap another floor tile to place it.`)
  }

  private async _moveFurniture(x: number, y: number, destination: TileData): Promise<void> {
    const moving = this._movingFurniture
    if (!moving) return
    const source = getTile(moving.x, moving.y)
    if (!source || !this._isMovableFurniture(source)) {
      this._movingFurniture = null
      this._render()
      this._setStatus('That furniture is no longer available to move.')
      return
    }
    const movedTile: TileData = { ...source, g: destination.g }
    const clearedSource: TileData = { g: source.g }
    const saved = await this._saveChanges([
      { x: moving.x, y: moving.y, tile: clearedSource },
      { x, y, tile: movedTile },
    ], undefined, 'Furniture moved.')
    if (saved) this._movingFurniture = null
  }

  private async _saveChanges(changes: Array<{ x: number; y: number; tile: TileData }>, inventory: NonNullable<ReturnType<typeof getLocalPlayer>['inventory']> | undefined, message: string): Promise<boolean> {
    const player = getLocalPlayer()
    const roomId = player.room
    if (!this._isOwnerRoom() || !roomId.startsWith('house_')) {
      this._setStatus('Only the owner can change this house.')
      return false
    }

    this._busy = true
    this._render()
    try {
      const updates: Record<string, unknown> = {}
      for (const change of changes) {
        updates[`map/${roomId}/${tileKey(change.x, change.y)}`] = change.tile
      }
      if (inventory) updates[`players/${player.id}/inventory`] = inventory
      await update(ref(db), updates)
      if (inventory) {
        player.inventory = inventory
        setLocalPlayer(player)
      }
      for (const change of changes) {
        setTile(change.x, change.y, change.tile)
        this.game.events.emit('decorationTileChanged', change.x, change.y)
      }
      this._setStatus(message)
      return true
    } catch (error) {
      console.error('Unable to save home decoration:', error)
      this._setStatus('Could not save that change. Check your connection and try again.')
      return false
    } finally {
      this._busy = false
      this._render()
    }
  }

  private _isMovableFurniture(tile: TileData): boolean {
    return tile.g === 'house_floor'
      && !tile.t
      && (tile.m ?? []).some(layer => HOME_MOVABLE_FURNITURE_TILES.has(layer))
  }

  private _canPlace(x: number, y: number, tile: TileData): boolean {
    const player = getLocalPlayer()
    const here = tileKey(Math.floor(player.x), Math.floor(player.y))
    return x > 0 && y > 0 && x < HOUSE_ROOM_SIZE - 1 && y < HOUSE_ROOM_SIZE - 1
      && tile.g === 'house_floor'
      && !(tile.m?.length)
      && !tile.t
      && !this._isReserved(x, y)
      && here !== tileKey(x, y)
      && !remotePlayerTiles.has(tileKey(x, y))
  }

  private _isReserved(x: number, y: number): boolean {
    return x === Math.floor(HOUSE_ROOM_SIZE / 2) && y >= HOUSE_ROOM_SIZE - 4
  }

  private _isOwnerRoom(): boolean {
    const player = getLocalPlayer()
    if (!player.house) return false
    return player.room === houseRoomId(player.house.x, player.house.y)
  }

  private _setStatus(message: string): void {
    const status = this._overlay?.querySelector<HTMLElement>('#decor-status')
    if (!status) return
    status.textContent = message
    status.classList.add('visible')
    window.clearTimeout(this._toastTimer)
    this._toastTimer = window.setTimeout(() => status.classList.remove('visible'), 3500)
  }

  private _close(): void {
    this._teardown()
    this.scene.stop()
  }

  private _teardown(): void {
    this._overlay?.remove()
    this._style?.remove()
    this._overlay = null
    this._style = null
  }

  shutdown(): void {
    window.clearTimeout(this._toastTimer)
    this._teardown()
  }
}

function _esc(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

const DECOR_CSS = `
  #decor-overlay {
    position:fixed; inset:0; z-index:220; display:flex; align-items:center; justify-content:center;
    padding:12px; background:rgba(0,0,0,.84); color:#ddd; font:12px monospace;
  }
  #decor-box { width:min(540px,96vw); max-height:96vh; overflow:auto; padding:14px; background:#101010; border:1px solid #66563c; }
  #decor-box header { display:flex; justify-content:space-between; align-items:center; color:#ffdd88; letter-spacing:.12em; }
  #decor-box header button, .decor-item { background:#191919; color:#ddd; border:1px solid #555; padding:6px; font:inherit; }
  #decor-box p { color:#aaa; margin:9px 0; }
  #decor-items { display:flex; flex-wrap:wrap; gap:5px; margin-bottom:10px; }
  .decor-item { display:flex; align-items:center; gap:5px; cursor:pointer; }
  .decor-item img { width:20px; height:20px; image-rendering:pixelated; }
  .decor-item.selected { border-color:#ffdd88; color:#ffdd88; }
  .decor-item:disabled, .decor-cell:disabled { cursor:wait; opacity:.6; }
  .decor-empty { color:#aaa; padding:6px; }
  #decor-room { display:grid; grid-template-columns:repeat(8, minmax(0, 1fr)); gap:2px; width:min(100%, 360px); margin:0 auto; }
  .decor-cell { aspect-ratio:1; position:relative; padding:0; border:1px solid #3b3426; background-color:#29251d; background-size:100% 100%; background-position:center; image-rendering:pixelated; }
  .decor-cell img { position:absolute; inset:0; width:100%; height:100%; object-fit:fill; image-rendering:pixelated; pointer-events:none; }
  .decor-cell.decor-valid { cursor:pointer; }
  .decor-cell.decor-valid:hover { outline:2px solid #88ffcc; z-index:1; }
  .decor-cell.decor-owned { cursor:pointer; outline:1px solid #ffdd88; }
  .decor-cell.decor-owned:hover { outline:2px solid #ffbb55; z-index:1; }
  .decor-cell.decor-movable { cursor:move; outline:1px solid #88bbff; }
  .decor-cell.decor-movable:hover, .decor-cell.decor-moving { outline:2px solid #66aaff; z-index:1; }
  .decor-cell.decor-blocked, .decor-cell.decor-reserved { cursor:not-allowed; filter:brightness(.7); }
  #decor-status { min-height:16px; margin-top:10px; color:#88ffcc; text-align:center; }
  @media(max-width:480px) { #decor-box { padding:9px; } .decor-item { font-size:10px; } }
`
