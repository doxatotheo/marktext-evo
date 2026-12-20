// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const { electronApp, appData } = vi.hoisted(() => ({
  appData: { path: '' },
  electronApp: { getPath: vi.fn(), setPath: vi.fn() }
}))
vi.mock('electron', () => ({ app: electronApp }))

import AppPaths from '../../../src/main/app/paths'
import {
  importLegacyUserData,
  LEGACY_USER_DATA_DIR_NAME,
  recordImportAnswer,
  USER_DATA_DIR_NAME
} from '../../../src/main/app/userDataDir'
import pkg from '../../../package.json'

describe('user data folder', () => {
  beforeEach(() => {
    appData.path = mkdtempSync(join(tmpdir(), 'mt-user-data-'))
    electronApp.getPath.mockImplementation((name: string) => {
      if (name === 'appData') return appData.path
      // Electron's own default, named after package.json: MarkText's folder.
      if (name === 'userData') return join(appData.path, pkg.name)
      throw new Error(`unexpected getPath(${name})`)
    })
    electronApp.setPath.mockClear()
  })

  afterEach(() => {
    rmSync(appData.path, { recursive: true, force: true })
  })

  it('is Marktext_Evo, not the folder of MarkText', () => {
    expect(USER_DATA_DIR_NAME).toBe('Marktext_Evo')
    expect(USER_DATA_DIR_NAME).not.toBe(pkg.name)
    expect(LEGACY_USER_DATA_DIR_NAME).toBe(pkg.name)
  })

  it('is set as Electron userData by default', () => {
    const paths = new AppPaths()
    const expected = join(appData.path, 'Marktext_Evo')
    expect(paths.userDataPath).toBe(expected)
    expect(electronApp.setPath).toHaveBeenCalledWith('userData', expected)
  })

  it('gives way to --user-data-dir', () => {
    const custom = join(appData.path, 'custom')
    const paths = new AppPaths(custom)
    expect(paths.userDataPath).toBe(custom)
    expect(paths.legacyUserDataPath).toBeNull()
    expect(electronApp.setPath).toHaveBeenCalledWith('userData', custom)
  })

  it('offers the import until it is answered, MarkText settings being around', () => {
    expect(new AppPaths().legacyUserDataPath).toBeNull()

    const legacy = join(appData.path, 'marktext')
    const target = join(appData.path, 'Marktext_Evo')
    mkdirSync(legacy)
    writeFileSync(join(legacy, 'preferences.json'), '{}')
    expect(new AppPaths().legacyUserDataPath).toBe(legacy)

    // Evo writes its folder while the question is open; killed then, it asks again.
    mkdirSync(target)
    writeFileSync(join(target, 'preferences.json'), '{}')
    expect(new AppPaths().legacyUserDataPath).toBe(legacy)

    recordImportAnswer(target, 'skipped')
    expect(new AppPaths().legacyUserDataPath).toBeNull()
    expect(JSON.parse(readFileSync(join(target, 'legacy-import.json'), 'utf8')).answer).toBe('skipped')
  })

  it('copies the settings and moves the image folders along', () => {
    const legacy = join(appData.path, 'marktext')
    const target = join(appData.path, 'Marktext_Evo')
    mkdirSync(join(legacy, 'themes', 'export'), { recursive: true })
    mkdirSync(join(legacy, 'state'))
    mkdirSync(target)
    writeFileSync(join(legacy, 'preferences.json'), '{"theme":"dark"}')
    writeFileSync(join(legacy, 'keybindings.json'), '{"file.print":"Ctrl+Alt+P"}')
    writeFileSync(join(legacy, 'themes', 'export', 'mine.css'), 'body{}')
    writeFileSync(join(legacy, 'state', 'application-state.json'), '{}')
    writeFileSync(join(legacy, 'dataCenter.json'), JSON.stringify({
      imageFolderPath: join(legacy, 'images'),
      screenshotFolderPath: '/somewhere/else',
      currentUploader: 'picgo'
    }))
    writeFileSync(join(target, 'preferences.json'), '{"theme":"light"}')

    const copied = importLegacyUserData(legacy, target)

    expect(copied.sort()).toEqual(['dataCenter.json', 'keybindings.json', 'preferences.json', 'themes'])
    expect(readFileSync(join(target, 'preferences.json'), 'utf8')).toBe('{"theme":"dark"}')
    expect(existsSync(join(target, 'themes', 'export', 'mine.css'))).toBe(true)
    expect(existsSync(join(target, 'state'))).toBe(false)
    const dataCenter = JSON.parse(readFileSync(join(target, 'dataCenter.json'), 'utf8'))
    expect(dataCenter.imageFolderPath).toBe(join(target, 'images'))
    expect(dataCenter.screenshotFolderPath).toBe('/somewhere/else')
    expect(readFileSync(join(legacy, 'preferences.json'), 'utf8')).toBe('{"theme":"dark"}')
  })
})
