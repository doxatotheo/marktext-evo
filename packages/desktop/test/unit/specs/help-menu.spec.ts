import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MenuItemConstructorOptions } from 'electron'

const state = vi.hoisted(() => ({
  userData: '',
  language: 'en',
  emit: vi.fn(),
  openExternal: vi.fn()
}))

const DESKTOP_DIR = resolve(__dirname, '../../..')

// Electron sets this in a packaged app; the update check looks for its feed there.
Object.defineProperty(process, 'resourcesPath', {
  value: join(DESKTOP_DIR, 'no-resources'),
  configurable: true
})

vi.mock('electron', () => ({
  app: {
    isPackaged: false,
    getAppPath: () => DESKTOP_DIR,
    getPath: () => state.userData
  },
  ipcMain: { on: () => {}, emit: state.emit },
  shell: { openExternal: state.openExternal },
  BrowserWindow: { fromWebContents: () => null }
}))
vi.mock('electron-log', () => ({ default: { error: vi.fn() } }))
vi.mock('../../../src/main/i18n', () => ({
  t: (key: string) => key,
  getCurrentLanguage: () => state.language
}))
vi.mock('../../../src/main/menu/actions/marktext', () => ({ checkUpdates: vi.fn() }))
vi.mock('common/filesystem', () => ({ isFile: () => false }))

const { markdownReferenceName, openMarkdownReference } = await import(
  '../../../src/main/menu/actions/help'
)
const { default: helpMenu } = await import('../../../src/main/menu/templates/help')

const HELP_DIR = join(DESKTOP_DIR, 'static/help')

const entries = (): MenuItemConstructorOptions[] =>
  // About lives in the application menu on macOS, so it is left out here.
  (helpMenu().submenu as MenuItemConstructorOptions[]).filter(
    (item) => item.type !== 'separator' && item.label !== 'menu.help.about'
  )

const click = (label: string): void => {
  const item = entries().find((entry) => entry.label === label)
  ;(item?.click as (...args: unknown[]) => void)(undefined, undefined)
}

describe('Help menu of the Marktext_Evo fork', () => {
  beforeEach(() => {
    state.openExternal.mockClear()
  })

  it('keeps only the entries that still make sense for the fork', () => {
    expect(entries().map((item) => item.label)).toEqual([
      'menu.help.markdownReference',
      'menu.help.reportBug',
      'menu.help.viewSource',
      'menu.help.license',
      'menu.help.honorOriginal'
    ])
  })

  it('sends bug reports, sources and license to the fork repository', () => {
    click('menu.help.reportBug')
    click('menu.help.viewSource')
    click('menu.help.license')
    expect(state.openExternal.mock.calls.map(([url]) => url)).toEqual([
      'https://github.com/doxatotheo/marktext-evo/issues',
      'https://github.com/doxatotheo/marktext-evo',
      'https://github.com/doxatotheo/marktext-evo/blob/main/LICENSE'
    ])
  })

  it('credits the original MarkText project', () => {
    click('menu.help.honorOriginal')
    expect(state.openExternal).toHaveBeenCalledWith('https://github.com/marktext/marktext')
  })

  it('hides the update check while no update feed is packaged', () => {
    expect(entries().some((item) => item.label === 'menu.help.checkUpdates')).toBe(false)
  })
})

describe('local Markdown reference', () => {
  beforeEach(() => {
    state.userData = mkdtempSync(join(tmpdir(), 'mt-help-'))
    state.emit.mockClear()
  })

  afterEach(() => {
    rmSync(state.userData, { recursive: true, force: true })
  })

  it.each([
    ['fr', 'markdown-syntax.fr.md'],
    ['fr-FR', 'markdown-syntax.fr.md'],
    ['en', 'markdown-syntax.en.md'],
    ['zh-CN', 'markdown-syntax.en.md'],
    ['de', 'markdown-syntax.en.md']
  ])('picks the %s reference file %s', (language, name) => {
    expect(markdownReferenceName(language)).toBe(name)
  })

  it('ships both translations with the same structure and no remote image', () => {
    const outline = (name: string) => {
      const text = readFileSync(join(HELP_DIR, name), 'utf8')
      return {
        headings: text.match(/^#{1,6} /gm)?.length,
        fences: text.match(/^```/gm)?.length,
        remote: /raw\.githubusercontent|marktext\.me/.test(text)
      }
    }
    expect(outline('markdown-syntax.fr.md')).toEqual(outline('markdown-syntax.en.md'))
    expect(outline('markdown-syntax.en.md').remote).toBe(false)
  })

  it('opens a fresh writable copy of the reference with its image', async() => {
    state.language = 'fr'
    const win = { id: 7, isDestroyed: () => false }
    await openMarkdownReference(win as never)

    const target = join(state.userData, 'help', 'markdown-syntax.fr.md')
    expect(readFileSync(target, 'utf8')).toBe(
      readFileSync(join(HELP_DIR, 'markdown-syntax.fr.md'), 'utf8')
    )
    expect(existsSync(join(state.userData, 'help', 'logo.png'))).toBe(true)
    expect(state.emit).toHaveBeenCalledWith('app-open-file-by-id', 7, target, {})
  })
})
