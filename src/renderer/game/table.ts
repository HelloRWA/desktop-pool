/**
 * Pure table geometry. No Matter.js imports here so the math is trivially
 * unit-testable and reusable by the renderer.
 */

export interface Vec2 {
  x: number
  y: number
}

export interface RectSpec {
  x: number
  y: number
  width: number
  height: number
}

export interface PocketSpec extends Vec2 {
  /** Sensor body radius (slightly larger than the visual mouth) */
  r: number
}

export interface TableLayout {
  /** Outer table size including the wooden frame */
  outerWidth: number
  outerHeight: number
  /** Felt playfield */
  play: RectSpec
  railThickness: number
  ballRadius: number
  pockets: PocketSpec[]
  /** Static rail segments, already split around the pocket gaps */
  rails: RectSpec[]
  rackApex: Vec2
  cueSpot: Vec2
  centerSpot: Vec2
}

export function computeTableLayout(viewportWidth: number, viewportHeight: number): TableLayout {
  // Keep a classic 2:1 table, fit inside the viewport with breathing room.
  let tableWidth = viewportWidth * 0.94
  let tableHeight = tableWidth / 2
  if (tableHeight > viewportHeight * 0.84) {
    tableHeight = viewportHeight * 0.84
    tableWidth = tableHeight * 2
  }

  const outerX = (viewportWidth - tableWidth) / 2
  const outerY = (viewportHeight - tableHeight) / 2
  const railThickness = tableWidth * 0.03

  const play: RectSpec = {
    x: outerX + railThickness,
    y: outerY + railThickness,
    width: tableWidth - railThickness * 2,
    height: tableHeight - railThickness * 2
  }

  const ballRadius = play.height / 34
  const pocketR = ballRadius * 1.75

  const pockets: PocketSpec[] = [
    { x: play.x, y: play.y, r: pocketR },
    { x: play.x + play.width / 2, y: play.y, r: pocketR * 0.92 },
    { x: play.x + play.width, y: play.y, r: pocketR },
    { x: play.x, y: play.y + play.height, r: pocketR },
    { x: play.x + play.width / 2, y: play.y + play.height, r: pocketR * 0.92 },
    { x: play.x + play.width, y: play.y + play.height, r: pocketR }
  ]

  const rails = buildRailSpecs(play, railThickness, pocketR)

  const rackApex = { x: play.x + play.width * 0.7, y: play.y + play.height / 2 }
  const cueSpot = { x: play.x + play.width * 0.25, y: play.y + play.height / 2 }
  const centerSpot = { x: play.x + play.width / 2, y: play.y + play.height / 2 }

  return {
    outerWidth: tableWidth,
    outerHeight: tableHeight,
    play,
    railThickness,
    ballRadius,
    pockets,
    rails,
    rackApex,
    cueSpot,
    centerSpot
  }
}

/**
 * Build eight rail segments. Each long rail is split around its middle
 * pocket and both corner pockets, leaving real gaps the balls can fall into.
 */
export function buildRailSpecs(play: RectSpec, railThickness: number, pocketR: number): RectSpec[] {
  const gap = pocketR * 1.05
  const rails: RectSpec[] = []

  const horizontalLength = play.width / 2 - gap * 2
  const verticalLength = play.height / 2 - gap * 2

  // Top rail (two segments flanking the middle pocket)
  rails.push({
    x: play.x + gap + horizontalLength / 2,
    y: play.y - railThickness / 2,
    width: horizontalLength,
    height: railThickness
  })
  rails.push({
    x: play.x + play.width / 2 + gap + horizontalLength / 2,
    y: play.y - railThickness / 2,
    width: horizontalLength,
    height: railThickness
  })

  // Bottom rail
  rails.push({
    x: play.x + gap + horizontalLength / 2,
    y: play.y + play.height + railThickness / 2,
    width: horizontalLength,
    height: railThickness
  })
  rails.push({
    x: play.x + play.width / 2 + gap + horizontalLength / 2,
    y: play.y + play.height + railThickness / 2,
    width: horizontalLength,
    height: railThickness
  })

  // Left rail (two segments)
  rails.push({
    x: play.x - railThickness / 2,
    y: play.y + gap + verticalLength / 2,
    width: railThickness,
    height: verticalLength
  })
  rails.push({
    x: play.x - railThickness / 2,
    y: play.y + play.height / 2 + gap + verticalLength / 2,
    width: railThickness,
    height: verticalLength
  })

  // Right rail
  rails.push({
    x: play.x + play.width + railThickness / 2,
    y: play.y + gap + verticalLength / 2,
    width: railThickness,
    height: verticalLength
  })
  rails.push({
    x: play.x + play.width + railThickness / 2,
    y: play.y + play.height / 2 + gap + verticalLength / 2,
    width: railThickness,
    height: verticalLength
  })

  return rails
}
