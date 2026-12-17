import type { BrowserWindow, MenuItemConstructorOptions } from 'electron'
import { headingColor, textColor } from './actions/format'
import { t } from '../i18n'
import type { PaletteColor as MenuColor } from 'common/colors'

export { BACKGROUND_COLORS, TEXT_COLORS } from 'common/colors'
export type { ColorName, PaletteColor as MenuColor } from 'common/colors'

type ColorType = 'color' | 'bg_color'

const menuPrefix = (type: ColorType): string => (type === 'color' ? 'textColor' : 'backgroundColor')

const swatchItems = (
  type: ColorType,
  resetLabel: string,
  colors: readonly MenuColor[],
  apply: (win: BrowserWindow | undefined, type: ColorType, value: string | null) => void,
  idPart: string
): MenuItemConstructorOptions[] => [
  {
    id: `${menuPrefix(type)}-${idPart}noneMenuItem`,
    label: resetLabel,
    click(_menuItem, focusedWindow) {
      apply(focusedWindow as BrowserWindow | undefined, type, null)
    }
  },
  { type: 'separator' },
  ...colors.map(({ name, value }): MenuItemConstructorOptions => ({
    id: `${menuPrefix(type)}-${idPart}${name}MenuItem`,
    label: t(`menu.format.colors.${name}`),
    click(_menuItem, focusedWindow) {
      apply(focusedWindow as BrowserWindow | undefined, type, value)
    }
  }))
]

/** Id of the "every heading of this level" submenu inside a colour submenu. */
export const headingLevelColorMenuId = (type: ColorType): string => `${menuPrefix(type)}-headingLevelMenuItem`

/**
 * The reset entry first, then one per swatch; picking the applied colour again
 * clears it, as in the toolbar. Then "Every heading of this level ▸", which
 * sets the heading colour preference of the caret's heading level instead of
 * colouring the text: `headingLevel` names that level in the label (context
 * menu), `null` leaves the generic label (menu bar, enabled from the selection).
 */
export const colorMenuItems = (
  type: ColorType,
  resetLabel: string,
  colors: readonly MenuColor[],
  headingLevel: number | null = null
): MenuItemConstructorOptions[] => [
  ...swatchItems(type, resetLabel, colors, textColor, ''),
  { type: 'separator' },
  {
    id: headingLevelColorMenuId(type),
    label: headingLevel
      ? t('menu.format.headingLevelColorN', { level: headingLevel })
      : t('menu.format.headingLevelColor'),
    enabled: headingLevel !== null,
    submenu: swatchItems(
      type,
      type === 'color' ? t('preferences.editor.textEditor.headingColorAuto') : resetLabel,
      colors,
      headingColor,
      'heading-'
    )
  }
]
