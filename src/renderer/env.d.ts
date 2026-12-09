import type { DesktopPoolApi } from '../preload/index'

declare global {
  interface Window {
    desktopPool: DesktopPoolApi
  }
}

export {}
