import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const exec = promisify(execFile)

const FINDER_DOMAIN = 'com.apple.finder'
const CREATE_DESKTOP_KEY = 'CreateDesktop'

export interface MacSnapshot {
  kind: 'mac'
  /** Whether the CreateDesktop key existed before we touched it */
  existed: boolean
  /** Original boolean value (defaults to true when the key is absent) */
  value: boolean
}

/** Pure command builders — exported for unit tests. */
export const macCommands = {
  read(): { file: string; args: string[] } {
    return { file: 'defaults', args: ['read', FINDER_DOMAIN, CREATE_DESKTOP_KEY] }
  },
  write(value: boolean): { file: string; args: string[] } {
    return {
      file: 'defaults',
      args: ['write', FINDER_DOMAIN, CREATE_DESKTOP_KEY, '-bool', String(value)]
    }
  },
  deleteKey(): { file: string; args: string[] } {
    return { file: 'defaults', args: ['delete', FINDER_DOMAIN, CREATE_DESKTOP_KEY] }
  },
  restartFinder(): { file: string; args: string[] } {
    return { file: 'killall', args: ['Finder'] }
  }
}

async function run({ file, args }: { file: string; args: string[] }): Promise<string> {
  const { stdout } = await exec(file, args)
  return stdout.trim()
}

export async function readSnapshot(): Promise<MacSnapshot> {
  try {
    const output = await run(macCommands.read())
    return { kind: 'mac', existed: true, value: output === '1' || output === 'true' }
  } catch {
    // `defaults read` exits non-zero when the key does not exist.
    return { kind: 'mac', existed: false, value: true }
  }
}

export async function apply(snapshot: MacSnapshot): Promise<void> {
  await run(macCommands.write(false))
  try {
    await run(macCommands.restartFinder())
  } catch (error) {
    // Finder should always be running; do not fail the hide if killall errors.
    console.warn('[hide-icons:mac] Finder restart failed:', error)
  }
  void snapshot
}

export async function restore(snapshot: MacSnapshot): Promise<void> {
  if (snapshot.existed) {
    await run(macCommands.write(snapshot.value))
  } else {
    try {
      await run(macCommands.deleteKey())
    } catch {
      // Key already absent — nothing to restore.
    }
  }
  try {
    await run(macCommands.restartFinder())
  } catch (error) {
    console.warn('[hide-icons:mac] Finder restart failed:', error)
  }
}
