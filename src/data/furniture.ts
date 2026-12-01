export const HOME_FURNITURE: Readonly<Record<string, string>> = {
  furniture_table: 'table',
  furniture_chair: 'chair_left',
  furniture_sofa: 'sofa',
  furniture_bed: 'bed',
  furniture_book_closed: 'book_closed',
  furniture_book_open: 'book_open',
  furniture_cauldron: 'cauldron',
  furniture_chair_down: 'chair_down',
  furniture_chair_right: 'chair_right',
  furniture_chair_up: 'chair_up',
  furniture_flower: 'flower',
  furniture_kitchen_counter: 'kitchen_counter',
  furniture_kitchen_sink: 'kitchen_sink',
  furniture_pen: 'pen',
  furniture_shelf: 'shelf',
  furniture_shelf_books: 'shelf_books',
}

export const HOME_MOVABLE_FURNITURE_TILES: ReadonlySet<string> = new Set([
  ...Object.values(HOME_FURNITURE),
  'workbench',
  'chest',
  'vendor_stall',
])
