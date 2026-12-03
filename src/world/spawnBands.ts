export function isOuterBand(x: number, y: number): boolean {
  return x < 100 || x >= 900 || y < 100 || y >= 900
}

export function isValidStartingPosition(x: number, y: number): boolean {
  const houseY = y - 2
  return x >= 3 && x <= 996 && houseY >= 3 && houseY <= 996 &&
    isOuterBand(x, y) && isOuterBand(x, houseY)
}
