import { describe, expect, it } from 'vitest'
import { macCommands } from '../src/main/hide-icons/mac'
import {
  parseHideIconsOutput,
  windowsCommands,
  REFRESH_POWERSHELL
} from '../src/main/hide-icons/windows'
import { linuxCommands } from '../src/main/hide-icons/linux'

describe('macOS hide-icon commands', () => {
  it('reads the Finder CreateDesktop key', () => {
    const cmd = macCommands.read()
    expect(cmd.file).toBe('defaults')
    expect(cmd.args).toEqual(['read', 'com.apple.finder', 'CreateDesktop'])
  })

  it('writes a boolean value and restarts Finder', () => {
    expect(macCommands.write(false).args).toContain('false')
    expect(macCommands.write(true).args).toContain('true')
    expect(macCommands.restartFinder().args).toEqual(['Finder'])
  })

  it('deletes the key when it did not originally exist', () => {
    expect(macCommands.deleteKey().args).toEqual([
      'delete',
      'com.apple.finder',
      'CreateDesktop'
    ])
  })
})

describe('Windows hide-icon commands', () => {
  it('queries and writes the HideIcons registry value', () => {
    expect(windowsCommands.query().args).toEqual([
      'query',
      'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced',
      '/v',
      'HideIcons'
    ])
    expect(windowsCommands.set(1).args).toContain('1')
    expect(windowsCommands.set(0).args).toContain('0')
  })

  it('refreshes Explorer through SHChangeNotify, not by restarting it', () => {
    const refresh = windowsCommands.refresh()
    expect(refresh.file).toBe('powershell.exe')
    expect(refresh.args.join(' ')).toContain('SHChangeNotify')
    expect(REFRESH_POWERSHELL).toContain('shell32.dll')
  })

  it('parses reg query output', () => {
    expect(
      parseHideIconsOutput('    HideIcons    REG_DWORD    0x1')
    ).toEqual({ existed: true, value: 1 })
    expect(
      parseHideIconsOutput('    HideIcons    REG_DWORD    0x0')
    ).toEqual({ existed: true, value: 0 })
    expect(parseHideIconsOutput('ERROR: system could not find the registry key')).toEqual({
      existed: false,
      value: 0
    })
  })
})

describe('Linux hide-icon commands', () => {
  it('targets gsettings with the schema and key', () => {
    const get = linuxCommands.get('org.gnome.shell.extensions.ding', 'show-home')
    expect(get.file).toBe('gsettings')
    expect(get.args).toEqual(['get', 'org.gnome.shell.extensions.ding', 'show-home'])

    const set = linuxCommands.set('org.gnome.desktop.background', 'show-desktop-icons', false)
    expect(set.args).toEqual([
      'set',
      'org.gnome.desktop.background',
      'show-desktop-icons',
      'false'
    ])
  })
})
