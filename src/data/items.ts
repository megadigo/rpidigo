import type { ItemDefinition } from '../registry/types'

export const items: ItemDefinition[] = [
  // ── Materials ─────────────────────────────────────────────────────────────
  { id: 'wood',         name: 'Wood',        stackable: true,  maxStack: 99, spriteFrame: 'wood.png',        category: 'material' },
  { id: 'stone',        name: 'Stone',       stackable: true,  maxStack: 99, spriteFrame: 'stone.png',       category: 'material' },
  { id: 'iron_ore',     name: 'Iron Ore',    stackable: true,  maxStack: 99, spriteFrame: 'iron_ore.png',    category: 'material' },
  { id: 'iron_bar',     name: 'Iron Bar',    stackable: true,  maxStack: 99, spriteFrame: 'iron_bar.png',    category: 'material' },
  { id: 'gold_coin',    name: 'Gold Coin',   stackable: true,  maxStack: 9999, spriteFrame: 'gold_coin.png', category: 'material' },
  { id: 'mushroom_item',name: 'Mushroom',    stackable: true,  maxStack: 20, spriteFrame: 'mushroom.png',    category: 'material' },
  { id: 'leather',      name: 'Leather',     stackable: true,  maxStack: 99, spriteFrame: 'leather.png',     category: 'material' },

  // ── Craftable home furniture ──────────────────────────────────────────────
  { id: 'furniture_table', name: 'Dining Table', stackable: true, maxStack: 20, spriteFrame: 'Table.png', category: 'furniture' },
  { id: 'furniture_chair', name: 'Wooden Chair (Left)', stackable: true, maxStack: 20, spriteFrame: 'ChairLeft.png', category: 'furniture' },
  { id: 'furniture_sofa',  name: 'Sofa',         stackable: true, maxStack: 20, spriteFrame: 'Sofa.png', category: 'furniture' },
  { id: 'furniture_bed',   name: 'Bed',          stackable: true, maxStack: 20, spriteFrame: 'Bed.png', category: 'furniture' },
  { id: 'furniture_book_closed', name: 'Closed Book', stackable: true, maxStack: 20, spriteFrame: 'BookClose.png', category: 'furniture' },
  { id: 'furniture_book_open', name: 'Open Book', stackable: true, maxStack: 20, spriteFrame: 'BookOpen.png', category: 'furniture' },
  { id: 'furniture_cauldron', name: 'Cauldron', stackable: true, maxStack: 20, spriteFrame: 'Cauldron.png', category: 'furniture' },
  { id: 'furniture_chair_down', name: 'Wooden Chair (Down)', stackable: true, maxStack: 20, spriteFrame: 'ChairDown.png', category: 'furniture' },
  { id: 'furniture_chair_right', name: 'Wooden Chair (Right)', stackable: true, maxStack: 20, spriteFrame: 'ChairRight.png', category: 'furniture' },
  { id: 'furniture_chair_up', name: 'Wooden Chair (Up)', stackable: true, maxStack: 20, spriteFrame: 'ChairUp.png', category: 'furniture' },
  { id: 'furniture_flower', name: 'Flower', stackable: true, maxStack: 20, spriteFrame: 'Flower.png', category: 'furniture' },
  { id: 'furniture_kitchen_counter', name: 'Kitchen Counter', stackable: true, maxStack: 20, spriteFrame: 'KitchenCounter.png', category: 'furniture' },
  { id: 'furniture_kitchen_sink', name: 'Kitchen Sink', stackable: true, maxStack: 20, spriteFrame: 'KitchenSink.png', category: 'furniture' },
  { id: 'furniture_pen', name: 'Pen', stackable: true, maxStack: 20, spriteFrame: 'Pen.png', category: 'furniture' },
  { id: 'furniture_shelf', name: 'Shelf', stackable: true, maxStack: 20, spriteFrame: 'Shelf.png', category: 'furniture' },
  { id: 'furniture_shelf_books', name: 'Bookshelf', stackable: true, maxStack: 20, spriteFrame: 'ShelfBooks.png', category: 'furniture' },

  // ── Consumables ───────────────────────────────────────────────────────────
  { id: 'health_potion',  name: 'Health Potion',  stackable: true, maxStack: 20, spriteFrame: 'health_potion.png',  category: 'consumable' },
  { id: 'mana_potion',    name: 'Mana Potion',    stackable: true, maxStack: 20, spriteFrame: 'mana_potion.png',    category: 'consumable' },
  { id: 'antidote',       name: 'Antidote',       stackable: true, maxStack: 20, spriteFrame: 'antidote.png',       category: 'consumable' },
  { id: 'cooked_mushroom',name: 'Cooked Mushroom',stackable: true, maxStack: 20, spriteFrame: 'cooked_mushroom.png',category: 'consumable' },

  // ── Tools ─────────────────────────────────────────────────────────────────
  { id: 'axe',    name: 'Woodcutter\'s Axe', stackable: false, maxStack: 1, spriteFrame: 'axe.png',    category: 'tool' },
  { id: 'pickaxe',name: 'Pickaxe',           stackable: false, maxStack: 1, spriteFrame: 'pickaxe.png',category: 'tool' },
  { id: 'scythe', name: 'Scythe',            stackable: false, maxStack: 1, spriteFrame: 'scythe.png', category: 'tool' },

  // ── Elemental materials (Step 20) ─────────────────────────────────────────
  { id: 'mana_crystal',  name: 'Mana Crystal',  stackable: true, maxStack: 20, spriteFrame: 'mana_crystal.png',  category: 'material' },
  { id: 'sand_crystal',  name: 'Sand Crystal',  stackable: true, maxStack: 20, spriteFrame: 'sand_crystal.png',  category: 'material' },
  { id: 'ectoplasm',     name: 'Ectoplasm',     stackable: true, maxStack: 20, spriteFrame: 'ectoplasm.png',     category: 'material' },
  { id: 'dark_crystal',  name: 'Dark Crystal',  stackable: true, maxStack: 20, spriteFrame: 'dark_crystal.png',  category: 'material' },
  { id: 'ancient_wood',  name: 'Ancient Wood',  stackable: true, maxStack: 20, spriteFrame: 'ancient_wood.png',  category: 'material' },

  // ── Keys ──────────────────────────────────────────────────────────────────
  { id: 'dungeon_key', name: 'Dungeon Key', stackable: true, maxStack: 5, spriteFrame: 'dungeon_key.png', category: 'key' },
]
