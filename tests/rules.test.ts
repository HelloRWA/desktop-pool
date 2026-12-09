import { describe, expect, it } from 'vitest'
import type { BallEntity } from '../src/renderer/game/balls'
import {
  distance,
  isClearTable,
  isPlacementValid,
  normalize,
  rackPositions,
  shootForce
} from '../src/renderer/game/rules'
import { computeTableLayout } from '../src/renderer/game/table'

function stubBall(x: number, y: number, pocketed = false, isCue = false): BallEntity {
  return {
    id: isCue ? 'cue-ball' : `ball-${x}-${y}`,
    item: null,
    isCue,
    body: { position: { x, y } } as BallEntity['body'],
    texture: null,
    fallbackColor: '#000',
    pocketed
  }
}

describe('rackPositions', () => {
  it('returns exactly the requested number of positions', () => {
    const layout = computeTableLayout(1920, 1080)
    expect(rackPositions(15, layout.rackApex, layout.ballRadius)).toHaveLength(15)
    expect(rackPositions(3, layout.rackApex, layout.ballRadius)).toHaveLength(3)
    expect(rackPositions(0, layout.rackApex, layout.ballRadius)).toHaveLength(0)
  })

  it('starts the apex at the given point and grows rows backwards', () => {
    const layout = computeTableLayout(1920, 1080)
    const positions = rackPositions(6, layout.rackApex, layout.ballRadius)
    expect(positions[0]).toEqual(layout.rackApex)
    // Row 1 must sit behind the apex (smaller x).
    expect(positions[1].x).toBeLessThan(layout.rackApex.x)
  })

  it('never produces overlapping positions', () => {
    const layout = computeTableLayout(1920, 1080)
    const positions = rackPositions(15, layout.rackApex, layout.ballRadius)
    const keys = new Set(positions.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`))
    expect(keys.size).toBe(15)
  })
})

describe('shootForce', () => {
  it('is zero at zero power', () => {
    expect(shootForce({ x: 1, y: 0 }, 0, 10)).toEqual({ x: 0, y: 0 })
  })

  it('scales linearly with power and mass', () => {
    const half = shootForce({ x: 1, y: 0 }, 0.5, 10)
    const full = shootForce({ x: 1, y: 0 }, 1, 10)
    expect(half.x).toBeCloseTo(full.x / 2, 10)
    const doubledMass = shootForce({ x: 1, y: 0 }, 1, 20)
    expect(doubledMass.x).toBeCloseTo(full.x * 2, 10)
  })

  it('clamps power above 1 to full power', () => {
    const full = shootForce({ x: 1, y: 0 }, 1, 10)
    const over = shootForce({ x: 1, y: 0 }, 5, 10)
    expect(over).toEqual(full)
  })
})

describe('isPlacementValid', () => {
  const layout = computeTableLayout(1920, 1080)

  it('accepts a free spot in the middle of the felt', () => {
    const point = { x: layout.play.x + layout.play.width * 0.4, y: layout.play.y + 30 }
    expect(isPlacementValid(point, layout.ballRadius, layout, [])).toBe(true)
  })

  it('rejects points outside the playfield', () => {
    expect(
      isPlacementValid({ x: 5, y: 5 }, layout.ballRadius, layout, [])
    ).toBe(false)
  })

  it('rejects points inside a pocket mouth', () => {
    const pocket = layout.pockets[0]
    expect(
      isPlacementValid(
        { x: pocket.x + 2, y: pocket.y + 2 },
        layout.ballRadius,
        layout,
        []
      )
    ).toBe(false)
  })

  it('rejects points overlapping another ball', () => {
    const other = stubBall(layout.play.x + 300, layout.play.y + 200)
    expect(
      isPlacementValid(
        { x: other.body.position.x + 5, y: other.body.position.y },
        layout.ballRadius,
        layout,
        [other]
      )
    ).toBe(false)
  })

  it('ignores pocketed balls when checking overlap', () => {
    const pocketed = stubBall(layout.play.x + 300, layout.play.y + 200, true)
    expect(
      isPlacementValid(
        { x: pocketed.body.position.x, y: pocketed.body.position.y },
        layout.ballRadius,
        layout,
        [pocketed]
      )
    ).toBe(true)
  })
})

describe('isClearTable', () => {
  it('is clear when only the cue ball remains', () => {
    expect(isClearTable([stubBall(0, 0, false, true)])).toBe(true)
  })

  it('is not clear while object balls remain', () => {
    expect(
      isClearTable([stubBall(0, 0, false, true), stubBall(10, 10, false, false)])
    ).toBe(false)
  })

  it('counts pocketed object balls as gone', () => {
    expect(
      isClearTable([stubBall(0, 0, false, true), stubBall(10, 10, true, false)])
    ).toBe(true)
  })
})

describe('vector helpers', () => {
  it('normalizes to unit length', () => {
    const v = normalize({ x: 3, y: 4 })
    expect(distance(v, { x: 0, y: 0 })).toBeCloseTo(1, 10)
  })

  it('handles zero vectors without NaN', () => {
    expect(normalize({ x: 0, y: 0 })).toEqual({ x: 0, y: 0 })
  })
})
