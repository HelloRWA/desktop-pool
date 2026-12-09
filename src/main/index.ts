import { app, BrowserWindow, Menu, screen } from 'electron'
import { join } from 'node:path'
import { hideDesktopIcons, restoreDesktopIcons } from './hide-icons'
import { registerIpcHandlers } from './ipc'

const isDev = !app.isPackaged

let mainWindow: BrowserWindow | null = null
let isQuitting = false

async function createWindow(): Promise<void> {
  const primary = screen.getPrimaryDisplay()
  const { width, height } = primary.size

  mainWindow = new BrowserWindow({
    width,
    height,
    x: primary.bounds.x,
    y: primary.bounds.y,
    show: false,
    frame: false,
    title: 'Desktop Pool',
    backgroundColor: '#0b3d2e',
    roundedCorners: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  mainWindow.setMenuBarVisibility(false)

  mainWindow.once('ready-to-show', () => {
    if (!mainWindow) return
    // Kiosk-style game: keep the table above every other app window while
    // the session runs. The flag dies with the window on exit.
    mainWindow.setAlwaysOnTop(true, 'screen-saver')
    mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
    app.focus({ steal: true })
    mainWindow.show()
    // Toggling after show is required: combining fullscreen flags in the
    // constructor leaves a normal-sized window on macOS.
    if (process.platform === 'darwin') {
      // Stays in the current Space and does not swallow the Escape key.
      mainWindow.setSimpleFullScreen(true)
    } else {
      mainWindow.setFullScreen(true)
    }
    mainWindow.focus()
    mainWindow.moveTop()
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  // Renderer crash: make sure the desktop is restored before we die.
  mainWindow.webContents.on('render-process-gone', () => {
    console.error('[main] renderer process gone, restoring desktop and exiting')
    void restoreDesktopIcons().finally(() => app.exit(1))
  })

  if (isDev && process.env['ELECTRON_RENDERER_URL']) {
    await mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    await mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

function registerExitHooks(): void {
  app.on('before-quit', (event) => {
    if (isQuitting) return
    event.preventDefault()
    isQuitting = true
    void restoreDesktopIcons().finally(() => app.exit(0))
  })

  app.on('window-all-closed', () => {
    app.quit()
  })

  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.on(signal, () => app.quit())
  }
}

const singleInstance = app.requestSingleInstanceLock()
if (!singleInstance) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })

  Menu.setApplicationMenu(null)
  registerIpcHandlers()
  registerExitHooks()

  app
    .whenReady()
    .then(async () => {
      const hideResult = await hideDesktopIcons()
      console.log(`[main] hide desktop icons: ${JSON.stringify(hideResult)}`)
      await createWindow()
    })
    .catch((error) => {
      console.error('[main] startup failed:', error)
      void restoreDesktopIcons().finally(() => app.exit(1))
    })
}
