import { describe, expect, it } from 'vitest'
import {
  DARK_CODE_FRAME_COLOR,
  DEFAULT_BLOCK_STYLES,
  LINE_COLORS,
  blockStylesCss,
  drawnWidth,
  normalizeBlockStyles,
  type BlockStyles
} from 'common/blockStyles'
import { TEXT_COLORS } from 'common/colors'

const styles = (patch: Partial<{ headingRule: Partial<BlockStyles['headingRule']>, frame: Partial<BlockStyles['frame']>, tableAlign: BlockStyles['tableAlign'] }>): BlockStyles => ({
  headingRule: { ...DEFAULT_BLOCK_STYLES.headingRule, ...patch.headingRule },
  frame: { ...DEFAULT_BLOCK_STYLES.frame, ...patch.frame },
  tableAlign: patch.tableAlign ?? DEFAULT_BLOCK_STYLES.tableAlign
})

describe('normalizeBlockStyles', () => {
  it('reads the preferences', () => {
    expect(normalizeBlockStyles({
      headingRuleStyle: 'dashed',
      headingRuleWidth: 3,
      headingRuleColor: '#3370FF',
      headingRuleLevels: [3, 1],
      frameStyle: 'dotted',
      frameWidth: 1,
      frameColor: '#e64340',
      frameTargets: ['code'],
      tableAlign: 'center'
    })).toEqual({
      headingRule: { style: 'dashed', width: 3, color: '#3370ff', levels: [1, 3] },
      frame: { style: 'dotted', width: 1, color: '#e64340', targets: ['code'] },
      tableAlign: 'center'
    })
  })

  it('falls back to the defaults for anything unknown, and keeps palette colours only', () => {
    expect(normalizeBlockStyles({})).toEqual(DEFAULT_BLOCK_STYLES)
    expect(normalizeBlockStyles({
      headingRuleStyle: 'wavy',
      headingRuleWidth: 9,
      headingRuleColor: '#123456',
      headingRuleLevels: 'all',
      frameTargets: ['image', 'alert'],
      tableAlign: 'justify'
    })).toEqual({
      ...DEFAULT_BLOCK_STYLES,
      frame: { ...DEFAULT_BLOCK_STYLES.frame, targets: ['alert'] }
    })
  })

  it('gives a double line the three pixels its two strokes need', () => {
    expect(drawnWidth({ style: 'double', width: 1, color: '' })).toBe(3)
    expect(drawnWidth({ style: 'solid', width: 1, color: '' })).toBe(1)
  })
})

describe('blockStylesCss', () => {
  it('adds nothing while everything is left to the theme', () => {
    expect(blockStylesCss(DEFAULT_BLOCK_STYLES, '.s', 'editor')).toBe('')
    expect(blockStylesCss(DEFAULT_BLOCK_STYLES, '.s', 'export')).toBe('')
  })

  it('draws the rule under the chosen levels only, and removes the theme rule from the others', () => {
    const css = blockStylesCss(styles({ headingRule: { style: 'dashed', width: 2, color: '#3370ff', levels: [2] } }), '.s', 'export')
    expect(css).toContain('.s h2{border-bottom:2px dashed #3370ff;padding-bottom:0.3em}')
    expect(css).toContain('.s h1{border-bottom:none;padding-bottom:0}')
    expect(css).toContain('print-color-adjust:exact')
  })

  it('removes every heading rule with "none"', () => {
    const css = blockStylesCss(styles({ headingRule: { style: 'none' } }), '.s', 'export')
    for (const level of [1, 2, 3, 4, 5, 6]) expect(css).toContain(`.s h${level}{border-bottom:none;padding-bottom:0}`)
  })

  it('lightens a chosen colour on a dark editor, and uses the theme grey without one', () => {
    const rule = { style: 'solid' as const, width: 1, levels: [1] }
    expect(blockStylesCss(styles({ headingRule: { ...rule, color: '#3370ff' } }), '.s', 'editor', true))
      .toContain('border-bottom:1px solid color-mix(in srgb, #3370ff 65%, white)')
    expect(blockStylesCss(styles({ headingRule: { ...rule, color: '' } }), '.s', 'editor'))
      .toContain('border-bottom:1px solid var(--editor-color-30, #b3b3b3)')
  })

  it('restyles the frames of the chosen elements only', () => {
    const css = blockStylesCss(styles({ frame: { style: 'dashed', width: 2, color: '', targets: ['blockquote', 'alert'] } }), '.s', 'editor')
    expect(css).toContain('.s blockquote::before{background:none;width:0;border-left:2px dashed var(--blockquote-border-color, var(--editor-color-30))}')
    // An alert keeps its own colour when none is chosen.
    expect(css).toContain('.s .mu-github-alert{border-left-style:dashed;border-left-width:2px}')
    expect(css).not.toContain('mu-code-block')
  })

  it('frames exported code blocks, which have no border of their own', () => {
    const css = blockStylesCss(styles({ frame: { style: 'dotted', width: 1, color: '#2ea121', targets: ['code'] } }), '.s', 'export')
    expect(css).toContain('.s pre{border:1px dotted #2ea121}')
  })

  it('gives code blocks a contrasted automatic frame on a dark editor', () => {
    const frame = { style: 'dotted' as const, width: 2, color: '', targets: ['code' as const] }
    expect(blockStylesCss(styles({ frame }), '.s', 'editor'))
      .toContain('.s .mu-code-block{border:2px dotted var(--editor-color-10, #e6e6e6) !important}')
    expect(blockStylesCss(styles({ frame }), '.s', 'editor', true))
      .toContain(`.s .mu-code-block{border:2px dotted ${DARK_CODE_FRAME_COLOR} !important}`)
    // A chosen colour is kept, only lightened.
    expect(blockStylesCss(styles({ frame: { ...frame, color: '#e64340' } }), '.s', 'editor', true))
      .toContain('border:2px dotted color-mix(in srgb, #e64340 65%, white) !important')
  })

  it('offers black for lines only, and accepts it as a colour', () => {
    expect(LINE_COLORS[0]).toEqual({ name: 'black', value: '#000000' })
    expect(LINE_COLORS.slice(1)).toEqual(TEXT_COLORS)
    expect(TEXT_COLORS.some(({ value }) => value === '#000000')).toBe(false)
    const styles = normalizeBlockStyles({ headingRuleColor: '#000000', frameColor: '#000000' })
    expect(styles.headingRule.color).toBe('#000000')
    expect(styles.frame.color).toBe('#000000')
    expect(normalizeBlockStyles({ frameColor: '#000001' }).frame.color).toBe('')
  })

  it('shows black as the theme text colour on a dark editor, and as black elsewhere', () => {
    const rule = { style: 'solid' as const, width: 1, color: '#000000', levels: [1] }
    expect(blockStylesCss(styles({ headingRule: rule }), '.s', 'editor', true)).toContain('border-bottom:1px solid var(--editor-color, #e6e6e6)')
    expect(blockStylesCss(styles({ headingRule: rule }), '.s', 'editor')).toContain('border-bottom:1px solid #000000')
    // Exports are printed on white paper, whatever the editor theme.
    expect(blockStylesCss(styles({ headingRule: rule }), '.s', 'export', true)).toContain('border-bottom:1px solid #000000')
  })

  it('draws the table cell borders when tables are targeted', () => {
    const frame = { style: 'dashed' as const, width: 2, color: '', targets: ['table' as const] }
    const editor = blockStylesCss(styles({ frame }), '.s', 'editor')
    const line = '2px dashed var(--table-border-color, #e5e5e5)'
    // Right and bottom edges per cell, top and left on the first row / column: no doubled lines.
    expect(editor).toContain(`.s :where(table.mu-table-inner tr :is(th,td))::before{border:none;border-right:${line};border-bottom:${line}}`)
    expect(editor).toContain(`.s :where(table.mu-table-inner tr:first-child :is(th,td))::before{border-top:${line}}`)
    expect(editor).toContain(`.s :where(table.mu-table-inner tr :is(th,td):first-child)::before{border-left:${line}}`)
    expect(editor).toContain('.s table.mu-table-inner td.mu-table-cell-border-top::before{border-top:2px dashed var(--theme-color)}')
    expect(blockStylesCss(styles({ frame: { ...frame, color: '#e64340' } }), '.s', 'export'))
      .toContain('.s table :is(th,td){border:2px dashed #e64340}')
    expect(blockStylesCss(styles({ frame }), '.s', 'export')).toContain('.s table :is(th,td){border:2px dashed #d0d7de}')
    // "none" hides the lines; in the editor the selection outline can still recolour them.
    expect(blockStylesCss(styles({ frame: { ...frame, style: 'none' } }), '.s', 'editor')).toContain('::before{border-color:transparent}')
    expect(blockStylesCss(styles({ frame: { ...frame, style: 'none' } }), '.s', 'export')).toContain('.s table :is(th,td){border:none}')
    // Not targeted: the cells keep the theme's borders.
    expect(blockStylesCss(styles({ frame: { ...frame, targets: ['code'] } }), '.s', 'editor')).not.toContain('table')
    expect(normalizeBlockStyles({ frameTargets: ['table', 'code'] }).frame.targets).toEqual(['code', 'table'])
  })

  it('removes the frames with "none"', () => {
    const editor = blockStylesCss(styles({ frame: { style: 'none' } }), '.s', 'editor')
    expect(editor).toContain('.s blockquote::before{display:none}')
    expect(editor).toContain('.s .mu-github-alert{border-left:none}')
    expect(editor).toContain('.s .mu-code-block{border:none !important}')
  })

  it('places tables', () => {
    expect(blockStylesCss(styles({ tableAlign: 'center' }), '.s', 'editor')).toBe('.s table.mu-table-inner{margin-left:auto;margin-right:auto}')
    expect(blockStylesCss(styles({ tableAlign: 'right' }), '.s', 'export')).toBe('.s table{margin-left:auto;margin-right:0}')
  })
})
