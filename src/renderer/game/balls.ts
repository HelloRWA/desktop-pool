import Matter from 'matter-js'
import type { DesktopItem } from '../../shared/types'
import type { TableLayout } from './table'
import { rackPositions } from './rules'

export interface BallEntity {
  id: string
  /** Desktop item this ball represents; null for the cue ball */
  item: DesktopItem | null
  isCue: boolean
  body: Matter.Body
  /** Loaded native icon, null while loading or when extraction failed */
  texture: HTMLImageElement | null
  /** Solid color used until the icon loads or when no icon is available */
  fallbackColor: string
  pocketed: boolean
}

const FALLBACK_PALETTE = [
  '#e74c3c',
  '#f39c12',
  '#27ae60',
  '#2980b9',
  '#8e44ad',
  '#16a085',
  '#d35400',
  '#e84393',
  '#00cec9',
  '#6c5ce7',
  '#fd79a8',
  '#00b894',
  '#f1c40f',
  '#2c3e50',
  '#c0392b'
]

export function loadTexture(dataUrl: string): Promise<HTMLImageElement | null> {
  if (!dataUrl) return Promise.resolve(null)
  return new Promise((resolve) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => resolve(null)
    image.src = dataUrl
  })
}

function ballOptions(isCue: boolean): Matter.IChamferableBodyDefinition {
  return {
    label: isCue ? 'cue-ball' : 'object-ball',
    friction: 0.05,
    frictionAir: 0.012,
    frictionStatic: 0.1,
    restitution: 0.92,
    density: 0.0016,
    slop: 0.02
  }
}

function makeEntity(
  id: string,
  item: DesktopItem | null,
  x: number,
  y: number,
  radius: number,
  fallbackColor: string
): BallEntity {
  const body = Matter.Bodies.circle(x, y, radius, ballOptions(item === null))
  return {
    id,
    item,
    isCue: item === null,
    body,
    texture: null,
    fallbackColor,
    pocketed: false
  }
}

export function createCueBall(layout: TableLayout): BallEntity {
  return makeEntity(
    'cue-ball',
    null,
    layout.cueSpot.x,
    layout.cueSpot.y,
    layout.ballRadius,
    '#f8f8f2'
  )
}

export function rackObjectBalls(items: DesktopItem[], layout: TableLayout): BallEntity[] {
  const positions = rackPositions(items.length, layout.rackApex, layout.ballRadius)
  return items.map((item, index) =>
    makeEntity(
      item.id,
      item,
      positions[index].x,
      positions[index].y,
      layout.ballRadius,
      FALLBACK_PALETTE[index % FALLBACK_PALETTE.length]
    )
  )
}
