import { type BrowserWindow, type Menu, type MenuItem } from 'electron'
import { COMMANDS } from '../../commands'
import type { CommandManager } from '../../commands'
import { requireSubmenu } from '../lookup'

type Win = BrowserWindow | null | undefined

// Paragraph-menu items that can actually be executed across a multi-block
// selection; everything else is disabled when the selection spans blocks.
const CROSS_BLOCK_ENABLED_PARAGRAPH: readonly string[] = [
  'codeFencesMenuItem',
  'quoteBlockMenuItem',
  'orderListMenuItem',
  'bulletListMenuItem',
  'taskListMenuItem'
]

const MENU_ID_MAP: Readonly<Record<string, string>> = Object.freeze({
  heading1MenuItem: 'h1',
  heading2MenuItem: 'h2',
  heading3MenuItem: 'h3',
  heading4MenuItem: 'h4',
  heading5MenuItem: 'h5',
  heading6MenuItem: 'h6',
  tableMenuItem: 'figure',
  codeFencesMenuItem: 'pre',
  htmlBlockMenuItem: 'html',
  mathBlockMenuItem: 'multiplemath',
  quoteBlockMenuItem: 'blockquote',
  orderListMenuItem: 'ol',
  bulletListMenuItem: 'ul',
  taskListMenuItem: 'task',
  paragraphMenuItem: 'p',
  horizontalLineMenuItem: 'hr',
  frontMatterMenuItem: 'frontmatter'
})

const transformEditorElement = (win: Win, type: string): void => {
  if (win && win.webContents) {
    win.webContents.send('mt::editor-paragraph-action', { type })
  }
}

export const bulletList = (win: Win): void => {
  transformEditorElement(win, 'ul-bullet')
}

export const codeFence = (win: Win): void => {
  transformEditorElement(win, 'pre')
}

export const degradeHeading = (win: Win): void => {
  transformEditorElement(win, 'degrade heading')
}

export const frontMatter = (win: Win): void => {
  transformEditorElement(win, 'front-matter')
}

export const heading1 = (win: Win): void => {
  transformEditorElement(win, 'heading 1')
}

export const heading2 = (win: Win): void => {
  transformEditorElement(win, 'heading 2')
}

export const heading3 = (win: Win): void => {
  transformEditorElement(win, 'heading 3')
}

export const heading4 = (win: Win): void => {
  transformEditorElement(win, 'heading 4')
}

export const heading5 = (win: Win): void => {
  transformEditorElement(win, 'heading 5')
}

export const heading6 = (win: Win): void => {
  transformEditorElement(win, 'heading 6')
}

export const horizontalLine = (win: Win): void => {
  transformEditorElement(win, 'hr')
}

export const htmlBlock = (win: Win): void => {
  transformEditorElement(win, 'html')
}

export const looseListItem = (win: Win): void => {
  transformEditorElement(win, 'loose-list-item')
}

export const mathFormula = (win: Win): void => {
  transformEditorElement(win, 'mathblock')
}

export const orderedList = (win: Win): void => {
  transformEditorElement(win, 'ol-order')
}

export const paragraph = (win: Win): void => {
  transformEditorElement(win, 'paragraph')
}

export const githubAlert = (win: Win, type: string): void => {
  transformEditorElement(win, `github-alert ${type}`)
}

export const quoteBlock = (win: Win): void => {
  transformEditorElement(win, 'blockquote')
}

export const table = (win: Win): void => {
  transformEditorElement(win, 'table')
}

export const taskList = (win: Win): void => {
  transformEditorElement(win, 'ul-task')
}

export const increaseHeading = (win: Win): void => {
  transformEditorElement(win, 'upgrade heading')
}

export type DiagramType = 'mermaid' | 'plantuml' | 'vega-lite' | 'flowchart' | 'sequence'

export const diagram = (win: Win, type: DiagramType): void => {
  transformEditorElement(win, type)
}

export interface TableEdit {
  action: 'insert' | 'remove'
  target: 'row' | 'column'
  location: 'previous' | 'next' | 'left' | 'right' | 'current'
}

/** Rows and columns of the table under the caret, as the editor's table handles offer them. */
export const editTable = (win: Win, edit: TableEdit): void => {
  if (win && win.webContents) {
    win.webContents.send('mt::editor-table-action', edit)
  }
}

/** The same insertion as the editor context menu's "Insert paragraph before/after". */
export const insertParagraph = (win: Win, location: 'before' | 'after'): void => {
  if (win && win.webContents) {
    win.webContents.send('mt::cm-insert-paragraph', location)
  }
}


export const loadParagraphCommands = (commandManager: CommandManager): void => {
  commandManager.add(COMMANDS.PARAGRAPH_BULLET_LIST, bulletList)
  commandManager.add(COMMANDS.PARAGRAPH_CODE_FENCE, codeFence)
  commandManager.add(COMMANDS.PARAGRAPH_DEGRADE_HEADING, degradeHeading)
  commandManager.add(COMMANDS.PARAGRAPH_FRONT_MATTER, frontMatter)
  commandManager.add(COMMANDS.PARAGRAPH_HEADING_1, heading1)
  commandManager.add(COMMANDS.PARAGRAPH_HEADING_2, heading2)
  commandManager.add(COMMANDS.PARAGRAPH_HEADING_3, heading3)
  commandManager.add(COMMANDS.PARAGRAPH_HEADING_4, heading4)
  commandManager.add(COMMANDS.PARAGRAPH_HEADING_5, heading5)
  commandManager.add(COMMANDS.PARAGRAPH_HEADING_6, heading6)
  commandManager.add(COMMANDS.PARAGRAPH_HORIZONTAL_LINE, horizontalLine)
  commandManager.add(COMMANDS.PARAGRAPH_HTML_BLOCK, htmlBlock)
  commandManager.add(COMMANDS.PARAGRAPH_LOOSE_LIST_ITEM, looseListItem)
  commandManager.add(COMMANDS.PARAGRAPH_MATH_FORMULA, mathFormula)
  commandManager.add(COMMANDS.PARAGRAPH_ORDERED_LIST, orderedList)
  commandManager.add(COMMANDS.PARAGRAPH_PARAGRAPH, paragraph)
  commandManager.add(COMMANDS.PARAGRAPH_QUOTE_BLOCK, quoteBlock)
  commandManager.add(COMMANDS.PARAGRAPH_TABLE, table)
  commandManager.add(COMMANDS.PARAGRAPH_TASK_LIST, taskList)
  commandManager.add(COMMANDS.PARAGRAPH_INCREASE_HEADING, increaseHeading)
}


// NOTE: Don't use static `getMenuItemById` here, instead request the menu by
//       window id from `AppMenu` manager.

const setParagraphMenuItemStatus = (paragraphItems: MenuItem[], bool: boolean): void => {
  paragraphItems.forEach((item: MenuItem) => (item.enabled = bool))
}

const setMultipleStatus = (
  paragraphItems: MenuItem[],
  list: readonly string[],
  status: boolean
): void => {
  paragraphItems
    .filter((item: MenuItem) => item.id && list.includes(item.id))
    .forEach((item: MenuItem) => (item.enabled = status))
}

// Insert-menu entries that act on the text like the Format menu's (they lived
// there before the Insert menu existed); the other inserts act on blocks like
// the Paragraph menu's. Adding, duplicating or deleting a whole paragraph
// applies wherever the caret is, as it did from the Edit menu.
const INSERT_FORMAT_ITEMS: readonly string[] = ['hyperlinkMenuItem', 'imageMenuItem']
const ALWAYS_ENABLED_ITEMS: readonly string[] = [
  'insertParagraphBeforeMenuItem',
  'createParagraphMenuItem',
  'duplicateMenuItem',
  'deleteParagraphMenuItem'
]
// Text entries that need the selection inside one block.
const SINGLE_BLOCK_FORMAT_ITEMS: readonly string[] = [
  'hyperlinkMenuItem',
  'imageMenuItem',
  'textColorMenuItem',
  'backgroundColorMenuItem'
]

/** The block entries (Paragraph + Insert) and the text entries (Format + Insert's link and image). */
export const selectionMenuItems = (
  applicationMenu: Menu
): { paragraphItems: MenuItem[], formatItems: MenuItem[] } => {
  const formatMenu = requireSubmenu(applicationMenu, 'formatMenuItem')
  const paragraphMenu = requireSubmenu(applicationMenu, 'paragraphMenuEntry')
  const insertItems = applicationMenu.getMenuItemById('insertMenuEntry')?.submenu?.items ?? []
  const isFormat = (item: MenuItem): boolean => INSERT_FORMAT_ITEMS.includes(item.id)
  return {
    paragraphItems: [...paragraphMenu.items, ...insertItems.filter((item) => !isFormat(item))].filter(
      (item) => !ALWAYS_ENABLED_ITEMS.includes(item.id)
    ),
    formatItems: [...formatMenu.items, ...insertItems.filter(isFormat)]
  }
}

export interface SelectionState {
  affiliation: Record<string, boolean>
  isTable?: boolean
  isLooseListItem?: boolean
  isTaskList?: boolean
  isDisabled?: boolean
  isMultiline?: boolean
  isCollapsed?: boolean
  isCodeFences?: boolean
  isCodeContent?: boolean
  hasFrontMatter?: boolean
  alertType?: string
  canGithubAlerts?: boolean
}

const setCheckedMenuItem = (
  paragraphItems: MenuItem[],
  { affiliation, isTable, isLooseListItem }: SelectionState
): void => {
  paragraphItems.forEach((item: MenuItem) => (item.checked = false))
  paragraphItems.forEach((item: MenuItem) => {
    if (!item.id) {
      return false
    } else if (item.id === 'looseListItemMenuItem') {
      item.checked = !!isLooseListItem
    } else if (
      Object.keys(affiliation).some((b) => {
        if (isTable && item.id === 'tableMenuItem') {
          return true
        } else if (item.id === 'codeFencesMenuItem' && /code$/.test(b)) {
          return true
        }
        // Each list kind is its own affiliation key (ol / ul / task), so a
        // nested chain checks every level via the id map.
        return b === MENU_ID_MAP[item.id]
      })
    ) {
      item.checked = true
    }
    return undefined
  })
}

/** The level (1–6) whose "Heading N" entry is checked in `menu`, or `null`. */
export const checkedHeadingLevel = (menu: Menu | null | undefined): number | null => {
  for (let level = 1; level <= 6; level++) {
    if (menu?.getMenuItemById(`heading${level}MenuItem`)?.checked) return level
  }
  return null
}

export const updateSelectionMenus = (
  applicationMenu: Menu,
  state: SelectionState
): void => {
  const {
    // Key/boolean object like "ul: true" of block elements that are selected.
    // This may be an empty object when multiple block elements are selected.
    affiliation,
    isDisabled,
    isMultiline,
    isCodeFences,
    isCodeContent
  } = state

  const { paragraphItems, formatItems } = selectionMenuItems(applicationMenu)
  formatItems.forEach((item: MenuItem) => (item.enabled = true))

  setCheckedMenuItem(paragraphItems, state)
  // "Every heading of this level" only means something with the caret in a heading.
  const headingLevel = checkedHeadingLevel(applicationMenu)
  // Ids from `colorMenuItems` (menu/textColors.ts). The swatches colour the
  // selected text, so a bare caret greys them out rather than ignoring a click;
  // the heading-level entry then remains the one that applies.
  for (const prefix of ['textColor', 'backgroundColor']) {
    const colors = applicationMenu.getMenuItemById(`${prefix}MenuItem`)
    colors?.submenu?.items.forEach((item) => {
      if (item.id === `${prefix}-headingLevelMenuItem`) item.enabled = headingLevel !== null
      else if (item.type !== 'separator') item.enabled = state.isCollapsed !== true
    })
  }
  const alerts = applicationMenu.getMenuItemById('githubAlertsMenuItem')
  const syncAlerts = (): void => {
    if (!alerts) return
    alerts.enabled = state.canGithubAlerts === true
    alerts.submenu?.items.forEach((item) => {
      item.enabled = alerts.enabled
      item.checked = item.label === state.alertType
    })
    if (state.alertType) {
      const quote = applicationMenu.getMenuItemById('quoteBlockMenuItem')
      if (quote) {
        quote.checked = false
      }
    }
  }

  setParagraphMenuItemStatus(paragraphItems, !isDisabled)
  if (isDisabled) {
    syncAlerts()
    return
  }

  if (isCodeFences) {
    setParagraphMenuItemStatus(paragraphItems, false)

    // Non-formattable code-like content (code/math/html/frontmatter/diagram):
    // disable every format item. Tables never reach here (they return early via
    // isDisabled) so table cells keep formatting.
    formatItems.forEach((item: MenuItem) => (item.enabled = false))

    // A code line is selected — re-enable the code-fence toggle.
    if (isCodeContent && Object.keys(affiliation).some((b) => /code$/.test(b))) {
      setMultipleStatus(paragraphItems, ['codeFencesMenuItem'], true)
    }
  } else if (isMultiline) {
    // Format: link/image/colours are meaningless across a multi-block selection.
    formatItems
      .filter((item: MenuItem) => SINGLE_BLOCK_FORMAT_ITEMS.includes(item.id))
      .forEach((item: MenuItem) => (item.enabled = false))
    paragraphItems.forEach((item: MenuItem) => {
      if (item.id) {
        item.enabled = CROSS_BLOCK_ENABLED_PARAGRAPH.includes(item.id)
      }
    })
  }

  if (!affiliation.ul && !affiliation.ol && !affiliation.task) {
    setMultipleStatus(paragraphItems, ['looseListItemMenuItem'], false)
  }

  // Front matter may exist at most once per document; disable the menu item
  // whenever the document already has one.
  if (state.hasFrontMatter) {
    setMultipleStatus(paragraphItems, ['frontMatterMenuItem'], false)
  }
  syncAlerts()
}
