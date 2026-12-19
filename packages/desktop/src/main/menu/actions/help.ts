import fs from 'fs/promises'
import path from 'path'
import { app, BrowserWindow, ipcMain } from 'electron'
import log from 'electron-log'
import { getCurrentLanguage } from '../../i18n'

const HELP_LANGUAGES = new Set(['en', 'fr'])
const HELP_IMAGE = 'logo.png'

export const showAboutDialog = (win: BrowserWindow | null | undefined): void => {
  if (win && win.webContents) {
    win.webContents.send('mt::about-dialog')
  }
}

// Interface languages without a translated reference fall back to English.
export const markdownReferenceName = (language: string): string => {
  const base = language.toLowerCase().split(/[-_]/)[0]
  return `markdown-syntax.${HELP_LANGUAGES.has(base) ? base : 'en'}.md`
}

// The reference opens as a copy in the user data folder: the installed copy is
// read-only, and edits made while trying the syntax must not survive the next
// opening.
export const openMarkdownReference = async(win: BrowserWindow | null | undefined): Promise<void> => {
  if (!win || win.isDestroyed()) {
    return
  }
  const sourceDir = path.join(app.isPackaged ? process.resourcesPath : app.getAppPath(), 'static', 'help')
  const targetDir = path.join(app.getPath('userData'), 'help')
  const name = markdownReferenceName(getCurrentLanguage())
  const target = path.join(targetDir, name)
  try {
    await fs.mkdir(targetDir, { recursive: true })
    await fs.copyFile(path.join(sourceDir, name), target)
    await fs.copyFile(path.join(sourceDir, HELP_IMAGE), path.join(targetDir, HELP_IMAGE))
  } catch (error) {
    log.error('Unable to prepare the Markdown reference:', error)
    return
  }
  ipcMain.emit('app-open-file-by-id', win.id, target, {})
}

ipcMain.on('mt::open-markdown-reference', (e) => {
  openMarkdownReference(BrowserWindow.fromWebContents(e.sender))
})
