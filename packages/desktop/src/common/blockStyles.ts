// Lines and frames the user styles once, for every document: the rule under
// headings, the frame of quotes, alerts and code blocks, and where tables sit
// on the page, and optionally the borders of table cells. Preferences only, never written into the Markdown file. One
// normalised shape feeds the editor, printing / PDF / HTML export and the
// Word / OpenDocument styles, so all of them agree.

import { HEADING_LEVELS, TEXT_COLORS, type ColorName } from './colors'

/** 'theme' keeps whatever the theme draws; 'none' removes it. */
export type LineStyle = 'theme' | 'none' | 'solid' | 'dashed' | 'dotted' | 'double'
export type FrameTarget = 'blockquote' | 'alert' | 'code' | 'table'
export type TableAlign = 'left' | 'center' | 'right'

export const LINE_STYLES: readonly LineStyle[] = ['theme', 'none', 'solid', 'dashed', 'dotted', 'double']
export const LINE_WIDTHS = [1, 2, 3, 4] as const
export const FRAME_TARGETS: readonly FrameTarget[] = ['blockquote', 'alert', 'code', 'table']
export const TABLE_ALIGNS: readonly TableAlign[] = ['left', 'center', 'right']

export interface LineSettings {
  style: LineStyle
  /** In CSS pixels, 1–4. */
  width: number
  /** A colour of `LINE_COLORS` (`#rrggbb`), or '' for the automatic colour. */
  color: string
}

export interface BlockStyles {
  headingRule: LineSettings & { levels: number[] }
  frame: LineSettings & { targets: FrameTarget[] }
  tableAlign: TableAlign
}

/** The preference keys, as Preferences stores them. */
export interface BlockStylePreferences {
  headingRuleStyle?: unknown
  headingRuleWidth?: unknown
  headingRuleColor?: unknown
  headingRuleLevels?: unknown
  frameStyle?: unknown
  frameWidth?: unknown
  frameColor?: unknown
  frameTargets?: unknown
  tableAlign?: unknown
}

export const DEFAULT_BLOCK_STYLES: BlockStyles = {
  headingRule: { style: 'theme', width: 1, color: '', levels: [1, 2] },
  frame: { style: 'theme', width: 2, color: '', targets: ['blockquote', 'alert', 'code'] },
  tableAlign: 'left'
}

/** The grey a rule takes when no colour is chosen, on paper and in Word / ODT. */
export const AUTO_LINE_COLOR = '#d0d7de'

/**
 * The automatic code frame on a dark editor. The themes' own faint border
 * (`--editor-color-10`, text at 10 %) almost vanishes on a dark code block, so
 * use the text colour at 90 % instead: at least 3:1 against the block, the
 * minimum for a visible line, in every bundled dark theme (3.1 in
 * material-dark, 3.8 in one-dark, 5 in dark).
 */
export const DARK_CODE_FRAME_COLOR = 'color-mix(in srgb, var(--editor-color, #c8c8c8) 90%, transparent)'

export const LINE_BLACK = '#000000'

/**
 * The colours offered for lines: black, then the Format › Colour palette.
 * Black is kept out of `TEXT_COLORS`, which also feeds the text colour menu.
 */
export interface LineColor {
  name: ColorName | 'black'
  value: string
}

export const LINE_COLORS: readonly LineColor[] = [{ name: 'black', value: LINE_BLACK }, ...TEXT_COLORS]

const PALETTE = new Set(LINE_COLORS.map(({ value }) => value))

const pick = <T>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback

const lineWidth = (value: unknown, fallback: number): number =>
  typeof value === 'number' && LINE_WIDTHS.includes(value as 1) ? value : fallback

/** Only `LINE_COLORS` are offered; anything else counts as automatic. */
const lineColor = (value: unknown): string => {
  const color = typeof value === 'string' ? value.toLowerCase() : ''
  return PALETTE.has(color) ? color : ''
}

const listOf = <T>(value: unknown, allowed: readonly T[], fallback: readonly T[]): T[] =>
  Array.isArray(value) ? allowed.filter((entry) => value.includes(entry)) : [...fallback]

/** Reads the preferences, replacing anything unknown (a hand-edited file) with the default. */
export const normalizeBlockStyles = (prefs: BlockStylePreferences): BlockStyles => {
  const d = DEFAULT_BLOCK_STYLES
  return {
    headingRule: {
      style: pick(prefs.headingRuleStyle, LINE_STYLES, d.headingRule.style),
      width: lineWidth(prefs.headingRuleWidth, d.headingRule.width),
      color: lineColor(prefs.headingRuleColor),
      levels: listOf(prefs.headingRuleLevels, [...HEADING_LEVELS] as number[], d.headingRule.levels)
    },
    frame: {
      style: pick(prefs.frameStyle, LINE_STYLES, d.frame.style),
      width: lineWidth(prefs.frameWidth, d.frame.width),
      color: lineColor(prefs.frameColor),
      targets: listOf(prefs.frameTargets, FRAME_TARGETS, d.frame.targets)
    },
    tableAlign: pick(prefs.tableAlign, TABLE_ALIGNS, d.tableAlign)
  }
}

/** A drawn line: a real style ('solid'…), not 'theme' or 'none'. */
export const isDrawn = (style: LineStyle): style is 'solid' | 'dashed' | 'dotted' | 'double' =>
  style !== 'theme' && style !== 'none'

/** A double line needs three pixels to show its two strokes. */
export const drawnWidth = (line: LineSettings): number =>
  line.style === 'double' ? Math.max(line.width, 3) : line.width

export type StyleMedium = 'editor' | 'export'

/**
 * The chosen colour as the medium shows it: lightened on a dark editor, like
 * heading colours. Black, lightened, would stay a dim grey there, so it takes
 * the theme's text colour, which is what black stands for on a light page.
 */
const shownColor = (color: string, dark: boolean): string => {
  if (!dark) return color
  return color === LINE_BLACK ? 'var(--editor-color, #e6e6e6)' : `color-mix(in srgb, ${color} 65%, white)`
}

// Selectors of each medium. The editor is muya's DOM; exports use the
// `.markdown-body` HTML (github-markdown-css, Liber, Academic).
const SELECTORS = {
  editor: {
    heading: (level: number) => `h${level}`,
    blockquoteBar: 'blockquote::before',
    alert: '.mu-github-alert',
    code: '.mu-code-block',
    table: 'table.mu-table-inner',
    // muya draws each cell's border on a ::before box. `:where()` keeps the rule
    // below the selection outline (`td.mu-table-cell-border-top::before`…).
    cell: ':where(table.mu-table-inner tr :is(th,td))::before'
  },
  export: {
    heading: (level: number) => `h${level}`,
    blockquoteBar: 'blockquote',
    alert: '.markdown-alert',
    code: 'pre',
    table: 'table',
    cell: 'table :is(th,td)'
  }
} as const

const headingRuleCss = (rule: BlockStyles['headingRule'], scope: string, medium: StyleMedium, dark: boolean): string => {
  if (rule.style === 'theme') return ''
  const sel = SELECTORS[medium]
  const auto = medium === 'editor' ? 'var(--editor-color-30, #b3b3b3)' : AUTO_LINE_COLOR
  const color = rule.color ? shownColor(rule.color, medium === 'editor' && dark) : auto
  return HEADING_LEVELS.map((level) => {
    const drawn = isDrawn(rule.style) && rule.levels.includes(level)
    const body = drawn
      ? `border-bottom:${drawnWidth(rule)}px ${rule.style} ${color};padding-bottom:0.3em`
      : 'border-bottom:none;padding-bottom:0'
    return `${scope} ${sel.heading(level)}{${body}}`
  }).join('')
}

const frameCss = (frame: BlockStyles['frame'], scope: string, medium: StyleMedium, dark: boolean): string => {
  if (frame.style === 'theme' || frame.targets.length === 0) return ''
  const sel = SELECTORS[medium]
  const width = `${drawnWidth(frame)}px`
  const chosen = frame.color ? shownColor(frame.color, medium === 'editor' && dark) : ''
  const rules: string[] = []
  const drawn = isDrawn(frame.style)

  if (frame.targets.includes('blockquote')) {
    if (medium === 'editor') {
      // muya draws the bar as a 2px coloured box; draw it as a border instead so it can be dashed.
      rules.push(drawn
        ? `${scope} ${sel.blockquoteBar}{background:none;width:0;border-left:${width} ${frame.style} ${chosen || 'var(--blockquote-border-color, var(--editor-color-30))'}}`
        : `${scope} ${sel.blockquoteBar}{display:none}`)
    } else {
      rules.push(drawn
        ? `${scope} ${sel.blockquoteBar}{border-left:${width} ${frame.style} ${chosen || AUTO_LINE_COLOR}}`
        : `${scope} ${sel.blockquoteBar}{border-left:none}`)
    }
  }
  if (frame.targets.includes('alert')) {
    // Without a chosen colour each alert keeps its own (blue note, red caution…).
    rules.push(drawn
      ? `${scope} ${sel.alert}{border-left-style:${frame.style};border-left-width:${width}${chosen ? `;border-left-color:${chosen}` : ''}}`
      : `${scope} ${sel.alert}{border-left:none}`)
  }
  if (frame.targets.includes('code')) {
    if (medium === 'editor') {
      // Most editor themes remove the code block border with `!important`;
      // a frame the user chose explicitly has to win over that.
      const color = chosen || (dark ? DARK_CODE_FRAME_COLOR : 'var(--editor-color-10, #e6e6e6)')
      rules.push(drawn
        ? `${scope} ${sel.code}{border:${width} ${frame.style} ${color} !important}`
        : `${scope} ${sel.code}{border:none !important}`)
    } else {
      // github-markdown-css draws no border round code blocks: give it a colour too.
      rules.push(drawn
        ? `${scope} ${sel.code}{border:${width} ${frame.style} ${chosen || AUTO_LINE_COLOR}}`
        : `${scope} ${sel.code}{border:none}`)
    }
  }
  if (frame.targets.includes('table')) {
    if (medium === 'editor') {
      if (drawn) {
        // Every cell draws a whole box, so neighbours would double each line:
        // draw right and bottom edges, top and left on the first row / column only.
        const line = `${width} ${frame.style} ${chosen || 'var(--table-border-color, #e5e5e5)'}`
        rules.push(
          `${scope} ${sel.cell}{border:none;border-right:${line};border-bottom:${line}}`,
          `${scope} :where(table.mu-table-inner tr:first-child :is(th,td))::before{border-top:${line}}`,
          `${scope} :where(table.mu-table-inner tr :is(th,td):first-child)::before{border-left:${line}}`,
          // The selection outline recolours edges a cell may no longer draw.
          ...['top', 'right', 'bottom', 'left'].map((side) =>
            `${scope} table.mu-table-inner td.mu-table-cell-border-${side}::before{border-${side}:${width} ${frame.style} var(--theme-color)}`)
        )
      } else {
        // A transparent border rather than none: the selection outline only recolours it.
        rules.push(`${scope} ${sel.cell}{border-color:transparent}`)
      }
    } else {
      rules.push(drawn
        ? `${scope} ${sel.cell}{border:${width} ${frame.style} ${chosen || AUTO_LINE_COLOR}}`
        : `${scope} ${sel.cell}{border:none}`)
    }
  }
  return rules.join('')
}

const tableCss = (align: TableAlign, scope: string, medium: StyleMedium): string => {
  if (align === 'left') return ''
  const margins = align === 'center' ? 'margin-left:auto;margin-right:auto' : 'margin-left:auto;margin-right:0'
  return `${scope} ${SELECTORS[medium].table}{${margins}}`
}

/**
 * CSS applying `styles` inside `scope`: the editor (`medium` 'editor', with
 * `dark` for a dark theme) or an export / print page ('export'). Empty when
 * everything is left to the theme.
 */
export const blockStylesCss = (
  styles: BlockStyles,
  scope: string,
  medium: StyleMedium,
  dark = false
): string =>
  headingRuleCss(styles.headingRule, scope, medium, dark) +
  frameCss(styles.frame, scope, medium, dark) +
  tableCss(styles.tableAlign, scope, medium) +
  (medium === 'export' && (isDrawn(styles.headingRule.style) || isDrawn(styles.frame.style))
    ? `${scope} :is(h1,h2,h3,h4,h5,h6,blockquote,pre,.markdown-alert,th,td){print-color-adjust:exact;-webkit-print-color-adjust:exact}`
    : '')
