import Matter from 'matter-js'
import { PoolEngine } from './game/engine'
import { createCueBall, loadTexture, rackObjectBalls, type BallEntity } from './game/balls'
import { CueController } from './game/cue'
import { drawScene } from './game/render'
import { computeTableLayout, type TableLayout, type Vec2 } from './game/table'
import { isClearTable } from './game/rules'
import type { DesktopItem, DesktopScanResult } from '../shared/types'

const canvas = document.getElementById('table') as HTMLCanvasElement
const ctx = canvas.getContext('2d') as CanvasRenderingContext2D

const shotsEl = document.getElementById('stat-shots') as HTMLElement
const timeEl = document.getElementById('stat-time') as HTMLElement
const remainingEl = document.getElementById('stat-remaining') as HTMLElement
const pocketedListEl = document.getElementById('pocketed-list') as HTMLElement
const omittedNoteEl = document.getElementById('omitted-note') as HTMLElement
const powerWrapEl = document.getElementById('power-wrap') as HTMLElement
const powerFillEl = document.getElementById('power-fill') as HTMLElement
const toastEl = document.getElementById('toast') as HTMLElement
const loadingEl = document.getElementById('loading') as HTMLElement

let layout: TableLayout
let engine: PoolEngine
let balls: BallEntity[] = []
let items: DesktopItem[] = []
let controller: CueController

let shots = 0
let remaining = 0
let startTime: number | null = null
let elapsedBeforeStop = 0
let finished = false
let pendingBallInHand = false
let toastTimer: number | undefined
let hoveredBall: BallEntity | null = null

function resizeCanvas(): void {
  const dpr = window.devicePixelRatio || 1
  canvas.width = Math.floor(window.innerWidth * dpr)
  canvas.height = Math.floor(window.innerHeight * dpr)
  canvas.style.width = `${window.innerWidth}px`
  canvas.style.height = `${window.innerHeight}px`
  layout = computeTableLayout(window.innerWidth, window.innerHeight)
}

function showToast(message: string, durationMs = 2600): void {
  toastEl.textContent = message
  toastEl.classList.add('visible')
  window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => toastEl.classList.remove('visible'), durationMs)
}

function formatTime(milliseconds: number): string {
  const total = Math.floor(milliseconds / 1000)
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${minutes}:${seconds.toString().padStart(2, '0')}`
}

function updateStats(): void {
  shotsEl.textContent = String(shots)
  const elapsed =
    startTime === null ? elapsedBeforeStop : elapsedBeforeStop + (performance.now() - startTime)
  timeEl.textContent = formatTime(elapsed)
  remainingEl.textContent = String(remaining)
}

function renderPocketedList(): void {
  pocketedListEl.innerHTML = ''
  for (const ball of balls.filter((b) => b.pocketed && b.item)) {
    const li = document.createElement('button')
    li.className = 'pocketed-item'
    li.textContent = ball.item!.name
    li.title = 'Open this file'
    li.addEventListener('click', () => {
      if (ball.item) void window.desktopPool.openPath(ball.item.path)
    })
    pocketedListEl.appendChild(li)
  }
}

function buildBalls(scanItems: DesktopItem[]): BallEntity[] {
  const created: BallEntity[] = [createCueBall(layout), ...rackObjectBalls(scanItems, layout)]
  for (const ball of created) {
    engine.addBall(ball)
    if (ball.item?.iconDataUrl) {
      void loadTexture(ball.item.iconDataUrl).then((image) => {
        ball.texture = image
      })
    }
  }
  return created
}

function teardownBalls(): void {
  for (const ball of balls) {
    if (!ball.pocketed) engine.removeBall(ball)
  }
  balls = []
}

function rerack(): void {
  teardownBalls()
  balls = buildBalls(items)
  shots = 0
  remaining = items.length
  startTime = null
  elapsedBeforeStop = 0
  finished = false
  pendingBallInHand = false
  renderPocketedList()
  updateStats()
  controller.setPhase('ready')
  showToast('重新摆球！')
}

function victory(): void {
  finished = true
  elapsedBeforeStop += startTime === null ? 0 : performance.now() - startTime
  startTime = null
  showToast(`清台成功！🏆 共 ${shots} 杆，用时 ${formatTime(elapsedBeforeStop)}`, 6000)
}

function setup(scan: DesktopScanResult): void {
  items = scan.balls
  resizeCanvas()
  engine = new PoolEngine(layout)
  balls = buildBalls(items)
  remaining = items.length

  omittedNoteEl.textContent =
    scan.omitted.length > 0
      ? `${scan.omitted.length} 个桌面项目超出 15 球上限，未上桌`
      : ''

  controller = new CueController(canvas, {
    getBalls: () => balls,
    getLayout: () => layout,
    onShoot: (force: Vec2) => {
      const cue = balls.find((b) => b.isCue && !b.pocketed)
      if (!cue) return
      Matter.Body.applyForce(cue.body, cue.body.position, force)
      shots += 1
      if (startTime === null) startTime = performance.now()
    },
    onPlace: (point: Vec2) => {
      const cue = createCueBall(layout)
      Matter.Body.setPosition(cue.body, point)
      Matter.Body.setVelocity(cue.body, { x: 0, y: 0 })
      engine.addBall(cue)
      const index = balls.findIndex((b) => b.isCue)
      if (index >= 0) balls[index] = cue
      else balls.unshift(cue)
      showToast('母球已放置，继续击球')
    },
    onOpen: (ball: BallEntity) => {
      if (!ball.item) return
      void window.desktopPool.openPath(ball.item.path).then((error) => {
        if (error) showToast(`打开失败：${error}`)
      })
    }
  })
  controller.attach()

  engine.onPocketed((ball) => {
    ball.pocketed = true
    engine.removeBall(ball)
    if (ball.isCue) {
      pendingBallInHand = true
      showToast('母球落袋！点击台面空白处重新放置')
    } else {
      remaining = Math.max(0, remaining - 1)
      renderPocketedList()
      if (isClearTable(balls)) victory()
    }
  })

  document.getElementById('btn-rerack')?.addEventListener('click', rerack)
  document.getElementById('btn-exit')?.addEventListener('click', () => {
    void window.desktopPool.quit()
  })

  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') void window.desktopPool.quit()
    if (event.key.toLowerCase() === 'r') rerack()
  })

  window.addEventListener('resize', () => {
    resizeCanvas()
  })

  loadingEl.classList.add('hidden')
  if (items.length === 0) {
    showToast('桌面上没有文件或文件夹，只有母球可练习。按 R 重新摆球，Esc 退出。', 6000)
  } else {
    showToast('拖拽瞄准、松手击球；双击球打开对应文件；Esc 退出并恢复桌面', 5000)
  }

  let lastTime = performance.now()
  let accumulator = 0
  const fixedStep = 1000 / 60

  function frame(now: number): void {
    const delta = Math.min(now - lastTime, 100)
    lastTime = now
    accumulator += delta
    while (accumulator >= fixedStep) {
      engine.step(fixedStep)
      accumulator -= fixedStep
    }

    if (controller.phase === 'moving' && engine.allStopped(balls)) {
      if (pendingBallInHand) {
        pendingBallInHand = false
        controller.setPhase('ball-in-hand')
      } else {
        if (startTime !== null && !finished) {
          elapsedBeforeStop += performance.now() - startTime
          startTime = null
        }
        controller.setPhase('ready')
      }
    }

    if (controller.phase === 'ready' && controller.power === 0) {
      hoveredBall =
        balls.find(
          (ball) =>
            !ball.pocketed &&
            !ball.isCue &&
            Math.hypot(
              ball.body.position.x - controller.mouse.x,
              ball.body.position.y - controller.mouse.y
            ) <= (ball.body.circleRadius ?? 12)
        ) ?? null
      canvas.style.cursor = hoveredBall ? 'pointer' : 'default'
    } else {
      hoveredBall = null
      canvas.style.cursor = controller.phase === 'ball-in-hand' ? 'crosshair' : 'default'
    }

    powerWrapEl.classList.toggle('active', controller.phase === 'ready')
    powerFillEl.style.width = `${Math.round(controller.power * 100)}%`

    updateStats()
    drawScene(ctx, layout, balls, controller.getAimView(), hoveredBall)
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}

/**
 * The main process toggles fullscreen after the window is shown, which can
 * happen after this script starts. Wait until the viewport actually fills
 * the screen so the table geometry is computed at the final size.
 */
async function waitForStableViewport(): Promise<void> {
  const targetWidth = window.screen.availWidth
  for (let i = 0; i < 100 && window.innerWidth < targetWidth * 0.95; i++) {
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
}

window.desktopPool
  .getDesktopItems()
  .then(async (scan) => {
    await waitForStableViewport()
    setup(scan)
  })
  .catch((error) => {
    console.error('Failed to scan desktop:', error)
    loadingEl.textContent = '扫描桌面失败，请重启应用。'
  })
