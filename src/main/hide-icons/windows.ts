import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const exec = promisify(execFile)

const REG_PATH = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced'
const HIDE_ICONS_VALUE = 'HideIcons'

/**
 * Broadcast SHCNE_ALLEVENTS (0x8000000) with SHCNF_IDLIST (0x00) so Explorer
 * re-reads the HideIcons policy without restarting the whole shell.
 */
export const REFRESH_POWERSHELL = [
  'Add-Type -Namespace Win32 -Name ShNotify -MemberDefinition',
  "'[DllImport(\"shell32.dll\")] public static extern void SHChangeNotify(int e, int f, IntPtr a, IntPtr b);';",
  '[Win32.ShNotify]::SHChangeNotify(0x8000000, 0, [IntPtr]::Zero, [IntPtr]::Zero)'
].join(' ')

export interface WindowsSnapshot {
  kind: 'windows'
  /** Whether the HideIcons registry value existed before we touched it */
  existed: boolean
  /** Original REG_DWORD value */
  value: number
}

/** Pure command builders — exported for unit tests. */
export const windowsCommands = {
  query(): { file: string; args: string[] } {
    return { file: 'reg', args: ['query', REG_PATH, '/v', HIDE_ICONS_VALUE] }
  },
  set(value: number): { file: string; args: string[] } {
    return {
      file: 'reg',
      args: ['add', REG_PATH, '/v', HIDE_ICONS_VALUE, '/t', 'REG_DWORD', '/d', String(value), '/f']
    }
  },
  deleteValue(): { file: string; args: string[] } {
    return { file: 'reg', args: ['delete', REG_PATH, '/v', HIDE_ICONS_VALUE, '/f'] }
  },
  refresh(): { file: string; args: string[] } {
    return {
      file: 'powershell.exe',
      args: ['-NoProfile', '-NonInteractive', '-Command', REFRESH_POWERSHELL]
    }
  }
}

export function parseHideIconsOutput(output: string): { existed: boolean; value: number } {
  const match = output.match(new RegExp(`${HIDE_ICONS_VALUE}\\s+REG_DWORD\\s+0x([0-9a-fA-F]+)`))
  if (!match) return { existed: false, value: 0 }
  return { existed: true, value: parseInt(match[1], 16) }
}

async function run({ file, args }: { file: string; args: string[] }): Promise<string> {
  const { stdout } = await exec(file, args)
  return stdout
}

export async function readSnapshot(): Promise<WindowsSnapshot> {
  try {
    const output = await run(windowsCommands.query())
    const parsed = parseHideIconsOutput(output)
    return { kind: 'windows', ...parsed }
  } catch {
    return { kind: 'windows', existed: false, value: 0 }
  }
}

export async function apply(): Promise<void> {
  await run(windowsCommands.set(1))
  try {
    await run(windowsCommands.refresh())
  } catch (error) {
    console.warn('[hide-icons:windows] shell refresh failed:', error)
  }
}

export async function restore(snapshot: WindowsSnapshot): Promise<void> {
  if (snapshot.existed) {
    await run(windowsCommands.set(snapshot.value))
  } else {
    try {
      await run(windowsCommands.deleteValue())
    } catch {
      // Value already absent — nothing to restore.
    }
  }
  try {
    await run(windowsCommands.refresh())
  } catch (error) {
    console.warn('[hide-icons:windows] shell refresh failed:', error)
  }
}
