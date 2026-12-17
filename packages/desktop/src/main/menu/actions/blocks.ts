import type { BrowserWindow } from 'electron'

// Editor actions shared by several menus (Paragraph, Insert, File). Unlike
// `./edit`, this module registers no IPC handlers when imported.

type Win = BrowserWindow | null | undefined

const editorAction = (win: Win, type: string): void => {
  if (win && win.webContents) {
    win.webContents.send('mt::editor-edit-action', type)
  }
}

export const editorDuplicate = (win: Win): void => {
  editorAction(win, 'duplicate')
}

export const editorCreateParagraph = (win: Win): void => {
  editorAction(win, 'createParagraph')
}

export const editorDeleteParagraph = (win: Win): void => {
  editorAction(win, 'deleteParagraph')
}

export const lineEnding = (win: Win, lineEnding: string): void => {
  if (win && win.webContents) {
    win.webContents.send('mt::set-line-ending', lineEnding)
  }
}
