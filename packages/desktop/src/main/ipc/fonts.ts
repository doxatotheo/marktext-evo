import { ipcMain } from 'electron'
import log from 'electron-log'

interface FontListShape {
  getFonts?: () => Promise<string[]>
  default?: { getFonts?: () => Promise<string[]> }
}

/** Installed font families; some platforms report names wrapped in quotes. */
export const listSystemFonts = async(): Promise<string[]> => {
  try {
    const fontList = (await import('font-list')) as FontListShape
    const getFonts = fontList.getFonts || fontList.default?.getFonts
    if (typeof getFonts !== 'function') return []
    return await getFonts()
  } catch (err) {
    log.error('font-list failed:', err)
    return []
  }
}

export const registerFontsHandlers = (): void => {
  ipcMain.handle('mt::fonts::list', listSystemFonts)
}
