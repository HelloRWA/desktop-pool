import Matter from 'matter-js'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { PoolEngine } from '../src/renderer/game/engine'
import { createCueBall, rackObjectBalls, type BallEntity } from '../src/renderer/game/balls'
import { computeTableLayout } from '../src/renderer/game/table'
import { shootForce } from '../src/renderer/game/rules'
import type { DesktopItem } from '../src/shared/types'

function fakeItem(index: number): DesktopItem {
  return {
    id: `ball-${index}`,
    name: `file-${index}.txt`,
    path: `/desktop/file-${index}.txt`,
    isDirectory: false,
    iconDataUrl: ''
  }
}

describe('PoolEngine physics integration', () => {
  const layout = computeTableLayout(1920, 1080)
  let engine: PoolEngine
  let balls: BallEntity[]

  beforeEach(() => {
    engine = new PoolEngine(layout)
    balls = [createCueBall(layout), ...rackObjectBalls([0, 1, 2].map(fakeItem), layout)]
    for (const ball of balls) engine.addBall(ball)
  })

  afterEach(() => {
    Matter.Engine.clear(engine.engine)
  })

  it('starts with every ball at rest', () => {
    expect(engine.allStopped(balls)).toBe(true)
  })

  it('moves the cue ball and transfers energy through collisions after a shot', () => {
    const cue = balls.find((b) => b.isCue)!
    const start = { ...cue.body.position }
    const objectStarts = balls
      .filter((b) => !b.isCue)
      .map((b) => ({ id: b.id, ...b.body.position }))

    // Aim straight down the table toward the rack.
    const force = shootForce({ x: 1, y: 0 }, 1, cue.body.mass)
    Matter.Body.applyForce(cue.body, cue.body.position, force)

    for (let i = 0; i < 60; i++) engine.step(1000 / 60)

    expect(cue.body.position.x).toBeGreaterThan(start.x)
    expect(engine.allStopped(balls)).toBe(false)

    // Keep simulating until everything settles (friction must stop the table).
    let frames = 0
    while (!engine.allStopped(balls) && frames < 2400) {
      engine.step(1000 / 60)
      frames++
    }
    expect(frames).toBeLessThan(2400)
    expect(engine.allStopped(balls)).toBe(true)

    // At least one object ball was displaced by the collision.
    const movedAny = objectStarts.some((startPos) => {
      const ball = balls.find((b) => b.id === startPos.id)!
      return Math.hypot(ball.body.position.x - startPos.x, ball.body.position.y - startPos.y) > 4
    })
    expect(movedAny).toBe(true)
  })

  it('keeps balls inside the table bounds while bouncing around', () => {
    // Mirror production: a ball reaching a pocket is removed from the world.
    engine.onPocketed((ball) => {
      ball.pocketed = true
      engine.removeBall(ball)
    })

    const cue = balls.find((b) => b.isCue)!
    Matter.Body.setVelocity(cue.body, { x: 28, y: 17 })

    for (let i = 0; i < 600; i++) {
      engine.step(1000 / 60)
      for (const ball of balls) {
        if (ball.pocketed) continue
        const { x, y } = ball.body.position
        const r = ball.body.circleRadius ?? layout.ballRadius
        expect(x).toBeGreaterThan(layout.play.x - r - 2)
        expect(x).toBeLessThan(layout.play.x + layout.play.width + r + 2)
        expect(y).toBeGreaterThan(layout.play.y - r - 2)
        expect(y).toBeLessThan(layout.play.y + layout.play.height + r + 2)
      }
    }
  })

  it('fires the pocket handler when a ball overlaps a pocket sensor', () => {
    const pocketed: BallEntity[] = []
    engine.onPocketed((ball) => pocketed.push(ball))

    const victim = balls.find((b) => !b.isCue)!
    const pocket = layout.pockets[0]
    Matter.Body.setPosition(victim.body, { x: pocket.x, y: pocket.y })

    for (let i = 0; i < 5; i++) engine.step(1000 / 60)

    expect(pocketed).toHaveLength(1)
    expect(pocketed[0].id).toBe(victim.id)
  })

  it('does not pocket balls merely rolling near (but outside) a sensor', () => {
    const pocketed: BallEntity[] = []
    engine.onPocketed((ball) => pocketed.push(ball))

    const victim = balls.find((b) => !b.isCue)!
    const pocket = layout.pockets[0]
    Matter.Body.setPosition(victim.body, {
      x: pocket.x + pocket.r + (victim.body.circleRadius ?? layout.ballRadius) * 1.4,
      y: pocket.y
    })

    for (let i = 0; i < 10; i++) engine.step(1000 / 60)
    expect(pocketed).toHaveLength(0)
  })
})
