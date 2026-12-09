import { app } from 'electron'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import type { HideResult } from '../../shared/types'
import * as mac from './mac'
import * as windows from './windows'
import * as linux from './linux'

type PlatformSnapshot = mac.MacSnapshot | windows.WindowsSnapshot | linux.LinuxSnapshot

interface MarkerFile {
  platform: NodeJS.Platform
  snapshot: PlatformSnapshot
}

let activeSnapshot: PlatformSnapshot | null = null
let restoreInFlight = false

function markerPath(): string {
  return path.join(app.getPath('userData'), 'desktop-icons-hidden.json')
}

function writeMarker(snapshot: PlatformSnapshot): void {
  const marker: MarkerFile = { platform: process.platform, snapshot }
  writeFileSync(markerPath(), JSON.stringify(marker, null, 2), 'utf-8')
}

function clearMarker(): void {
  try {
    rmSync(markerPath(), { force: true })
  } catch (error) {
    console.warn('[hide-icons] failed to clear marker:', error)
  }
}

/**
 * Crash recovery: if a previous run hid the icons and died before restoring
 * (power loss, killed process), its marker file is still on disk. Restore
 * that snapshot before doing anything else.
 */
async function recoverFromCrash(): Promise<void> {
  const file = markerPath()
  if (!existsSync(file)) return
  console.warn('[hide-icons] found stale marker from a previous run, restoring desktop icons')
  try {
    const marker = JSON.parse(readFileSync(file, 'utf-8')) as MarkerFile
    await restoreSnapshot(marker.snapshot)
  } catch (error) {
    console.error('[hide-icons] crash recovery failed:', error)
  } finally {
    clearMarker()
  }
}

async function restoreSnapshot(snapshot: PlatformSnapshot): Promise<void> {
  switch (snapshot.kind) {
    case 'mac':
      await mac.restore(snapshot)
      break
    case 'windows':
      await windows.restore(snapshot)
      break
    case 'linux':
      await linux.restore(snapshot)
      break
  }
}

async function captureSnapshot(): Promise<PlatformSnapshot | null> {
  if (process.platform === 'darwin') return mac.readSnapshot()
  if (process.platform === 'win32') return windows.readSnapshot()
  if (process.platform === 'linux') return linux.readSnapshot()
  return null
}

async function applySnapshot(snapshot: PlatformSnapshot): Promise<void> {
  switch (snapshot.kind) {
    case 'mac':
      await mac.apply(snapshot)
      break
    case 'windows':
      await windows.apply()
      break
    case 'linux':
      await linux.apply(snapshot)
      break
  }
}

/**
 * Hide desktop icons using the platform mechanism. Never throws: an
 * unsupported platform returns supported=false and the app keeps running
 * because its fullscreen opaque window covers the desktop anyway.
 */
export async function hideDesktopIcons(): Promise<HideResult> {
  await recoverFromCrash()

  try {
    const snapshot = await captureSnapshot()
    if (!snapshot) {
      return {
        supported: false,
        platform: process.platform,
        detail: 'No supported desktop-icon mechanism on this desktop environment.'
      }
    }

    await applySnapshot(snapshot)
    activeSnapshot = snapshot
    writeMarker(snapshot)

    return {
      supported: true,
      platform: process.platform,
      detail: 'Desktop icons hidden. They are restored automatically on exit.'
    }
  } catch (error) {
    console.error('[hide-icons] hiding desktop icons failed:', error)
    return {
      supported: false,
      platform: process.platform,
      detail: error instanceof Error ? error.message : String(error)
    }
  }
}

/**
 * Restore desktop icons. Idempotent and swallow-all: every app exit path
 * calls this, and a failed restore must never block shutdown.
 */
export async function restoreDesktopIcons(): Promise<void> {
  if (restoreInFlight) return
  restoreInFlight = true
  try {
    if (activeSnapshot) {
      await restoreSnapshot(activeSnapshot)
      activeSnapshot = null
    }
  } catch (error) {
    console.error('[hide-icons] restore failed:', error)
  } finally {
    clearMarker()
    restoreInFlight = false
  }
}
