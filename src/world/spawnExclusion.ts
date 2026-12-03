/** Three-tile Chebyshev exclusion around the planned 2×2 final entrance. */
export function isNearFinalDungeon(x: number, y: number): boolean {
  return x >= 496 && x <= 503 && y >= 496 && y <= 503
}
