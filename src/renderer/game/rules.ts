/**
 * Pure game-rule helpers. Everything here is side-effect free so the whole
 * casual rule set can be covered by unit tests without spinning up Matter.js.
 */
import type { BallEntity } from './balls'
import type { TableLayout, Vec2 } from './table'

/**
 * Triangle rack positions for `count` balls. Row 0 is the apex and rows grow
 * backwards (toward -x) like a standard pool triangle.
 */
export function rackPositions(count: number, apex: Vec2, ballRadius: number): Vec2[] {
  const spacing = ballRadius * 2.05
  const positions: Vec2[] = []
  let remaining = count

  for (let row = 0; remaining > 0; row++) {
    for (let col = 0; col <= row && remaining > 0; col++) {
      positions.push({
        x: apex.x - row * spacing * 0.866,
        y: apex.y + (col - row / 2) * spacing
      })
      remaining--
    }
  }
  return positions
}

/**
 * Matter's applyForce expects an absolute force (mass * acceleration).
 * Full-power pull => forceFactor of 1; the constant was tuned by feel.
 */
export function shootForce(direction: Vec2, power: number, mass: number): Vec2 {
  const forceFactor = 0.075 * Math.max(0, Math.min(1, power))
  return {
    x: direction.x * forceFactor * mass,
    y: direction.y * forceFactor * mass
  }
}

/** Ball-in-hand placement: inside the felt, clear of other balls and pockets. */
export function isPlacementValid(
  point: Vec2,
  ballRadius: number,
  layout: TableLayout,
  otherBalls: BallEntity[]
): boolean {
  const { play, pockets } = layout
  if (
    point.x < play.x + ballRadius ||
    point.x > play.x + play.width - ballRadius ||
    point.y < play.y + ballRadius ||
    point.y > play.y + play.height - ballRadius
  ) {
    return false
  }

  for (const pocket of pockets) {
    if (distance(point, pocket) < pocket.r + ballRadius * 0.4) return false
  }

  for (const ball of otherBalls) {
    if (ball.pocketed) continue
    if (distance(point, ball.body.position) < ballRadius * 2.08) return false
  }
  return true
}

export function isClearTable(balls: BallEntity[]): boolean {
  return balls.every((ball) => ball.isCue || ball.pocketed)
}

export function distance(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

export function normalize(vector: Vec2): Vec2 {
  const length = Math.hypot(vector.x, vector.y)
  if (length === 0) return { x: 0, y: 0 }
  return { x: vector.x / length, y: vector.y / length }
}

/** Balls below this speed are considered at rest and get snapped to zero. */
export const REST_SPEED = 0.35
