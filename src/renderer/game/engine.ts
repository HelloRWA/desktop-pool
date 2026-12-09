import Matter from 'matter-js'
import type { BallEntity } from './balls'
import { REST_SPEED } from './rules'
import type { TableLayout } from './table'

type PocketHandler = (ball: BallEntity) => void

/**
 * Matter.js world for the table: zero gravity (top-down view), eight static
 * rail segments split around the pocket gaps, and six sensor pockets.
 */
export class PoolEngine {
  readonly engine: Matter.Engine
  private readonly pocketBodyIds = new Set<number>()
  private readonly entityByBodyId = new Map<number, BallEntity>()
  private readonly pocketHandlers: PocketHandler[] = []
  private readonly escapedBodyIds = new Set<number>()

  constructor(private readonly layout: TableLayout) {
    this.engine = Matter.Engine.create()
    this.engine.gravity.y = 0
    this.engine.gravity.x = 0

    const railOptions: Matter.IChamferableBodyDefinition = {
      isStatic: true,
      label: 'rail',
      restitution: 0.72,
      friction: 0.08
    }

    for (const rail of layout.rails) {
      Matter.World.add(
        this.engine.world,
        Matter.Bodies.rectangle(rail.x, rail.y, rail.width, rail.height, railOptions)
      )
    }

    for (const pocket of layout.pockets) {
      const sensor = Matter.Bodies.circle(pocket.x, pocket.y, pocket.r, {
        isStatic: true,
        isSensor: true,
        label: 'pocket'
      })
      this.pocketBodyIds.add(sensor.id)
      Matter.World.add(this.engine.world, sensor)
    }

    Matter.Events.on(this.engine, 'collisionStart', (event) => this.handleCollisions(event))
  }

  addBall(entity: BallEntity): void {
    this.entityByBodyId.set(entity.body.id, entity)
    Matter.World.add(this.engine.world, entity.body)
  }

  removeBall(entity: BallEntity): void {
    this.entityByBodyId.delete(entity.body.id)
    Matter.World.remove(this.engine.world, entity.body)
  }

  onPocketed(handler: PocketHandler): void {
    this.pocketHandlers.push(handler)
  }

  step(deltaMs: number): void {
    Matter.Engine.update(this.engine, deltaMs)
    this.captureEscapedBalls()
  }

  /**
   * Safety net for discrete-step tunneling: a fast ball can cross a pocket
   * sensor between frames and leave the table through a rail gap. Anything
   * whose center gets a full ball-radius past the felt is counted as potted.
   */
  private captureEscapedBalls(): void {
    const { play } = this.layout
    for (const entity of this.entityByBodyId.values()) {
      if (entity.pocketed || this.escapedBodyIds.has(entity.body.id)) continue
      const { x, y } = entity.body.position
      const r = entity.body.circleRadius ?? this.layout.ballRadius
      const outside =
        x < play.x - r ||
        x > play.x + play.width + r ||
        y < play.y - r ||
        y > play.y + play.height + r
      if (outside) {
        this.escapedBodyIds.add(entity.body.id)
        for (const handler of this.pocketHandlers) handler(entity)
      }
    }
  }

  /**
   * True when every active ball is effectively at rest. Slow bodies are
   * snapped to zero so the player never waits for an endless micro-roll.
   */
  allStopped(entities: BallEntity[]): boolean {
    let stopped = true
    for (const entity of entities) {
      if (entity.pocketed) continue
      const speed = entity.body.speed
      if (speed > REST_SPEED) {
        stopped = false
      } else if (speed > 0) {
        Matter.Body.setVelocity(entity.body, { x: 0, y: 0 })
        Matter.Body.setAngularVelocity(entity.body, 0)
      }
    }
    return stopped
  }

  private handleCollisions(event: Matter.IEventCollision<Matter.Engine>): void {
    for (const pair of event.pairs) {
      const pocketId = this.pocketBodyIds.has(pair.bodyA.id)
        ? pair.bodyA.id
        : this.pocketBodyIds.has(pair.bodyB.id)
          ? pair.bodyB.id
          : null
      if (pocketId === null) continue

      const ballBody = pair.bodyA.id === pocketId ? pair.bodyB : pair.bodyA
      const entity = this.entityByBodyId.get(ballBody.id)
      if (entity && !entity.pocketed) {
        for (const handler of this.pocketHandlers) handler(entity)
      }
    }
  }
}
