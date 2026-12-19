// Word and OpenDocument exports through pandoc look like the editor: the text,
// heading and code fonts, the heading colours, the rule under headings, the
// frames of quotes, alerts and code and the table position chosen in
// Preferences, A4 pages, bordered tables and
// column widths that follow their content. Pandoc's own defaults give Letter
// pages, theme fonts, borderless tables and evenly split columns.
//
// The styling lives in a reference document generated from pandoc's default
// one (`--print-default-data-file`), Lua filters that size table columns and
// keep text colours, and a pass over the written file: it gives the colour
// styles their colours and, for ODT, frames the table cells pandoc writes with
// `fo:border="none"` into the document itself, where no reference document
// can reach them.

import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate'
import {
  AUTO_LINE_COLOR,
  DEFAULT_BLOCK_STYLES,
  drawnWidth,
  isDrawn,
  type BlockStyles,
  type FrameTarget,
  type LineSettings,
  type TableAlign
} from 'common/blockStyles'

export type StyledPandocTarget = 'docx' | 'odt'

/** One font name per role; an empty name leaves pandoc's default for that role. */
export interface PandocFonts {
  text: string
  heading: string
  code: string
}

/**
 * Heading colours per level, index 0 = h1: '#rrggbb', or '' to keep the
 * reference document's own colour (text) or no shading (background).
 */
export interface PandocHeadingColors {
  colors: string[]
  backgrounds: string[]
}

export const isStyledPandocTarget = (target: string): target is StyledPandocTarget =>
  target === 'docx' || target === 'odt'

/**
 * The first family of a CSS font stack such as `"EB Garamond", "Century Gothic", serif`
 * that the system has, or the first family when none is known to be installed. Word
 * and LibreOffice take a single font name, not a fallback list.
 */
export const pickFontFamily = (stack: string, installed?: ReadonlySet<string>): string => {
  const families = splitFontStack(stack)
  if (families.length === 0) return ''
  if (installed && installed.size > 0) {
    const found = families.find((family) => installed.has(family.toLowerCase()))
    if (found) return found
  }
  return families[0]
}

const GENERIC_FAMILIES = new Set([
  'serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui',
  'ui-serif', 'ui-sans-serif', 'ui-monospace', 'ui-rounded', 'emoji', 'math', 'fangsong'
])

/** Named families of a CSS font stack, unquoted; generic keywords name no font. */
export const splitFontStack = (stack: string): string[] => {
  const families: string[] = []
  let family = ''
  let quote = ''
  let escaped = false
  const push = (): void => {
    const name = family.trim()
    if (name && !GENERIC_FAMILIES.has(name.toLowerCase())) families.push(name)
    family = ''
  }
  for (const char of stack) {
    if (escaped) {
      family += char
      escaped = false
    } else if (char === '\\') {
      escaped = true
    } else if (quote) {
      if (char === quote) quote = ''
      else family += char
    } else if (char === '"' || char === "'") {
      quote = char
    } else if (char === ',') {
      push()
    } else {
      family += char
    }
  }
  push()
  return families
}

// A style element with content. Self-closing ones (pandoc's ODT "Standard" is
// `<style:style … />`) must not open a match, or it would run on into the next
// style's body under the wrong name.
const DOCX_STYLE_BLOCK = /<w:style\b[^>]*?(?<!\/)>[\s\S]*?<\/w:style>/g
const ODT_STYLE_BLOCK = /<style:style\b[^>]*?(?<!\/)>[\s\S]*?<\/style:style>/g

const escapeXmlAttr = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')

// A4 with 2 cm margins, in twentieths of a point (Word) and centimetres (ODF).
const A4_TWIPS = { width: 11906, height: 16838, margin: 1134, headerFooter: 567 }
const A4_CM = { width: '21cm', height: '29.7cm', margin: '2cm' }
const TABLE_BORDER_COLOR = 'A6A6A6'

// ---------------------------------------------------------------------------
// DOCX
// ---------------------------------------------------------------------------

const docxFonts = (name: string): string => {
  const font = escapeXmlAttr(name)
  return `<w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:eastAsia="${font}" w:cs="${font}" />`
}

/** Replace the run fonts of every `<w:style>` whose id matches `ids`. */
const setDocxStyleFonts = (styles: string, ids: RegExp, fontName: string): string =>
  styles.replace(DOCX_STYLE_BLOCK, (style) => {
    const id = /w:styleId="([^"]*)"/.exec(style)?.[1]
    if (!id || !ids.test(id)) return style
    if (/<w:rFonts\b[^>]*\/>/.test(style)) return style.replace(/<w:rFonts\b[^>]*\/>/, docxFonts(fontName))
    if (/<w:rPr>/.test(style)) return style.replace('<w:rPr>', `<w:rPr>${docxFonts(fontName)}`)
    return style.replace('</w:style>', `<w:rPr>${docxFonts(fontName)}</w:rPr></w:style>`)
  })

const DOCX_TABLE_BORDERS =
  '<w:tblBorders>' +
  ['top', 'left', 'bottom', 'right', 'insideH', 'insideV']
    .map((edge) => `<w:${edge} w:val="single" w:sz="4" w:space="0" w:color="${TABLE_BORDER_COLOR}" />`)
    .join('') +
  '</w:tblBorders>'

/** Borders and a little vertical cell padding on the "Table" style pandoc applies to every table. */
const addDocxTableBorders = (styles: string): string =>
  styles.replace(/<w:style\b[^>]*w:styleId="Table"[^>]*>[\s\S]*?<\/w:style>/, (style) => {
    if (style.includes('<w:tblBorders>')) return style
    // The first <w:tblPr> is the whole table's; later ones belong to conditional formats.
    return style.replace(/<w:tblPr>([\s\S]*?)<\/w:tblPr>/, (_match, body: string) => {
      // The schema orders tblBorders before shd, tblLayout, tblCellMar and tblLook.
      const anchor = /<w:(shd|tblLayout|tblCellMar|tblLook)\b/.exec(body)
      let next = anchor
        ? body.slice(0, anchor.index) + DOCX_TABLE_BORDERS + body.slice(anchor.index)
        : body + DOCX_TABLE_BORDERS
      next = next.replace(
        /(<w:tblCellMar>[\s\S]*?)<w:top w:w="0" w:type="dxa"\s*\/>([\s\S]*?)<w:bottom w:w="0" w:type="dxa"\s*\/>/,
        '$1<w:top w:w="57" w:type="dxa" />$2<w:bottom w:w="57" w:type="dxa" />'
      )
      return `<w:tblPr>${next}</w:tblPr>`
    })
  })

export const styleDocxStyles = (styles: string, fonts: PandocFonts): string => {
  let next = styles
  if (fonts.text) {
    next = next.replace(/<w:rPrDefault>\s*<w:rPr>([\s\S]*?)<\/w:rPr>/, (_match, body: string) => {
      const withFonts = /<w:rFonts\b[^>]*\/>/.test(body)
        ? body.replace(/<w:rFonts\b[^>]*\/>/, docxFonts(fonts.text))
        : docxFonts(fonts.text) + body
      return `<w:rPrDefault><w:rPr>${withFonts}</w:rPr>`
    })
  }
  const headingFont = fonts.heading || fonts.text
  if (headingFont) {
    next = setDocxStyleFonts(next, /^(Heading[1-9]|Title|Subtitle)$/, headingFont)
  }
  if (fonts.code) {
    next = setDocxStyleFonts(next, /^(VerbatimChar|SourceCode)$/, fonts.code)
  }
  return addDocxTableBorders(next)
}

const DOCX_A4_SECTION =
  `<w:sectPr><w:pgSz w:w="${A4_TWIPS.width}" w:h="${A4_TWIPS.height}" />` +
  `<w:pgMar w:top="${A4_TWIPS.margin}" w:right="${A4_TWIPS.margin}" w:bottom="${A4_TWIPS.margin}" ` +
  `w:left="${A4_TWIPS.margin}" w:header="${A4_TWIPS.headerFooter}" w:footer="${A4_TWIPS.headerFooter}" w:gutter="0" />` +
  '</w:sectPr>'

/** Pandoc copies the reference body's first section properties, so that one becomes A4. */
export const setDocxA4 = (document: string): string => {
  if (/<w:sectPr\s*\/>/.test(document)) return document.replace(/<w:sectPr\s*\/>/, DOCX_A4_SECTION)
  if (/<w:sectPr\b[\s\S]*?<\/w:sectPr>/.test(document)) {
    return document.replace(/<w:sectPr\b[\s\S]*?<\/w:sectPr>/, DOCX_A4_SECTION)
  }
  return document.replace('</w:body>', `${DOCX_A4_SECTION}</w:body>`)
}

// ---------------------------------------------------------------------------
// ODT
// ---------------------------------------------------------------------------

/** Sets `style:font-name` on the first text-properties of a style block. */
const setOdtFontName = (block: string, fontName: string): string => {
  const font = escapeXmlAttr(fontName)
  if (/style:font-name="[^"]*"/.test(block)) return block.replace(/style:font-name="[^"]*"/, `style:font-name="${font}"`)
  if (/<style:text-properties\b/.test(block)) {
    return block.replace(/<style:text-properties\b/, `<style:text-properties style:font-name="${font}"`)
  }
  return block.replace(/<\/style:(style|default-style)>$/, `<style:text-properties style:font-name="${font}" /></style:$1>`)
}

const setOdtStyleFonts = (styles: string, names: RegExp, fontName: string): string =>
  styles.replace(ODT_STYLE_BLOCK, (style) => {
    const name = /style:name="([^"]*)"/.exec(style)?.[1]
    return name && names.test(name) ? setOdtFontName(style, fontName) : style
  })

const addOdtFontFaces = (styles: string, fontNames: string[]): string => {
  const missing = [...new Set(fontNames.filter(Boolean))].filter(
    (name) => !styles.includes(`style:name="${escapeXmlAttr(name)}"`)
  )
  if (missing.length === 0) return styles
  const faces = missing
    .map((name) => {
      const font = escapeXmlAttr(name)
      return `<style:font-face style:name="${font}" svg:font-family="&apos;${font}&apos;" />`
    })
    .join('')
  if (styles.includes('</office:font-face-decls>')) return styles.replace('</office:font-face-decls>', `${faces}</office:font-face-decls>`)
  return styles.replace(/(<office:document-styles\b[^>]*>)/, `$1<office:font-face-decls>${faces}</office:font-face-decls>`)
}

const setOdtA4 = (styles: string): string =>
  styles.replace(/<style:page-layout-properties\b[^>]*>/g, (tag) => {
    let next = tag
      .replace(/fo:page-width="[^"]*"/, `fo:page-width="${A4_CM.width}"`)
      .replace(/fo:page-height="[^"]*"/, `fo:page-height="${A4_CM.height}"`)
    for (const side of ['top', 'bottom', 'left', 'right']) {
      next = next.replace(new RegExp(`fo:margin-${side}="[^"]*"`), `fo:margin-${side}="${A4_CM.margin}"`)
    }
    return next
  })

export const styleOdtStyles = (styles: string, fonts: PandocFonts): string => {
  const headingFont = fonts.heading || fonts.text
  let next = addOdtFontFaces(styles, [fonts.text, headingFont, fonts.code])
  if (fonts.text) {
    next = next.replace(/<style:default-style style:family="paragraph">[\s\S]*?<\/style:default-style>/, (block) =>
      setOdtFontName(block, fonts.text)
    )
  }
  if (headingFont) next = setOdtStyleFonts(next, /^(Heading|Title|Subtitle)$/, headingFont)
  if (fonts.code) next = setOdtStyleFonts(next, /^(Preformatted_20_Text|Source_20_Text|Source_Text)$/, fonts.code)
  return setOdtA4(next)
}

const ODT_TABLE_BORDER = `0.5pt solid #${TABLE_BORDER_COLOR.toLowerCase()}`

/**
 * Pandoc writes its two table-cell styles borderless into content.xml; give
 * them a frame: `border` (an ODF `fo:border` value, 'none' included) or a thin grey line.
 */
export const addOdtTableBorders = (content: string, border = ODT_TABLE_BORDER): string =>
  content.replace(
    /(<style:style style:name="Table(?:Header)?RowCell" style:family="table-cell">\s*<style:table-cell-properties\b[^>]*?)\s*fo:border="none"/g,
    `$1 fo:border="${border}" fo:padding="0.1cm"`
  )

// ---------------------------------------------------------------------------
// Archives
// ---------------------------------------------------------------------------

/**
 * Rewrites the named XML entries of a zip-based document. ODF requires its
 * `mimetype` entry first and uncompressed; `zipSync` keeps insertion order.
 */
export const rewriteZipEntries = (
  archive: Uint8Array,
  edits: Record<string, (xml: string) => string>
): Uint8Array => {
  const entries = unzipSync(archive)
  const output: Zippable = {}
  for (const [name, data] of Object.entries(entries)) {
    const edit = edits[name]
    const bytes = edit ? strToU8(edit(strFromU8(data))) : data
    output[name] = name === 'mimetype' ? [bytes, { level: 0 }] : bytes
  }
  return zipSync(output, { level: 6 })
}


// ---------------------------------------------------------------------------
// Heading colours
// ---------------------------------------------------------------------------

/** `#3370FF` → `3370FF`; '' for anything that is not a 6-digit hex colour. */
const hexDigits = (color: string | undefined): string =>
  typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color) ? color.slice(1).toUpperCase() : ''

/** The levels (1–6) with a colour or a background, with their hex digits. */
const headingColorLevels = (headings: PandocHeadingColors | undefined) =>
  [1, 2, 3, 4, 5, 6]
    .map((level) => ({
      level,
      color: hexDigits(headings?.colors?.[level - 1]),
      background: hexDigits(headings?.backgrounds?.[level - 1])
    }))
    .filter(({ color, background }) => color || background)

/** Inserts `element` into an OOXML property list before the first of `later`, else at its end. */
const insertOrdered = (body: string, element: string, later: string[]): string => {
  const anchor = new RegExp(`<w:(?:${later.join('|')})\\b`).exec(body)
  return anchor ? body.slice(0, anchor.index) + element + body.slice(anchor.index) : body + element
}

// Elements that follow <w:color> in a run's properties, and <w:shd> in a paragraph's.
const DOCX_AFTER_COLOR = [
  'spacing', 'w', 'kern', 'position', 'sz', 'szCs', 'highlight', 'u', 'effect', 'bdr', 'shd',
  'fitText', 'vertAlign', 'rtl', 'cs', 'em', 'lang', 'eastAsianLayout', 'specVanish', 'oMath'
]
const DOCX_AFTER_PARAGRAPH_SHADING = [
  'tabs', 'suppressAutoHyphens', 'kinsoku', 'wordWrap', 'overflowPunct', 'topLinePunct',
  'autoSpaceDE', 'autoSpaceDN', 'bidi', 'adjustRightInd', 'snapToGrid', 'spacing', 'ind',
  'contextualSpacing', 'mirrorIndents', 'suppressOverlap', 'jc', 'textDirection',
  'textAlignment', 'textboxTightWrap', 'outlineLvl', 'divId', 'cnfStyle', 'rPr'
]

/** Colours the paragraph styles Heading1–Heading6: the text, and a shaded band behind the heading. */
export const setDocxHeadingColors = (styles: string, headings: PandocHeadingColors | undefined): string => {
  const levels = headingColorLevels(headings)
  if (levels.length === 0) return styles
  return styles.replace(DOCX_STYLE_BLOCK, (style) => {
    const id = /w:styleId="Heading([1-6])"/.exec(style)?.[1]
    if (!id || !/w:type="paragraph"/.test(style)) return style
    const entry = levels.find(({ level }) => level === Number(id))
    if (!entry) return style
    let next = style
    if (entry.background) {
      const shading = `<w:shd w:val="clear" w:color="auto" w:fill="${entry.background}" />`
      if (/<w:pPr>[\s\S]*?<\/w:pPr>/.test(next)) {
        next = next.replace(/<w:pPr>([\s\S]*?)<\/w:pPr>/, (_match, body: string) =>
          `<w:pPr>${insertOrdered(body.replace(/<w:shd\b[^>]*\/>/g, ''), shading, DOCX_AFTER_PARAGRAPH_SHADING)}</w:pPr>`
        )
      } else {
        const anchor = next.search(/<w:rPr\b|<\/w:style>/)
        next = `${next.slice(0, anchor)}<w:pPr>${shading}</w:pPr>${next.slice(anchor)}`
      }
    }
    if (entry.color) {
      const color = `<w:color w:val="${entry.color}" />`
      if (/<w:rPr>[\s\S]*?<\/w:rPr>/.test(next)) {
        next = next.replace(/<w:rPr>([\s\S]*?)<\/w:rPr>/, (_match, body: string) =>
          `<w:rPr>${insertOrdered(body.replace(/<w:color\b[^>]*\/>/g, ''), color, DOCX_AFTER_COLOR)}</w:rPr>`
        )
      } else {
        next = next.replace('</w:style>', `<w:rPr>${color}</w:rPr></w:style>`)
      }
    }
    return next
  })
}

/** Sets (or replaces) the attribute `name` on the first `<element ...>` of `block`, adding the element if missing. */
const setOdtProperty = (
  block: string,
  element: 'style:paragraph-properties' | 'style:text-properties',
  name: string,
  value: string
): string => {
  const tag = new RegExp(`<${element}\\b[^>]*?(/?)>`)
  const found = tag.exec(block)
  if (found) {
    const current = found[0]
    const attribute = new RegExp(`\\s${name}="[^"]*"`)
    const updated = attribute.test(current)
      ? current.replace(attribute, ` ${name}="${value}"`)
      : current.replace(/\s*(\/?)>$/, (_match, slash: string) => ` ${name}="${value}"${slash ? ' /' : ''}>`)
    return block.replace(current, updated)
  }
  const created = `<${element} ${name}="${value}" />`
  // ODF orders paragraph-properties before text-properties.
  if (element === 'style:paragraph-properties') {
    return block.replace(/(<style:style\b[^>]*>)/, `$1${created}`)
  }
  return block.replace(/<\/style:style>$/, `${created}</style:style>`)
}

/** Adds the Heading_20_N styles a reference document lacks, empty and based on "Heading". */
const ensureOdtHeadingStyles = (styles: string, levels: number[]): string =>
  appendOdtStyles(
    styles,
    levels
      .filter((level) => !styles.includes(`style:name="Heading_20_${level}"`))
      .map((level) =>
        `<style:style style:name="Heading_20_${level}" style:display-name="Heading ${level}" ` +
        'style:family="paragraph" style:parent-style-name="Heading" style:next-style-name="Text_20_body" ' +
        `style:default-outline-level="${level}" style:class="text"></style:style>`
      )
      .join('')
  )

/** Colours the paragraph styles Heading_20_1–6: the text, and a background band with a little padding. */
export const setOdtHeadingColors = (styles: string, headings: PandocHeadingColors | undefined): string => {
  const levels = headingColorLevels(headings)
  if (levels.length === 0) return styles
  return ensureOdtHeadingStyles(styles, levels.map(({ level }) => level)).replace(ODT_STYLE_BLOCK, (style) => {
    const id = /style:name="Heading_20_([1-6])"/.exec(style)?.[1]
    const entry = id ? levels.find(({ level }) => level === Number(id)) : undefined
    if (!entry) return style
    let block = style
    if (entry.background) {
      block = setOdtProperty(block, 'style:paragraph-properties', 'fo:background-color', `#${entry.background.toLowerCase()}`)
      block = setOdtProperty(block, 'style:paragraph-properties', 'fo:padding', '0.1cm')
    }
    if (entry.color) block = setOdtProperty(block, 'style:text-properties', 'fo:color', `#${entry.color.toLowerCase()}`)
    return block
  })
}

const appendOdtStyles = (styles: string, definitions: string): string => {
  if (!definitions) return styles
  return styles.includes('</office:styles>')
    ? styles.replace('</office:styles>', `${definitions}</office:styles>`)
    : styles.replace('</office:document-styles>', `<office:styles>${definitions}</office:styles></office:document-styles>`)
}

// ---------------------------------------------------------------------------
// Heading rule, frames, alerts and table position
// ---------------------------------------------------------------------------

/** GitHub's alert colours, as the editor and the PDF export show them. */
export const ALERT_KINDS = [
  { kind: 'Note', color: '0969DA' },
  { kind: 'Tip', color: '1A7F37' },
  { kind: 'Important', color: '8250DF' },
  { kind: 'Warning', color: '9A6700' },
  { kind: 'Caution', color: 'D1242F' }
] as const

/** Hex digits of a rule: the chosen palette colour, else `fallback`. */
const lineHex = (line: LineSettings, fallback: string): string => hexDigits(line.color) || fallback
const AUTO_HEX = AUTO_LINE_COLOR.slice(1).toUpperCase()

const DOCX_BORDER_VAL = { solid: 'single', dashed: 'dashed', dotted: 'dotted', double: 'double' } as const

/** One `<w:pBdr>` edge; widths are CSS pixels, Word counts eighths of a point (1px = 0.75pt). */
const docxEdge = (edge: string, line: LineSettings, hex: string, space: number): string => {
  if (!isDrawn(line.style)) return ''
  const size = Math.round(drawnWidth(line) * 6)
  return `<w:${edge} w:val="${DOCX_BORDER_VAL[line.style]}" w:sz="${size}" w:space="${space}" w:color="${hex}" />`
}

const DOCX_EDGE_ORDER = ['top', 'left', 'bottom', 'right', 'between', 'bar']
const DOCX_AFTER_PARAGRAPH_BORDERS = ['shd', ...DOCX_AFTER_PARAGRAPH_SHADING]

/** Replaces the paragraph borders of a DOCX style (an empty `edges` removes them). */
const setDocxStyleBorders = (style: string, edges: string): string => {
  const ordered = edges
    ? `<w:pBdr>${DOCX_EDGE_ORDER.map((edge) => new RegExp(`<w:${edge}\\b[^>]*/>`).exec(edges)?.[0] ?? '').join('')}</w:pBdr>`
    : ''
  if (/<w:pPr>[\s\S]*?<\/w:pPr>/.test(style)) {
    return style.replace(/<w:pPr>([\s\S]*?)<\/w:pPr>/, (_match, body: string) => {
      const rest = body.replace(/<w:pBdr>[\s\S]*?<\/w:pBdr>|<w:pBdr\s*\/>/g, '')
      return `<w:pPr>${ordered ? insertOrdered(rest, ordered, DOCX_AFTER_PARAGRAPH_BORDERS) : rest}</w:pPr>`
    })
  }
  if (!ordered) return style
  const anchor = style.search(/<w:rPr\b|<\/w:style>/)
  return `${style.slice(0, anchor)}<w:pPr>${ordered}</w:pPr>${style.slice(anchor)}`
}

const docxParagraphStyle = (id: string, name: string, basedOn: string, body: string): string =>
  `<w:style w:type="paragraph" w:customStyle="1" w:styleId="${id}"><w:name w:val="${name}" />` +
  `<w:basedOn w:val="${basedOn}" /><w:qFormat />${body}</w:style>`

const appendDocxStyles = (styles: string, definitions: string): string =>
  definitions ? styles.replace('</w:styles>', `${definitions}</w:styles>`) : styles

/** The border of an alert: the frame setting when it targets alerts, else a 3px bar in the alert's colour. */
const alertLine = (blocks: BlockStyles): LineSettings | null => {
  const { frame } = blocks
  if (!frame.targets.includes('alert') || frame.style === 'theme') return { style: 'solid', width: 3, color: '' }
  return isDrawn(frame.style) ? frame : null
}

/**
 * The DOCX paragraph styles: a rule under the chosen heading levels, the frame
 * of quotes ("Block Text") and code ("Source Code"), and one style per alert
 * kind ("Alert Note"…), which `ALERTS_LUA` assigns.
 */
export const setDocxBlockStyles = (styles: string, blocks: BlockStyles): string => {
  const { headingRule: rule, frame } = blocks
  const framed = (target: FrameTarget): boolean => frame.style !== 'theme' && frame.targets.includes(target)
  let next = styles.replace(DOCX_STYLE_BLOCK, (style) => {
    if (!/w:type="paragraph"/.test(style)) return style
    const heading = /w:styleId="Heading([1-6])"/.exec(style)?.[1]
    if (heading && rule.style !== 'theme') {
      const drawn = rule.levels.includes(Number(heading))
      return setDocxStyleBorders(style, drawn ? docxEdge('bottom', rule, lineHex(rule, AUTO_HEX), 1) : '')
    }
    if (/w:styleId="BlockText"/.test(style) && framed('blockquote')) {
      return setDocxStyleBorders(style, docxEdge('left', frame, lineHex(frame, AUTO_HEX), 8))
    }
    if (/w:styleId="SourceCode"/.test(style) && framed('code')) {
      const hex = lineHex(frame, AUTO_HEX)
      return setDocxStyleBorders(style, ['top', 'left', 'bottom', 'right'].map((edge) => docxEdge(edge, frame, hex, 4)).join(''))
    }
    return style
  })
  // pandoc only adds its own "Source Code" style when the reference has none.
  const missing: string[] = []
  if (framed('code') && !next.includes('w:styleId="SourceCode"')) {
    const hex = lineHex(frame, AUTO_HEX)
    const edges = ['top', 'left', 'bottom', 'right'].map((edge) => docxEdge(edge, frame, hex, 4)).join('')
    missing.push(docxParagraphStyle('SourceCode', 'Source Code', 'Normal',
      `<w:link w:val="VerbatimChar" /><w:pPr><w:wordWrap w:val="off" />${edges ? `<w:pBdr>${edges}</w:pBdr>` : ''}</w:pPr>`))
  }
  const alert = alertLine(blocks)
  for (const { kind, color } of ALERT_KINDS) {
    if (next.includes(`w:styleId="Alert${kind}"`)) continue
    const bar = alert ? `<w:pBdr>${docxEdge('left', alert, lineHex(alert, color), 8)}</w:pBdr>` : ''
    missing.push(docxParagraphStyle(`Alert${kind}`, `Alert ${kind}`, 'BodyText',
      `<w:pPr>${bar}<w:ind w:left="240" /></w:pPr>`))
  }
  next = appendDocxStyles(next, missing.join(''))
  const cells = tableFrame(blocks)
  return cells ? setDocxTableBorders(next, cells) : next
}

/** The frame line of table cells, when tables are among the frame's targets. */
export const tableFrame = (blocks: BlockStyles): LineSettings | null =>
  blocks.frame.style !== 'theme' && blocks.frame.targets.includes('table') ? blocks.frame : null

const DOCX_TABLE_EDGES = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV']

/**
 * Redraws the borders `addDocxTableBorders` gave the "Table" style with the
 * frame line: outer edges and the lines between cells, and the line pandoc's
 * first-row format draws under the header. 'none' removes them.
 */
const setDocxTableBorders = (styles: string, line: LineSettings): string =>
  styles.replace(/<w:style\b[^>]*w:styleId="Table"[^>]*>[\s\S]*?<\/w:style>/, (style) => {
    const hex = lineHex(line, TABLE_BORDER_COLOR)
    const edge = (name: string): string => (isDrawn(line.style) ? docxEdge(name, line, hex, 0) : `<w:${name} w:val="nil" />`)
    return style
      .replace(/<w:tblBorders>[\s\S]*?<\/w:tblBorders>/, `<w:tblBorders>${DOCX_TABLE_EDGES.map(edge).join('')}</w:tblBorders>`)
      .replace(/(<w:tblStylePr w:type="firstRow">[\s\S]*?<w:tcBorders>[\s\S]*?)<w:bottom\b[^>]*\/>/, `$1${edge('bottom')}`)
  })

/** The `fo:border` of ODT table cells drawn with the frame line. */
const odtTableBorder = (line: LineSettings): string =>
  isDrawn(line.style) ? ODT_BORDER(line, lineHex(line, TABLE_BORDER_COLOR)) : 'none'

const ODT_BORDER = (line: LineSettings, hex: string): string =>
  `${(drawnWidth(line) * 0.75).toFixed(2).replace(/\.?0+$/, '')}pt ${line.style} #${hex.toLowerCase()}`


/** Removes the border and padding attributes a paragraph style may carry. */
const clearOdtBorders = (block: string): string =>
  block.replace(/<style:paragraph-properties\b[^>]*?\/?>/, (tag) =>
    tag.replace(/\s(?:fo:border(?:-(?:top|bottom|left|right))?|fo:padding(?:-(?:top|bottom|left|right))?)="[^"]*"/g, '')
  )

/** The ODT counterpart of `setDocxBlockStyles` ("Quotations", "Preformatted Text", "Alert Note"…). */
export const setOdtBlockStyles = (styles: string, blocks: BlockStyles): string => {
  const { headingRule: rule, frame } = blocks
  const framed = (target: FrameTarget): boolean => frame.style !== 'theme' && frame.targets.includes(target)
  let next = rule.style !== 'theme' ? ensureOdtHeadingStyles(styles, [1, 2, 3, 4, 5, 6]) : styles
  next = next.replace(ODT_STYLE_BLOCK, (style) => {
    const heading = /style:name="Heading_20_([1-6])"/.exec(style)?.[1]
    if (heading && rule.style !== 'theme') {
      let block = clearOdtBorders(style)
      if (isDrawn(rule.style) && rule.levels.includes(Number(heading))) {
        block = setOdtProperty(block, 'style:paragraph-properties', 'fo:border-bottom', ODT_BORDER(rule, lineHex(rule, AUTO_HEX)))
        block = setOdtProperty(block, 'style:paragraph-properties', 'fo:padding-bottom', '0.1cm')
      }
      return block
    }
    if (/style:name="Quotations"/.test(style) && framed('blockquote')) {
      let block = clearOdtBorders(style)
      if (isDrawn(frame.style)) {
        block = setOdtProperty(block, 'style:paragraph-properties', 'fo:border-left', ODT_BORDER(frame, lineHex(frame, AUTO_HEX)))
        block = setOdtProperty(block, 'style:paragraph-properties', 'fo:padding-left', '0.3cm')
      }
      return block
    }
    if (/style:name="Preformatted_20_Text"/.test(style) && framed('code')) {
      let block = clearOdtBorders(style)
      if (isDrawn(frame.style)) {
        block = setOdtProperty(block, 'style:paragraph-properties', 'fo:border', ODT_BORDER(frame, lineHex(frame, AUTO_HEX)))
        block = setOdtProperty(block, 'style:paragraph-properties', 'fo:padding', '0.15cm')
      }
      return block
    }
    return style
  })
  const alert = alertLine(blocks)
  const definitions = ALERT_KINDS
    .filter(({ kind }) => !next.includes(`style:name="Alert_20_${kind}"`))
    .map(({ kind, color }) => {
      const bar = alert ? ` fo:border-left="${ODT_BORDER(alert, lineHex(alert, color))}" fo:padding-left="0.3cm"` : ''
      return (
        `<style:style style:name="Alert_20_${kind}" style:display-name="Alert ${kind}" style:family="paragraph" ` +
        'style:parent-style-name="Text_20_body" style:class="text">' +
        `<style:paragraph-properties fo:margin-left="0.4cm"${bar} /></style:style>`
      )
    })
    .join('')
  return appendOdtStyles(next, definitions)
}

/** Places every table of a written DOCX (its `<w:tblPr>`, where pandoc writes no `<w:jc>`). */
export const setDocxTableAlign = (document: string, align: TableAlign): string =>
  document.replace(/<w:tblPr>([\s\S]*?)<\/w:tblPr>/g, (_match, body: string) => {
    const rest = body.replace(/<w:jc\b[^>]*\/>/g, '')
    if (align === 'left') return `<w:tblPr>${rest}</w:tblPr>`
    // The schema orders jc after tblW and before the spacing, indent, borders and look.
    const jc = `<w:jc w:val="${align}" />`
    return `<w:tblPr>${insertOrdered(rest, jc, ['tblCellSpacing', 'tblInd', 'tblBorders', 'shd', 'tblLayout', 'tblCellMar', 'tblLook', 'tblCaption', 'tblDescription'])}</w:tblPr>`
  })

/** Places every table of a written ODT; pandoc centres them all. */
export const setOdtTableAlign = (content: string, align: TableAlign): string =>
  content.replace(
    /(<style:style\b[^>]*style:family="table"[^>]*>\s*<style:table-properties\b[^>]*?)\stable:align="[^"]*"/g,
    `$1 table:align="${align}"`
  )

export const ALERTS_LUA = `-- Generated by MarkText: GitHub alerts become the paragraph styles "Alert Note"...
local KINDS = { note = 'Note', tip = 'Tip', important = 'Important', warning = 'Warning', caution = 'Caution' }

function Div(el)
  if el.attributes['custom-style'] then return nil end
  local kind
  for _, class in ipairs(el.classes) do
    if KINDS[class] then kind = KINDS[class] end
  end
  if not kind then return nil end
  local blocks = pandoc.List()
  for _, block in ipairs(el.content) do
    if block.t == 'Div' and block.classes:includes('title') then
      for _, inner in ipairs(block.content) do
        if inner.t == 'Para' or inner.t == 'Plain' then
          blocks:insert(pandoc.Para({ pandoc.Strong(inner.content) }))
        else
          blocks:insert(inner)
        end
      end
    else
      blocks:insert(block)
    end
  end
  return pandoc.Div(blocks, pandoc.Attr('', {}, { { 'custom-style', 'Alert ' .. kind } }))
end
`

export const styleReferenceDocument = (
  target: StyledPandocTarget,
  reference: Uint8Array,
  fonts: PandocFonts,
  headings?: PandocHeadingColors,
  blocks: BlockStyles = DEFAULT_BLOCK_STYLES
): Uint8Array =>
  target === 'docx'
    ? rewriteZipEntries(reference, {
      'word/styles.xml': (xml) => setDocxBlockStyles(setDocxHeadingColors(styleDocxStyles(xml, fonts), headings), blocks),
      'word/document.xml': setDocxA4
    })
    : rewriteZipEntries(reference, {
      'styles.xml': (xml) => setOdtBlockStyles(setOdtHeadingColors(styleOdtStyles(xml, fonts), headings), blocks)
    })

export const finishOdtExport = (odt: Uint8Array): Uint8Array =>
  rewriteZipEntries(odt, { 'content.xml': addOdtTableBorders })

// ---------------------------------------------------------------------------
// Table column widths
// ---------------------------------------------------------------------------

/** `pandoc 3.1.3` → [3, 1, 3]; `null` when the banner has no version. */
export const parsePandocVersion = (banner: string): number[] | null => {
  const match = /pandoc(?:\.exe)?\s+(\d+(?:\.\d+)*)/i.exec(banner)
  return match ? match[1].split('.').map(Number) : null
}

const atLeast = (version: number[], minimum: number[]): boolean => {
  for (let i = 0; i < minimum.length; i++) {
    const part = version[i] ?? 0
    if (part !== minimum[i]) return part > minimum[i]
  }
  return true
}

/** The filter reads `Table.colspecs`, `head`, `bodies` and `foot`, introduced in pandoc 2.10. */
export const supportsTableWidthFilter = (version: number[] | null): boolean =>
  version !== null && atLeast(version, [2, 10])

/**
 * Sizes every table's columns the way a browser's automatic layout does, in
 * characters over a line of `LINE`: content that fits keeps its natural width
 * (a small table stays small), otherwise each column gets its longest word
 * plus a share of the rest proportional to how much more its text needs.
 * Pandoc otherwise splits GFM tables into equal columns.
 */
export const TABLE_WIDTHS_LUA = `-- Generated by MarkText: table column widths from their content.
-- About 75 average characters fill an A4 line of body text, and each cell adds
-- its margins: with 90 and 2, short headers ("Nom", "Valeur") broke mid-word.
local LINE = 75
local PAD = 4
local function len(s) return utf8.len(s) or #s end
function Table(tbl)
  local n = #tbl.colspecs
  if n == 0 then return nil end
  local maxw, minw = {}, {}
  for i = 1, n do maxw[i] = 1; minw[i] = 1 end
  local function scan(rows)
    for _, row in ipairs(rows) do
      local col = 1
      for _, cell in ipairs(row.cells) do
        local span = cell.col_span or 1
        if span == 1 and col <= n then
          local text = pandoc.utils.stringify(cell.contents)
          maxw[col] = math.max(maxw[col], len(text))
          for word in text:gmatch('%S+') do minw[col] = math.max(minw[col], len(word)) end
        end
        col = col + span
      end
    end
  end
  scan(tbl.head.rows)
  for _, body in ipairs(tbl.bodies) do scan(body.head); scan(body.body) end
  scan(tbl.foot.rows)
  local smin, smax = 0, 0
  for i = 1, n do
    minw[i] = minw[i] + PAD; maxw[i] = maxw[i] + PAD
    smin = smin + minw[i]; smax = smax + maxw[i]
  end
  local w = {}
  if smax <= LINE then
    for i = 1, n do w[i] = maxw[i] end
  elseif smin >= LINE then
    for i = 1, n do w[i] = minw[i] * LINE / smin end
  else
    local extra, spread = LINE - smin, smax - smin
    for i = 1, n do w[i] = minw[i] + extra * (maxw[i] - minw[i]) / spread end
  end
  for i = 1, n do tbl.colspecs[i] = { tbl.colspecs[i][1], w[i] / LINE } end
  return tbl
end
`

// ---------------------------------------------------------------------------
// Text and background colours
// ---------------------------------------------------------------------------
//
// The editor colours text with `<span style="color:…;background-color:…">`.
// Word and LibreOffice ignore CSS, so the filter below turns each coloured span
// into a character style named after its colours ("MT Color 3370FF
// Background FFF3C4"); pandoc creates the style empty and `addDocxColorStyles` /
// `addOdtColorStyles` give it the colours once the file is written. The gfm
// reader leaves spans as raw HTML tags, the markdown reader as native spans:
// the filter handles both.

/** A heading coloured by an older editor build: the span wraps the `#` marker, which hides the heading from pandoc. */
const WRAPPED_HEADING = /^( {0,3})(<span\s+style="[^"]*">)(#{1,6})[ \t]+(.*<\/span>)[ \t]*$/
const FENCE = /^ {0,3}(`{3,}|~{3,})/

/** `<span style="color:x"># Title</span>` → `# <span style="color:x">Title</span>`, outside code fences. */
export const repairWrappedHeadings = (markdown: string): string => {
  let fence = ''
  return markdown
    .split('\n')
    .map((line) => {
      const fenceMatch = FENCE.exec(line)
      if (fenceMatch) {
        const marker = fenceMatch[1]
        if (!fence) fence = marker
        else if (marker[0] === fence[0] && marker.length >= fence.length) fence = ''
        return line
      }
      if (fence) return line
      return line.replace(WRAPPED_HEADING, '$1$3 $2$4')
    })
    .join('\n')
}

export const COLOR_SPANS_LUA = `-- Generated by MarkText: coloured spans become named character styles.
local function hex(value)
  if not value then return nil end
  value = value:lower():gsub('%s', '')
  local h = value:match('^#(%x%x%x%x%x%x)$')
  if h then return h:upper() end
  h = value:match('^#(%x%x%x)$')
  if h then return (h:sub(1,1):rep(2) .. h:sub(2,2):rep(2) .. h:sub(3,3):rep(2)):upper() end
  local r, g, b = value:match('^rgba?%((%d+),(%d+),(%d+)')
  if r then return string.format('%02X%02X%02X', math.min(tonumber(r), 255), math.min(tonumber(g), 255), math.min(tonumber(b), 255)) end
  return nil
end

local function style_name(style)
  if not style then return nil end
  local color, background
  for declaration in style:gmatch('[^;]+') do
    local name, value = declaration:match('^%s*([%w-]+)%s*:%s*(.-)%s*$')
    if name then
      name = name:lower()
      if name == 'color' then color = hex(value)
      elseif name == 'background-color' or name == 'background' then background = hex(value) end
    end
  end
  local parts = {}
  if color then parts[#parts + 1] = 'Color ' .. color end
  if background then parts[#parts + 1] = 'Background ' .. background end
  if #parts == 0 then return nil end
  return 'MT ' .. table.concat(parts, ' ')
end

local function styled(inlines, name)
  return pandoc.Span(inlines, pandoc.Attr('', {}, { { 'custom-style', name } }))
end

function Span(el)
  if el.attributes['custom-style'] then return nil end
  local name = style_name(el.attributes.style)
  if not name then return nil end
  el.attributes['custom-style'] = name
  return el
end

function Inlines(inlines)
  local out = pandoc.List()
  local stack = {}
  local function sink()
    return #stack > 0 and stack[#stack].items or out
  end
  for _, el in ipairs(inlines) do
    local text = el.t == 'RawInline' and el.format == 'html' and el.text or nil
    local open = text and text:match('^<span%s+style%s*=%s*"([^"]*)"%s*>$')
    if open then
      stack[#stack + 1] = { open = el, name = style_name(open), items = pandoc.List() }
    elseif text and text:match('^</span%s*>$') and #stack > 0 then
      local frame = table.remove(stack)
      local target = sink()
      if frame.name then
        target:insert(styled(frame.items, frame.name))
      else
        target:insert(frame.open)
        target:extend(frame.items)
        target:insert(el)
      end
    else
      sink():insert(el)
    end
  end
  while #stack > 0 do
    local frame = table.remove(stack)
    local target = sink()
    target:insert(frame.open)
    target:extend(frame.items)
  end
  return out
end
`

/** Colours encoded in a style name written by `COLOR_SPANS_LUA`, or `null` for any other style. */
export const parseColorStyleName = (name: string): { color?: string, background?: string } | null => {
  const match = /^MT(?: Color ([0-9A-F]{6}))?(?: Background ([0-9A-F]{6}))?$/.exec(name)
  if (!match || (!match[1] && !match[2])) return null
  return { color: match[1], background: match[2] }
}

const docxColorRun = ({ color, background }: { color?: string, background?: string }): string =>
  (color ? `<w:color w:val="${color}" />` : '') +
  (background ? `<w:shd w:val="clear" w:color="auto" w:fill="${background}" />` : '')

/** Gives the colour character styles pandoc created empty in a written DOCX their colours. */
export const addDocxColorStyles = (styles: string): string =>
  styles.replace(DOCX_STYLE_BLOCK, (style) => {
    const name = /<w:name w:val="([^"]*)"/.exec(style)?.[1]
    const colors = name ? parseColorStyleName(name) : null
    if (!colors) return style
    const run = docxColorRun(colors)
    let next = style.replace(/<w:color\b[^>]*\/>|<w:shd\b[^>]*\/>/g, '')
    if (/<w:rPr\s*\/>/.test(next)) next = next.replace(/<w:rPr\s*\/>/, `<w:rPr>${run}</w:rPr>`)
    else if (next.includes('</w:rPr>')) next = next.replace('</w:rPr>', `${run}</w:rPr>`)
    else next = next.replace('</w:style>', `<w:rPr>${run}</w:rPr></w:style>`)
    return next
  })

/** ODF encodes a space in a style name as `_20_`. */
const odtDisplayName = (styleName: string): string => styleName.replace(/_20_/g, ' ')

/**
 * Pandoc refers to the colour styles from content.xml without defining them;
 * define each in styles.xml, unless the reference document already does.
 */
export const addOdtColorStyles = (styles: string, content: string): string => {
  const names = new Set<string>()
  for (const match of content.matchAll(/text:style-name="(MT_20_[^"]*)"/g)) names.add(match[1])
  const definitions = [...names]
    .filter((name) => !styles.includes(`style:name="${name}"`))
    .map((name) => {
      const colors = parseColorStyleName(odtDisplayName(name))
      if (!colors) return ''
      const properties =
        (colors.color ? ` fo:color="#${colors.color.toLowerCase()}"` : '') +
        (colors.background ? ` fo:background-color="#${colors.background.toLowerCase()}"` : '')
      return (
        `<style:style style:name="${name}" style:display-name="${odtDisplayName(name)}" style:family="text">` +
        `<style:text-properties${properties} /></style:style>`
      )
    })
    .join('')
  if (!definitions) return styles
  if (styles.includes('</office:styles>')) return styles.replace('</office:styles>', `${definitions}</office:styles>`)
  return styles.replace('</office:document-styles>', `<office:styles>${definitions}</office:styles></office:document-styles>`)
}

/**
 * The pass over a written DOCX/ODT: colour styles always and, for a document
 * built on the generated reference, framed ODT table cells (`tableFrame`
 * when Preferences restyle them) and the table position (`tableAlign`).
 */
export const finishStyledExport = (
  target: StyledPandocTarget,
  archive: Uint8Array,
  options: { tableBorders: boolean, tableAlign?: TableAlign, tableFrame?: LineSettings | null }
): Uint8Array => {
  const { tableAlign, tableFrame: cells } = options
  if (target === 'docx') {
    return rewriteZipEntries(archive, {
      'word/styles.xml': addDocxColorStyles,
      ...(tableAlign ? { 'word/document.xml': (xml: string) => setDocxTableAlign(xml, tableAlign) } : {})
    })
  }
  const content = strFromU8(unzipSync(archive, { filter: (file) => file.name === 'content.xml' })['content.xml'] ?? new Uint8Array())
  const finishContent = (xml: string): string => {
    const framed = options.tableBorders ? addOdtTableBorders(xml, cells ? odtTableBorder(cells) : undefined) : xml
    return tableAlign ? setOdtTableAlign(framed, tableAlign) : framed
  }
  return rewriteZipEntries(archive, {
    'styles.xml': (xml) => addOdtColorStyles(xml, content),
    ...(options.tableBorders || tableAlign ? { 'content.xml': finishContent } : {})
  })
}
