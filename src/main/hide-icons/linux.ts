import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const exec = promisify(execFile)

/**
 * Linux desktop icons are handled per desktop environment. We support the
 * common GNOME variants best-effort:
 *  - DING extension (default on Ubuntu 22.04+): org.gnome.shell.extensions.ding
 *  - Legacy GNOME / Nautilus: org.gnome.desktop.background show-desktop-icons
 * KDE stores its desktop layout in a plasma config file and is intentionally
 * not modified; the fullscreen window still covers the desktop.
 */
const CANDIDATES: Array<{ schema: string; key: string }> = [
  { schema: 'org.gnome.shell.extensions.ding', key: 'show-home' },
  { schema: 'org.gnome.desktop.background', key: 'show-desktop-icons' }
]

export interface LinuxSnapshot {
  kind: 'linux'
  schema: string
  key: string
  value: boolean
}

export const linuxCommands = {
  get(schema: string, key: string): { file: string; args: string[] } {
    return { file: 'gsettings', args: ['get', schema, key] }
  },
  set(schema: string, key: string, value: boolean): { file: string; args: string[] } {
    return { file: 'gsettings', args: ['set', schema, key, String(value)] }
  },
  listSchemas(): { file: string; args: string[] } {
    return { file: 'gsettings', args: ['list-schemas'] }
  }
}

async function run({ file, args }: { file: string; args: string[] }): Promise<string> {
  const { stdout } = await exec(file, args)
  return stdout.trim()
}

export async function readSnapshot(): Promise<LinuxSnapshot | null> {
  let availableSchemas = ''
  try {
    availableSchemas = await run(linuxCommands.listSchemas())
  } catch {
    return null
  }

  for (const candidate of CANDIDATES) {
    if (!availableSchemas.includes(candidate.schema)) continue
    try {
      const output = await run(linuxCommands.get(candidate.schema, candidate.key))
      return {
        kind: 'linux',
        schema: candidate.schema,
        key: candidate.key,
        value: output === 'true'
      }
    } catch {
      // Schema listed but key missing — try the next candidate.
    }
  }
  return null
}

export async function apply(snapshot: LinuxSnapshot): Promise<void> {
  await run(linuxCommands.set(snapshot.schema, snapshot.key, false))
}

export async function restore(snapshot: LinuxSnapshot): Promise<void> {
  await run(linuxCommands.set(snapshot.schema, snapshot.key, snapshot.value))
}
