import type { BrowserWindow, Menu, MenuItemConstructorOptions } from 'electron'
import * as formatActions from '../../menu/actions/format'
import * as paragraphActions from '../../menu/actions/paragraph'
import { checkedHeadingLevel } from '../../menu/actions/paragraph'
import { BACKGROUND_COLORS, TEXT_COLORS, colorMenuItems } from '../../menu/textColors'
import { t } from '../../i18n'

type Win = BrowserWindow | undefined

/**
 * What the caret allows, read from the window's application menu: it already
 * mirrors the editor selection (`updateSelectionMenus`), source-code mode and
 * reading mode, so the context menu offers exactly what the menu bar does.
 */
export interface EditorMenuState {
  /** Bold, italic, link and colours apply here (not in code, not read-only). */
  canFormat: boolean
  /** Blocks can be inserted here (the Insert menu's block entries are enabled). */
  canInsert: boolean
  /** The caret is in a table cell. */
  inTable: boolean
  /** Math blocks are offered (pandoc's tex_math_dollars is on). */
  hasMathBlock: boolean
  /** Level (1–6) of the heading holding the caret, or `null`. */
  headingLevel: number | null
}

export const readEditorMenuState = (menu: Menu | null | undefined): EditorMenuState => {
  const item = (id: string): Electron.MenuItem | null => menu?.getMenuItemById(id) ?? null
  const table = item('tableMenuItem')
  return {
    canFormat: item('strongMenuItem')?.enabled === true,
    canInsert: table?.enabled === true,
    inTable: table?.checked === true,
    hasMathBlock: item('mathBlockMenuItem') !== null,
    headingLevel: checkedHeadingLevel(menu)
  }
}

/** Bold, italic, link and colours for a text selection. */
export const getFormatItems = ({ canFormat, headingLevel }: EditorMenuState): MenuItemConstructorOptions[] => [
  {
    label: t('menu.format.bold'),
    enabled: canFormat,
    click(_menuItem, win) {
      formatActions.strong(win as Win)
    }
  },
  {
    label: t('menu.format.italic'),
    enabled: canFormat,
    click(_menuItem, win) {
      formatActions.emphasis(win as Win)
    }
  },
  {
    label: t('menu.format.hyperlink'),
    enabled: canFormat,
    click(_menuItem, win) {
      formatActions.hyperlink(win as Win)
    }
  },
  {
    label: t('menu.format.textColor'),
    enabled: canFormat,
    submenu: colorMenuItems('color', t('menu.format.colors.default'), TEXT_COLORS, headingLevel)
  },
  {
    label: t('menu.format.backgroundColor'),
    enabled: canFormat,
    submenu: colorMenuItems('bg_color', t('menu.format.colors.noBackground'), BACKGROUND_COLORS, headingLevel)
  }
]

/** "Insert ▸" with the blocks of the Insert menu that make sense at the caret. */
export const getInsertItem = ({ canInsert, hasMathBlock }: EditorMenuState): MenuItemConstructorOptions => ({
  id: 'contextInsertMenuItem',
  label: t('contextMenu.insert'),
  enabled: canInsert,
  submenu: [
    {
      label: t('menu.paragraph.table'),
      click(_menuItem, win) {
        paragraphActions.table(win as Win)
      }
    },
    {
      label: t('menu.format.image'),
      click(_menuItem, win) {
        formatActions.image(win as Win)
      }
    },
    {
      label: t('menu.paragraph.horizontalRule'),
      click(_menuItem, win) {
        paragraphActions.horizontalLine(win as Win)
      }
    },
    {
      label: t('menu.paragraph.codeFences'),
      click(_menuItem, win) {
        paragraphActions.codeFence(win as Win)
      }
    },
    ...(hasMathBlock
      ? [
        {
          label: t('menu.paragraph.mathBlock'),
          click(_menuItem: unknown, win: unknown) {
            paragraphActions.mathFormula(win as Win)
          }
        }
      ]
      : []),
    {
      label: t('menu.insert.diagram'),
      submenu: [
        { type: 'mermaid', label: 'Mermaid' },
        { type: 'plantuml', label: 'PlantUML' },
        { type: 'vega-lite', label: 'Vega-Lite' },
        { type: 'flowchart', label: t('menu.insert.flowchart') },
        { type: 'sequence', label: t('menu.insert.sequence') }
      ].map(({ type, label }) => ({
        label,
        click(_menuItem: unknown, win: unknown) {
          paragraphActions.diagram(win as Win, type as paragraphActions.DiagramType)
        }
      }))
    }
  ]
})

/** "Table ▸" with the row and column operations, for a caret in a table cell. */
export const getTableItem = (): MenuItemConstructorOptions => {
  const entry = (label: string, edit: paragraphActions.TableEdit): MenuItemConstructorOptions => ({
    label: t(label),
    click(_menuItem, win) {
      paragraphActions.editTable(win as Win, edit)
    }
  })
  return {
    id: 'contextTableMenuItem',
    label: t('menu.paragraph.table'),
    submenu: [
      entry('contextMenu.insertRowAbove', { action: 'insert', target: 'row', location: 'previous' }),
      entry('contextMenu.insertRowBelow', { action: 'insert', target: 'row', location: 'next' }),
      entry('contextMenu.removeRow', { action: 'remove', target: 'row', location: 'current' }),
      { type: 'separator' },
      entry('contextMenu.insertColumnLeft', { action: 'insert', target: 'column', location: 'left' }),
      entry('contextMenu.insertColumnRight', { action: 'insert', target: 'column', location: 'right' }),
      entry('contextMenu.removeColumn', { action: 'remove', target: 'column', location: 'current' })
    ]
  }
}
