// One palette for every colour the app offers: the Format menu, the context
// menu and the heading colours in Preferences. The values are the first row of
// the editor's inline format toolbar (muya's `TEXT_COLOR_SWATCHES` /
// `BACKGROUND_COLOR_SWATCHES`), so a colour picked from a menu is one the
// toolbar recognises as applied.

export type ColorName = 'gray' | 'red' | 'orange' | 'yellow' | 'green' | 'blue' | 'purple'

export interface PaletteColor {
  name: ColorName
  value: string
}

export const TEXT_COLORS: readonly PaletteColor[] = [
  { name: 'gray', value: '#8f959e' },
  { name: 'red', value: '#e64340' },
  { name: 'orange', value: '#ed7b2f' },
  { name: 'yellow', value: '#d9a800' },
  { name: 'green', value: '#2ea121' },
  { name: 'blue', value: '#3370ff' },
  { name: 'purple', value: '#7b61ff' }
]

export const BACKGROUND_COLORS: readonly PaletteColor[] = [
  { name: 'gray', value: '#f2f3f5' },
  { name: 'red', value: '#fde2e2' },
  { name: 'orange', value: '#feead2' },
  { name: 'yellow', value: '#fff3c4' },
  { name: 'green', value: '#def5d9' },
  { name: 'blue', value: '#e1eaff' },
  { name: 'purple', value: '#ede7ff' }
]

export const HEADING_LEVELS = [1, 2, 3, 4, 5, 6] as const

const HEX_COLOR = /^#[0-9a-f]{6}$/i

/**
 * The `headingColors` / `headingBackgrounds` preferences as exactly six
 * entries (index 0 = h1): a lower-case `#rrggbb`, or '' for "theme / none".
 * Anything else (a hand-edited preferences file) counts as ''.
 */
export const normalizeHeadingColors = (value: unknown): string[] => {
  const list = Array.isArray(value) ? value : []
  return HEADING_LEVELS.map((level) => {
    const entry = list[level - 1]
    return typeof entry === 'string' && HEX_COLOR.test(entry) ? entry.toLowerCase() : ''
  })
}

/** `list` with the entry of `level` (1–6) replaced by `color` ('' clears it). */
export const withHeadingColor = (value: unknown, level: number, color: string): string[] => {
  const next = normalizeHeadingColors(value)
  if (level >= 1 && level <= 6) next[level - 1] = HEX_COLOR.test(color) ? color.toLowerCase() : ''
  return next
}

/**
 * The colours as the editor shows them. The palette is made for a light page:
 * on a dark theme the text colours are lightened and the pastel backgrounds
 * turned into a translucent tint, so headings stay readable. Exports and
 * printing always use the chosen colours unchanged.
 */
export const editorHeadingColors = (
  colors: unknown,
  backgrounds: unknown,
  dark: boolean
): { headingColors: string[]; headingBackgrounds: string[] } => ({
  headingColors: normalizeHeadingColors(colors).map((color) =>
    color && dark ? `color-mix(in srgb, ${color} 65%, white)` : color
  ),
  headingBackgrounds: normalizeHeadingColors(backgrounds).map((background) =>
    background && dark ? `color-mix(in srgb, ${background} 22%, transparent)` : background
  )
})

/** CSS giving `scope`'s headings the chosen colours (for printing and HTML export). */
export const headingColorsCss = (colors: unknown, backgrounds: unknown, scope: string): string => {
  const text = normalizeHeadingColors(colors)
  const fill = normalizeHeadingColors(backgrounds)
  return HEADING_LEVELS.map((level) => {
    const rules: string[] = []
    if (text[level - 1]) rules.push(`color:${text[level - 1]}`)
    if (fill[level - 1]) {
      rules.push(`background-color:${fill[level - 1]}`, 'padding-inline:0.25em')
      // Printing drops backgrounds unless told to keep them.
      rules.push('print-color-adjust:exact', '-webkit-print-color-adjust:exact')
    }
    return rules.length ? `${scope} h${level}{${rules.join(';')};}` : ''
  }).join('')
}
