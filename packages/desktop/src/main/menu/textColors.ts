import type { BrowserWindow, MenuItemConstructorOptions } from 'electron'
import { textColor } from './actions/format'
import { t } from '../i18n'

// The swatches of the editor's inline format toolbar (muya's
// `TEXT_COLOR_SWATCHES` / `BACKGROUND_COLOR_SWATCHES`, first row), so a colour
// picked from the menu is one the toolbar recognises as applied.

export type ColorName = 'gray' | 'red' | 'orange' | 'yellow' | 'green' | 'blue' | 'purple'

export interface MenuColor {
  name: ColorName
  value: string
}

export const TEXT_COLORS: readonly MenuColor[] = [
  { name: 'gray', value: '#8f959e' },
  { name: 'red', value: '#e64340' },
  { name: 'orange', value: '#ed7b2f' },
  { name: 'yellow', value: '#d9a800' },
  { name: 'green', value: '#2ea121' },
  { name: 'blue', value: '#3370ff' },
  { name: 'purple', value: '#7b61ff' }
]

export const BACKGROUND_COLORS: readonly MenuColor[] = [
  { name: 'gray', value: '#f2f3f5' },
  { name: 'red', value: '#fde2e2' },
  { name: 'orange', value: '#feead2' },
  { name: 'yellow', value: '#fff3c4' },
  { name: 'green', value: '#def5d9' },
  { name: 'blue', value: '#e1eaff' },
  { name: 'purple', value: '#ede7ff' }
]

/** The reset entry first, then one per swatch; picking the applied colour again clears it, as in the toolbar. */
export const colorMenuItems = (
  type: 'color' | 'bg_color',
  resetLabel: string,
  colors: readonly MenuColor[]
): MenuItemConstructorOptions[] => {
  const prefix = type === 'color' ? 'textColor' : 'backgroundColor'
  return [
    {
      id: `${prefix}-noneMenuItem`,
      label: resetLabel,
      click(_menuItem, focusedWindow) {
        textColor(focusedWindow as BrowserWindow | undefined, type, null)
      }
    },
    { type: 'separator' },
    ...colors.map(({ name, value }): MenuItemConstructorOptions => ({
      id: `${prefix}-${name}MenuItem`,
      label: t(`menu.format.colors.${name}`),
      click(_menuItem, focusedWindow) {
        textColor(focusedWindow as BrowserWindow | undefined, type, value)
      }
    }))
  ]
}
