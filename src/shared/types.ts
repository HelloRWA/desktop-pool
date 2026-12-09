/**
 * Types shared between the main process, preload bridge and renderer.
 */

export interface DesktopItem {
  /** Stable id generated during the scan, e.g. ball-0 */
  id: string
  /** File or folder name including extension */
  name: string
  /** Absolute path on disk */
  path: string
  isDirectory: boolean
  /** Native file icon as a PNG data URL, empty string when extraction failed */
  iconDataUrl: string
}

export interface OmittedItem {
  name: string
  path: string
}

export interface DesktopScanResult {
  /** Items turned into billiard balls (max 15) */
  balls: DesktopItem[]
  /** Desktop items beyond the 15-ball rack capacity */
  omitted: OmittedItem[]
  platform: NodeJS.Platform
}

export interface HideResult {
  /** False when the current platform/desktop has no supported hide mechanism.
   *  The app still runs because its fullscreen opaque window covers the desktop. */
  supported: boolean
  platform: string
  detail: string
}
