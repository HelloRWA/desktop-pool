import { contextBridge, ipcRenderer } from 'electron'
import type { DesktopScanResult } from '../shared/types'

/**
 * The only surface the renderer is allowed to touch. No generic
 * ipcRenderer.send/on exposure, no Node primitives.
 */
const api = {
  platform: process.platform,
  getDesktopItems: (): Promise<DesktopScanResult> => ipcRenderer.invoke('desktop:get'),
  openPath: (targetPath: string): Promise<string> =>
    ipcRenderer.invoke('desktop:open', targetPath),
  quit: (): Promise<void> => ipcRenderer.invoke('app:quit')
}

export type DesktopPoolApi = typeof api

contextBridge.exposeInMainWorld('desktopPool', api)
