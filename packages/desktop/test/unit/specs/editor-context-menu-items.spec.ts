import { describe, expect, it, vi } from 'vitest'
import type { Menu, MenuItemConstructorOptions } from 'electron'

vi.mock('electron', () => ({}))
vi.mock('main_renderer/i18n', () => ({ t: (key: string) => key }))

const { getFormatItems, getInsertItem, getTableItem, readEditorMenuState } = await import(
  'main_renderer/contextMenu/editor/editingItems'
)

const fakeMenu = (items: Record<string, { enabled?: boolean, checked?: boolean }>): Menu =>
  ({ getMenuItemById: (id: string) => items[id] ?? null }) as unknown as Menu

const labels = (items: MenuItemConstructorOptions[]): (string | undefined)[] => items.map((i) => i.label)

describe('editor context menu editing entries', () => {
  it('reads what the caret allows from the window menu', () => {
    const state = readEditorMenuState(fakeMenu({
      strongMenuItem: { enabled: true },
      tableMenuItem: { enabled: false, checked: true },
      mathBlockMenuItem: {}
    }))
    expect(state).toEqual({ canFormat: true, canInsert: false, inTable: true, hasMathBlock: true, headingLevel: null })
    expect(readEditorMenuState(null)).toEqual({ canFormat: false, canInsert: false, inTable: false, hasMathBlock: false, headingLevel: null })
  })

  it('offers bold, italic, link and both colours, greyed out where formatting does not apply', () => {
    const items = getFormatItems({ canFormat: false, canInsert: true, inTable: false, hasMathBlock: true, headingLevel: null })
    expect(labels(items)).toEqual([
      'menu.format.bold', 'menu.format.italic', 'menu.format.hyperlink',
      'menu.format.textColor', 'menu.format.backgroundColor'
    ])
    expect(items.every((i) => i.enabled === false)).toBe(true)
    const colors = items[3].submenu as MenuItemConstructorOptions[]
    expect(colors[0].label).toBe('menu.format.colors.default')
    // Reset + 7 swatches, then "every heading of this level", off outside a heading.
    expect(colors.filter((i) => i.type !== 'separator')).toHaveLength(9)
    expect(colors[colors.length - 1]).toMatchObject({
      id: 'textColor-headingLevelMenuItem',
      label: 'menu.format.headingLevelColor',
      enabled: false
    })
  })

  it('in a heading, sets the colour of every heading of its level', () => {
    expect(readEditorMenuState(fakeMenu({ heading3MenuItem: { checked: true } })).headingLevel).toBe(3)
    const items = getFormatItems({ canFormat: true, canInsert: true, inTable: false, hasMathBlock: false, headingLevel: 2 })
    const background = items[4].submenu as MenuItemConstructorOptions[]
    const level = background[background.length - 1]
    expect(level).toMatchObject({ id: 'backgroundColor-headingLevelMenuItem', enabled: true })
    const swatches = (level.submenu as MenuItemConstructorOptions[]).filter((i) => i.type !== 'separator')
    expect(swatches.map((i) => i.id)).toEqual([
      'backgroundColor-heading-noneMenuItem', 'backgroundColor-heading-grayMenuItem',
      'backgroundColor-heading-redMenuItem', 'backgroundColor-heading-orangeMenuItem',
      'backgroundColor-heading-yellowMenuItem', 'backgroundColor-heading-greenMenuItem',
      'backgroundColor-heading-blueMenuItem', 'backgroundColor-heading-purpleMenuItem'
    ])
    const send = vi.fn()
    const click = swatches[2].click as (item: unknown, win: unknown) => void
    click({}, { webContents: { send } })
    expect(send).toHaveBeenCalledWith('mt::editor-heading-color-action', { type: 'bg_color', value: '#fde2e2' })
  })

  it('inserts a table, an image and the other blocks, math only when it is on', () => {
    const insert = getInsertItem({ canFormat: true, canInsert: true, inTable: false, hasMathBlock: false, headingLevel: null })
    const entries = labels(insert.submenu as MenuItemConstructorOptions[])
    expect(entries).toEqual(expect.arrayContaining(['menu.paragraph.table', 'menu.format.image', 'menu.insert.diagram']))
    expect(entries).not.toContain('menu.paragraph.mathBlock')
    expect(insert.enabled).toBe(true)
  })

  it('edits the rows and columns of the table', () => {
    const table = getTableItem().submenu as MenuItemConstructorOptions[]
    expect(labels(table.filter((i) => i.type !== 'separator'))).toEqual([
      'contextMenu.insertRowAbove', 'contextMenu.insertRowBelow', 'contextMenu.removeRow',
      'contextMenu.insertColumnLeft', 'contextMenu.insertColumnRight', 'contextMenu.removeColumn'
    ])
  })
})
