import { app, ipcMain, shell } from 'electron'
import { scanDesktop } from './desktop-scan'
import type { DesktopScanResult } from '../shared/types'

/**
 * Whitelist of paths that came from the desktop scan. openPath only ever
 * opens paths inside this set, so a compromised renderer cannot ask the
 * main process to open arbitrary files.
 */
const allowedPaths = new Set<string>()

export function registerIpcHandlers(): void {
  ipcMain.handle('desktop:get', async (): Promise<DesktopScanResult> => {
    const result = await scanDesktop()
    allowedPaths.clear()
    for (const ball of result.balls) allowedPaths.add(ball.path)
    for (const item of result.omitted) allowedPaths.add(item.path)
    return result
  })

  ipcMain.handle('desktop:open', async (_event, targetPath: unknown): Promise<string> => {
    if (typeof targetPath !== 'string' || !allowedPaths.has(targetPath)) {
      return 'Refused: path is not part of the current desktop scan.'
    }
    return shell.openPath(targetPath)
  })

  ipcMain.handle('app:quit', (): void => {
    // Defer one tick so the IPC response is delivered before the window closes.
    // The before-quit hook runs the desktop icon restore.
    setImmediate(() => app.quit())
  })
}
