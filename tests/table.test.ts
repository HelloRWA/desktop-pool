import { describe, expect, it } from 'vitest'
import { buildRailSpecs, computeTableLayout } from '../src/renderer/game/table'

describe('computeTableLayout', () => {
  const layout = computeTableLayout(1920, 1080)

  it('builds six pockets and eight rail segments', () => {
    expect(layout.pockets).toHaveLength(6)
    expect(layout.rails).toHaveLength(8)
  })

  it('keeps the playfield inside the outer table', () => {
    expect(layout.play.x).toBeGreaterThan(0)
    expect(layout.play.y).toBeGreaterThan(0)
    expect(layout.play.x + layout.play.width).toBeLessThanOrEqual(1920)
    expect(layout.play.y + layout.play.height).toBeLessThanOrEqual(1080)
  })

  it('places the rack apex, cue spot and center inside the felt', () => {
    for (const point of [layout.rackApex, layout.cueSpot, layout.centerSpot]) {
      expect(point.x).toBeGreaterThan(layout.play.x)
      expect(point.x).toBeLessThan(layout.play.x + layout.play.width)
      expect(point.y).toBeGreaterThan(layout.play.y)
      expect(point.y).toBeLessThan(layout.play.y + layout.play.height)
    }
  })

  it('fits the 15-ball triangle inside the playfield width', () => {
    const triangleWidth = 5 * layout.ballRadius * 2.05
    expect(triangleWidth).toBeLessThan(layout.play.width * 0.4)
  })
})

describe('buildRailSpecs', () => {
  it('splits every rail around the pocket gaps', () => {
    const play = { x: 100, y: 80, width: 1600, height: 800 }
    const rails = buildRailSpecs(play, 40, 30)
    expect(rails).toHaveLength(8)
    // No rail segment may span a full long edge (that would block pockets).
    for (const rail of rails) {
      expect(rail.width).toBeLessThan(play.width)
      expect(rail.height).toBeLessThan(play.height)
    }
  })
})
