import type { BallEntity } from './balls'
import type { TableLayout, Vec2 } from './table'

export type CuePhase = 'ball-in-hand' | 'ready' | 'moving'

export interface AimView {
  phase: CuePhase
  mouse: Vec2
  power: number
  direction: Vec2
  placementValid: boolean
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
): void {
  ctx.beginPath()
  ctx.roundRect(x, y, width, height, radius)
}

function drawFrameAndFelt(ctx: CanvasRenderingContext2D, layout: TableLayout): void {
  const { play, railThickness, outerWidth, outerHeight } = layout
  const frameX = play.x - railThickness
  const frameY = play.y - railThickness

  const wood = ctx.createLinearGradient(frameX, frameY, frameX, frameY + outerHeight)
  wood.addColorStop(0, '#6b4423')
  wood.addColorStop(0.5, '#4a2d14')
  wood.addColorStop(1, '#33200f')
  roundedRect(ctx, frameX, frameY, outerWidth, outerHeight, railThickness * 0.9)
  ctx.fillStyle = wood
  ctx.fill()

  const felt = ctx.createRadialGradient(
    play.x + play.width / 2,
    play.y + play.height / 2,
    play.height * 0.2,
    play.x + play.width / 2,
    play.y + play.height / 2,
    play.width * 0.6
  )
  felt.addColorStop(0, '#15803d')
  felt.addColorStop(1, '#0b5229')
  roundedRect(ctx, play.x, play.y, play.width, play.height, railThickness * 0.45)
  ctx.fillStyle = felt
  ctx.fill()

  // Head string and spots
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(layout.cueSpot.x, play.y)
  ctx.lineTo(layout.cueSpot.x, play.y + play.height)
  ctx.stroke()
  for (const spot of [layout.cueSpot, layout.centerSpot, layout.rackApex]) {
    ctx.beginPath()
    ctx.arc(spot.x, spot.y, 3, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255,255,255,0.25)'
    ctx.fill()
  }
}

function drawRails(ctx: CanvasRenderingContext2D, layout: TableLayout): void {
  ctx.fillStyle = '#0a3d2a'
  for (const rail of layout.rails) {
    roundedRect(ctx, rail.x - rail.width / 2, rail.y - rail.height / 2, rail.width, rail.height, 4)
    ctx.fill()
  }
}

function drawPockets(ctx: CanvasRenderingContext2D, layout: TableLayout): void {
  for (const pocket of layout.pockets) {
    ctx.beginPath()
    ctx.arc(pocket.x, pocket.y, pocket.r * 1.08, 0, Math.PI * 2)
    ctx.fillStyle = '#2a1a0c'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(pocket.x, pocket.y, pocket.r, 0, Math.PI * 2)
    ctx.fillStyle = '#050505'
    ctx.fill()
  }
}

function drawBall(ctx: CanvasRenderingContext2D, ball: BallEntity): void {
  const { x, y } = ball.body.position
  const r = ball.body.circleRadius ?? 12

  // Shadow
  ctx.beginPath()
  ctx.ellipse(x + r * 0.12, y + r * 0.16, r * 0.95, r * 0.9, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(0,0,0,0.35)'
  ctx.fill()

  ctx.save()
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.clip()

  if (ball.texture) {
    const img = ball.texture
    const scale = Math.max((r * 2) / img.width, (r * 2) / img.height)
    const drawWidth = img.width * scale
    const drawHeight = img.height * scale
    ctx.drawImage(img, x - drawWidth / 2, y - drawHeight / 2, drawWidth, drawHeight)
  } else {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fillStyle = ball.isCue ? '#f8f8f2' : ball.fallbackColor
    ctx.fill()

    if (ball.isCue) {
      ctx.beginPath()
      ctx.arc(x + r * 0.25, y - r * 0.2, r * 0.16, 0, Math.PI * 2)
      ctx.fillStyle = '#c0392b'
      ctx.fill()
    } else if (ball.item) {
      ctx.fillStyle = 'rgba(255,255,255,0.92)'
      ctx.font = `bold ${r}px sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(ball.item.name.charAt(0).toUpperCase(), x, y + 1)
    }
  }

  // Glossy highlight
  const gloss = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r)
  gloss.addColorStop(0, 'rgba(255,255,255,0.55)')
  gloss.addColorStop(0.45, 'rgba(255,255,255,0.08)')
  gloss.addColorStop(1, 'rgba(0,0,0,0.25)')
  ctx.fillStyle = gloss
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
  ctx.restore()

  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.lineWidth = 1.5
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'
  ctx.stroke()
}

function drawAim(ctx: CanvasRenderingContext2D, layout: TableLayout, balls: BallEntity[], aim: AimView): void {
  const cue = balls.find((ball) => ball.isCue && !ball.pocketed)
  if (!cue) return
  const r = cue.body.circleRadius ?? layout.ballRadius
  const { x, y } = cue.body.position

  if (aim.phase === 'ball-in-hand') {
    ctx.beginPath()
    ctx.arc(aim.mouse.x, aim.mouse.y, r, 0, Math.PI * 2)
    ctx.fillStyle = aim.placementValid ? 'rgba(46,204,113,0.45)' : 'rgba(231,76,60,0.45)'
    ctx.fill()
    return
  }

  if (aim.phase !== 'ready') return

  const dir = aim.direction
  const lineLength = layout.play.width * 0.55
  ctx.save()
  ctx.setLineDash([10, 8])
  ctx.lineWidth = 2
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'
  ctx.beginPath()
  ctx.moveTo(x + dir.x * r, y + dir.y * r)
  ctx.lineTo(x + dir.x * lineLength, y + dir.y * lineLength)
  ctx.stroke()
  ctx.restore()

  // Cue stick, pulled back further as power grows.
  const pullback = r * (1.2 + aim.power * 2.4)
  const stickLength = r * 9
  const startX = x - dir.x * (r + pullback)
  const startY = y - dir.y * (r + pullback)
  const endX = startX - dir.x * stickLength
  const endY = startY - dir.y * stickLength
  ctx.beginPath()
  ctx.moveTo(startX, startY)
  ctx.lineTo(endX, endY)
  ctx.lineWidth = Math.max(4, r * 0.28)
  ctx.lineCap = 'round'
  const stick = ctx.createLinearGradient(startX, startY, endX, endY)
  stick.addColorStop(0, '#d9b382')
  stick.addColorStop(1, '#5b3a1e')
  ctx.strokeStyle = stick
  ctx.stroke()
}

function drawHoverLabel(
  ctx: CanvasRenderingContext2D,
  ball: BallEntity | null,
  mouse: Vec2
): void {
  if (!ball || !ball.item) return
  const label = ball.item.name
  ctx.font = '13px -apple-system, "Segoe UI", sans-serif'
  const width = ctx.measureText(label).width + 16
  const x = Math.min(mouse.x + 14, ctx.canvas.width / window.devicePixelRatio - width - 8)
  const y = mouse.y - 34
  roundedRect(ctx, x, y, width, 24, 6)
  ctx.fillStyle = 'rgba(15,15,15,0.85)'
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  ctx.fillText(label, x + 8, y + 12)
}

export function drawScene(
  ctx: CanvasRenderingContext2D,
  layout: TableLayout,
  balls: BallEntity[],
  aim: AimView,
  hoveredBall: BallEntity | null
): void {
  const dpr = window.devicePixelRatio || 1
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)

  drawFrameAndFelt(ctx, layout)
  drawRails(ctx, layout)
  drawPockets(ctx, layout)

  for (const ball of balls) {
    if (!ball.pocketed) drawBall(ctx, ball)
  }

  drawAim(ctx, layout, balls, aim)
  drawHoverLabel(ctx, hoveredBall, aim.mouse)
}
