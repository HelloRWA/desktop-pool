import { app } from 'electron'
import { readdir } from 'node:fs/promises'
import path from 'node:path'
import type { DesktopItem, DesktopScanResult, OmittedItem } from '../shared/types'

/** Standard pool rack: 15 object balls (+ 1 cue ball rendered separately). */
export const MAX_BALLS = 15

/**
 * Scan the current user's Desktop folder and turn the first 15 visible
 * entries into ball descriptors, complete with native icon data URLs.
 * Folders are ranked first, then files, both alphabetically sorted.
 */
export async function scanDesktop(): Promise<DesktopScanResult> {
  const desktopDir = app.getPath('desktop')
  const entries = await readdir(desktopDir, { withFileTypes: true })

  const visible = entries.filter(
    (entry) => !entry.name.startsWith('.') && (entry.isFile() || entry.isDirectory())
  )

  const sorted = visible.sort((a, b) => {
    if (a.isDirectory() !== b.isDirectory()) return a.isDirectory() ? -1 : 1
    return a.name.localeCompare(b.name)
  })

  const picked = sorted.slice(0, MAX_BALLS)
  const omitted: OmittedItem[] = sorted.slice(MAX_BALLS).map((entry) => ({
    name: entry.name,
    path: path.join(desktopDir, entry.name)
  }))

  const balls: DesktopItem[] = []
  for (const [index, entry] of picked.entries()) {
    const fullPath = path.join(desktopDir, entry.name)
    let iconDataUrl = ''
    try {
      // 'large' triggers a native SIGTRAP in Electron 45 on macOS 26, so the
      // cross-platform safe choice is 'normal' (32px); the renderer upscales
      // with canvas smoothing and falls back to colored initial balls.
      const icon = await app.getFileIcon(fullPath, { size: 'normal' })
      iconDataUrl = icon.toDataURL()
    } catch (error) {
      console.warn(`[desktop-scan] failed to read icon for ${entry.name}:`, error)
    }
    balls.push({
      id: `ball-${index}`,
      name: entry.name,
      path: fullPath,
      isDirectory: entry.isDirectory(),
      iconDataUrl
    })
  }

  return { balls, omitted, platform: process.platform }
}
