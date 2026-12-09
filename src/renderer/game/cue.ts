import type { BallEntity } from './balls'
import type { AimView, CuePhase } from './render'
import { distance, isPlacementValid, normalize, shootForce } from './rules'
import type { TableLayout, Vec2 } from './table'

interface ControllerCallbacks {
  getBalls(): BallEntity[]
  getLayout(): TableLayout
  onShoot(force: Vec2): void
  onPlace(point: Vec2): void
  onOpen(ball: BallEntity): void
}

const MAX_DRAG_PX = 260
const MIN_SHOOT_POWER = 0.03

/**
 * Mouse state machine:
 *  ready        — press and drag to aim/charge, release to shoot
 *  moving       — balls in motion, input ignored
 *  ball-in-hand — click a valid spot to place the cue ball after a scratch
 */
export class CueController {
  phase: CuePhase = 'ready'
  mouse: Vec2 = { x: 0, y: 0 }
  power = 0
  direction: Vec2 = { x: 1, y: 0 }
  placementValid = false
  private charging = false
  private readonly cleanups: Array<() => void> = []

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly callbacks: ControllerCallbacks
  ) {}

  attach(): void {
    this.canvas.addEventListener('mousemove', this.handleMove)
    this.canvas.addEventListener('mousedown', this.handleDown)
    window.addEventListener('mouseup', this.handleUp)
    this.canvas.addEventListener('dblclick', this.handleDoubleClick)
    this.cleanups.push(
      () => this.canvas.removeEventListener('mousemove', this.handleMove),
      () => this.canvas.removeEventListener('mousedown', this.handleDown),
      () => window.removeEventListener('mouseup', this.handleUp),
      () => this.canvas.removeEventListener('dblclick', this.handleDoubleClick)
    )
  }

  detach(): void {
    for (const cleanup of this.cleanups) cleanup()
    this.cleanups.length = 0
  }

  setPhase(phase: CuePhase): void {
    this.phase = phase
    this.charging = false
    this.power = 0
  }

  getAimView(): AimView {
    return {
      phase: this.phase,
      mouse: this.mouse,
      power: this.power,
      direction: this.direction,
      placementValid: this.placementValid
    }
  }

  private toLocal(event: MouseEvent): Vec2 {
    const rect = this.canvas.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  private cueBall(): BallEntity | null {
    return this.callbacks.getBalls().find((ball) => ball.isCue && !ball.pocketed) ?? null
  }

  private readonly handleMove = (event: MouseEvent): void => {
    this.mouse = this.toLocal(event)

    if (this.phase === 'ball-in-hand') {
      this.placementValid = isPlacementValid(
        this.mouse,
        this.callbacks.getLayout().ballRadius,
        this.callbacks.getLayout(),
        this.callbacks.getBalls()
      )
      return
    }

    if (this.phase !== 'ready') return
    const cue = this.cueBall()
    if (!cue) return

    const offset = {
      x: this.mouse.x - cue.body.position.x,
      y: this.mouse.y - cue.body.position.y
    }
    if (distance(offset, { x: 0, y: 0 }) > 4) {
      this.direction = normalize(offset)
    }
    if (this.charging) {
      this.power = Math.min(1, distance(this.mouse, cue.body.position) / MAX_DRAG_PX)
    }
  }

  private readonly handleDown = (event: MouseEvent): void => {
    if (event.button !== 0) return

    if (this.phase === 'ball-in-hand') {
      if (this.placementValid) {
        this.callbacks.onPlace(this.mouse)
        this.setPhase('ready')
      }
      return
    }

    if (this.phase === 'ready') this.charging = true
  }

  private readonly handleUp = (): void => {
    if (this.phase !== 'ready' || !this.charging) return
    this.charging = false

    if (this.power < MIN_SHOOT_POWER) {
      this.power = 0
      return
    }

    const cue = this.cueBall()
    if (!cue) return
    const force = shootForce(this.direction, this.power, cue.body.mass)
    this.power = 0
    this.setPhase('moving')
    this.callbacks.onShoot(force)
  }

  private readonly handleDoubleClick = (event: MouseEvent): void => {
    if (this.phase !== 'ready') return
    const point = this.toLocal(event)
    const hit = this.callbacks
      .getBalls()
      .find(
        (ball) =>
          !ball.pocketed &&
          !ball.isCue &&
          distance(point, ball.body.position) <= (ball.body.circleRadius ?? 12)
      )
    if (hit) this.callbacks.onOpen(hit)
  }
}
