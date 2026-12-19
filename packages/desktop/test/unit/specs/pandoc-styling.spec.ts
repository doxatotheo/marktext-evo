import { execFileSync, spawnSync } from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { afterAll, describe, expect, it } from 'vitest'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { DEFAULT_BLOCK_STYLES, type BlockStyles } from 'common/blockStyles'
import {
  ALERTS_LUA,
  COLOR_SPANS_LUA,
  TABLE_WIDTHS_LUA,
  addDocxColorStyles,
  addOdtColorStyles,
  addOdtTableBorders,
  finishOdtExport,
  finishStyledExport,
  parseColorStyleName,
  parsePandocVersion,
  pickFontFamily,
  repairWrappedHeadings,
  rewriteZipEntries,
  setDocxHeadingColors,
  setOdtHeadingColors,
  setDocxA4,
  setDocxBlockStyles,
  setDocxTableAlign,
  setOdtBlockStyles,
  setOdtTableAlign,
  splitFontStack,
  styleDocxStyles,
  styleOdtStyles,
  styleReferenceDocument,
  supportsTableWidthFilter,
  tableFrame
} from 'main_renderer/utils/pandocStyling'

// Excerpts of pandoc's default reference.docx / reference.odt, as pandoc 3 prints them.
const DOCX_STYLES = `<w:styles>
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:asciiTheme="minorHAnsi" w:eastAsiaTheme="minorHAnsi" w:hAnsiTheme="minorHAnsi" w:cstheme="minorBidi" />
        <w:sz w:val="24" />
      </w:rPr>
    </w:rPrDefault>
  </w:docDefaults>
  <w:style w:type="paragraph" w:styleId="Heading1">
    <w:name w:val="Heading 1" />
    <w:rPr>
      <w:rFonts w:asciiTheme="majorHAnsi" w:eastAsiaTheme="majorEastAsia" w:hAnsiTheme="majorHAnsi" w:cstheme="majorBidi" />
      <w:b />
    </w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="BodyText">
    <w:name w:val="Body Text" />
  </w:style>
  <w:style w:type="table" w:default="1" w:styleId="Table">
    <w:name w:val="Table" />
    <w:tblPr>
      <w:tblInd w:w="0" w:type="dxa" />
      <w:tblCellMar>
        <w:top w:w="0" w:type="dxa" />
        <w:left w:w="108" w:type="dxa" />
        <w:bottom w:w="0" w:type="dxa" />
        <w:right w:w="108" w:type="dxa" />
      </w:tblCellMar>
    </w:tblPr>
    <w:tblStylePr w:type="firstRow">
      <w:tcPr>
        <w:tcBorders>
          <w:bottom w:val="single"/>
        </w:tcBorders>
        <w:vAlign w:val="bottom"/>
      </w:tcPr>
    </w:tblStylePr>
  </w:style>
  <w:style w:type="character" w:customStyle="1" w:styleId="VerbatimChar">
    <w:name w:val="Verbatim Char" />
    <w:rPr>
      <w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" />
    </w:rPr>
  </w:style>
</w:styles>`

const ODT_STYLES = `<office:document-styles xmlns:office="o">
  <office:font-face-decls>
    <style:font-face style:name="Arial" svg:font-family="Arial" />
  </office:font-face-decls>
  <office:styles>
    <style:style style:name="Standard" style:family="paragraph"
    style:class="text" />
    <style:default-style style:family="paragraph">
      <style:text-properties style:use-window-font-color="true" style:font-name="Times New Roman" fo:font-size="12pt" />
    </style:default-style>
    <style:style style:name="Heading" style:family="paragraph">
      <style:text-properties style:font-name="Arial" fo:font-size="14pt" />
    </style:style>
    <style:style style:name="Preformatted_20_Text" style:family="paragraph">
      <style:text-properties style:font-name="Courier New" fo:font-size="10pt" />
    </style:style>
  </office:styles>
  <office:automatic-styles>
    <style:page-layout style:name="Mpm1">
      <style:page-layout-properties fo:page-width="8.5in" fo:page-height="11in" fo:margin-top="1in" fo:margin-bottom="1in" fo:margin-left="1in" fo:margin-right="1in" />
    </style:page-layout>
  </office:automatic-styles>
</office:document-styles>`

const FONTS = { text: 'EB Garamond', heading: 'Open Sans', code: 'DejaVu Sans Mono' }

const docxStyle = (xml: string, id: string): string =>
  new RegExp(`<w:style\\b[^>]*w:styleId="${id}"[\\s\\S]*?</w:style>`).exec(xml)?.[0] ?? ''

describe('font stacks', () => {
  it('splits a CSS stack into unquoted named families', () => {
    expect(splitFontStack('"EB Garamond", \'Century Gothic\', serif, Arial')).toEqual([
      'EB Garamond',
      'Century Gothic',
      'Arial'
    ])
    expect(splitFontStack('')).toEqual([])
  })

  it('picks the first installed family, or the first one when none is known', () => {
    const installed = new Set(['century gothic', 'arial'])
    expect(pickFontFamily('"Open Sans", "Century Gothic"', installed)).toBe('Century Gothic')
    expect(pickFontFamily('"Open Sans", "Century Gothic"', new Set())).toBe('Open Sans')
    expect(pickFontFamily('"Missing"', installed)).toBe('Missing')
    expect(pickFontFamily('', installed)).toBe('')
  })
})

describe('DOCX reference styles', () => {
  const styled = styleDocxStyles(DOCX_STYLES, FONTS)

  it('sets the text, heading and code fonts', () => {
    expect(styled).toMatch(/<w:rPrDefault><w:rPr>\s*<w:rFonts w:ascii="EB Garamond"/)
    expect(docxStyle(styled, 'Heading1')).toContain('w:ascii="Open Sans"')
    expect(docxStyle(styled, 'Heading1')).not.toContain('majorHAnsi')
    expect(docxStyle(styled, 'VerbatimChar')).toContain('w:ascii="DejaVu Sans Mono"')
  })

  it('gives headings the text font when no heading font is chosen', () => {
    const sameFont = styleDocxStyles(DOCX_STYLES, { ...FONTS, heading: '' })
    expect(docxStyle(sameFont, 'Heading1')).toContain('w:ascii="EB Garamond"')
  })

  it('leaves a role alone when its font is empty', () => {
    const untouched = styleDocxStyles(DOCX_STYLES, { text: '', heading: '', code: '' })
    expect(untouched).toContain('w:asciiTheme="minorHAnsi"')
    expect(docxStyle(untouched, 'Heading1')).toContain('majorHAnsi')
    expect(docxStyle(untouched, 'VerbatimChar')).toContain('Consolas')
  })

  it('frames the table style, before its cell margins as the schema orders them', () => {
    const table = docxStyle(styled, 'Table')
    expect(table).toMatch(/<w:tblInd [^>]*\/>\s*<w:tblBorders>.*<w:insideV w:val="single"[^>]*\/><\/w:tblBorders>\s*<w:tblCellMar>/s)
    expect(table).toContain('<w:top w:w="57" w:type="dxa" />')
    // Only the whole-table properties get borders, not the first-row format.
    expect(table.match(/<w:tblBorders>/g)).toHaveLength(1)
    // Styling twice does not add a second frame.
    expect(docxStyle(styleDocxStyles(styled, FONTS), 'Table').match(/<w:tblBorders>/g)).toHaveLength(1)
  })

  it('escapes font names for XML attributes', () => {
    const xml = styleDocxStyles(DOCX_STYLES, { ...FONTS, text: 'A&B "Pro"' })
    expect(xml).toContain('w:ascii="A&amp;B &quot;Pro&quot;"')
  })

  it('replaces the empty section of the reference body with an A4 page', () => {
    const a4 = setDocxA4('<w:body><w:p /><w:sectPr /></w:body>')
    expect(a4).toContain('<w:pgSz w:w="11906" w:h="16838" />')
    expect(a4.match(/<w:sectPr>/g)).toHaveLength(1)
    expect(setDocxA4('<w:body><w:p /></w:body>')).toMatch(/<w:sectPr>.*<\/w:sectPr><\/w:body>$/)
    expect(setDocxA4('<w:body><w:sectPr><w:pgSz w:w="12240" w:h="15840" /></w:sectPr></w:body>'))
      .not.toContain('12240')
  })
})

describe('ODT reference styles', () => {
  const styled = styleOdtStyles(ODT_STYLES, FONTS)

  it('declares the fonts and sets them on the default, heading and code styles', () => {
    expect(styled).toContain('<style:font-face style:name="EB Garamond"')
    expect(styled).toContain('<style:font-face style:name="DejaVu Sans Mono"')
    expect(styled).toMatch(/<style:default-style style:family="paragraph">\s*<style:text-properties [^>]*style:font-name="EB Garamond"/)
    expect(styled).toMatch(/style:name="Heading" [^>]*>\s*<style:text-properties style:font-name="Open Sans"/)
    expect(styled).toMatch(/style:name="Standard"[^>]*\/>/)
    expect(styled).toMatch(/style:name="Preformatted_20_Text" [^>]*>\s*<style:text-properties style:font-name="DejaVu Sans Mono"/)
  })

  it('turns the Letter page into A4 with 2 cm margins', () => {
    expect(styled).toContain('fo:page-width="21cm" fo:page-height="29.7cm" fo:margin-top="2cm" fo:margin-bottom="2cm" fo:margin-left="2cm" fo:margin-right="2cm"')
  })

  it('frames the table cells pandoc writes borderless', () => {
    const content = `<office:automatic-styles>
    <style:style style:name="TableHeaderRowCell" style:family="table-cell">
      <style:table-cell-properties fo:border="none" />
    </style:style>
    <style:style style:name="TableRowCell" style:family="table-cell">
      <style:table-cell-properties fo:border="none" />
    </style:style>
    <style:style style:name="Other" style:family="table-cell">
      <style:table-cell-properties fo:border="none" />
    </style:style>
    </office:automatic-styles>`
    const framed = addOdtTableBorders(content)
    expect(framed.match(/fo:border="0.5pt solid #a6a6a6" fo:padding="0.1cm"/g)).toHaveLength(2)
    expect(framed).toMatch(/style:name="Other"[^]*fo:border="none"/)
  })
})

describe('zip rewriting', () => {
  it('rewrites only the named entries and keeps an uncompressed mimetype first', () => {
    const archive = zipSync({
      mimetype: [strToU8('application/vnd.oasis.opendocument.text'), { level: 0 }],
      'content.xml': strToU8('<a>old</a>'),
      'Pictures/x.png': new Uint8Array([1, 2, 3])
    })
    const rewritten = rewriteZipEntries(archive, { 'content.xml': (xml) => xml.replace('old', 'new') })
    const entries = unzipSync(rewritten)
    expect(Object.keys(entries)[0]).toBe('mimetype')
    expect(strFromU8(entries['content.xml'])).toBe('<a>new</a>')
    expect([...entries['Pictures/x.png']]).toEqual([1, 2, 3])
    // ODF readers sniff the type from the bytes right after the first local header.
    expect(strFromU8(rewritten.subarray(30, 38))).toBe('mimetype')
    expect(strFromU8(rewritten.subarray(38, 38 + 39))).toBe('application/vnd.oasis.opendocument.text')
  })
})

describe('pandoc version', () => {
  it('parses the banner and gates the table filter on pandoc 2.10', () => {
    expect(parsePandocVersion('pandoc 3.1.3')).toEqual([3, 1, 3])
    expect(parsePandocVersion('pandoc.exe 2.9.2.1')).toEqual([2, 9, 2, 1])
    expect(parsePandocVersion('')).toBeNull()
    expect(supportsTableWidthFilter([3, 1, 3])).toBe(true)
    expect(supportsTableWidthFilter([2, 10])).toBe(true)
    expect(supportsTableWidthFilter([2, 9, 2, 1])).toBe(false)
    expect(supportsTableWidthFilter(null)).toBe(false)
  })
})

// The same pipeline against the pandoc on this machine, when there is one.
const pandocBanner = spawnSync('pandoc', ['--version'], { encoding: 'utf8' })
const hasPandoc = pandocBanner.status === 0 &&
  supportsTableWidthFilter(parsePandocVersion(pandocBanner.stdout ?? ''))

describe.skipIf(!hasPandoc)('export through the installed pandoc', () => {
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mt-pandoc-styling-'))
  afterAll(() => fs.rmSync(workDir, { recursive: true, force: true }))

  const markdown = '# Titre\n\n| Référence | Remarque |\n|---|---|\n' +
    `| Jn 1.1 | ${'Une remarque nettement plus longue que la référence. '.repeat(3)} |\n`

  const convert = (target: 'docx' | 'odt'): Uint8Array => {
    const reference = styleReferenceDocument(
      target,
      execFileSync('pandoc', ['--print-default-data-file', `reference.${target}`]),
      FONTS
    )
    const referencePath = path.join(workDir, `reference.${target}`)
    const filterPath = path.join(workDir, 'widths.lua')
    const outputPath = path.join(workDir, `out.${target}`)
    fs.writeFileSync(referencePath, reference)
    fs.writeFileSync(filterPath, TABLE_WIDTHS_LUA)
    execFileSync('pandoc', ['-f', 'gfm', '-t', target, `--reference-doc=${referencePath}`, `--lua-filter=${filterPath}`, '-o', outputPath], {
      input: markdown
    })
    return fs.readFileSync(outputPath)
  }

  it('writes a DOCX with the fonts, an A4 page and content-sized columns', () => {
    const entries = unzipSync(convert('docx'))
    const styles = strFromU8(entries['word/styles.xml'])
    const document = strFromU8(entries['word/document.xml'])
    expect(styles).toContain('w:ascii="EB Garamond"')
    expect(styles).toContain('<w:tblBorders>')
    // Pandoc rewrites the section, attribute order included.
    expect(document).toMatch(/<w:pgSz (?=[^>]*w:w="11906")(?=[^>]*w:h="16838")[^>]*\/>/)
    const columns = [...document.matchAll(/<w:gridCol w:w="(\d+)"/g)].map((match) => Number(match[1]))
    expect(columns).toHaveLength(2)
    expect(columns[1]).toBeGreaterThan(columns[0] * 2)
  })

  it('writes an ODT whose cells are framed once finished', () => {
    const finished = unzipSync(finishOdtExport(convert('odt')))
    const content = strFromU8(finished['content.xml'])
    expect(content).toMatch(/style:name="TableRowCell"[^]*?fo:border="0.5pt solid #a6a6a6"/)
    const styles = strFromU8(finished['styles.xml'])
    expect(styles).toContain('fo:page-width="21cm"')
    expect(styles).toMatch(/<style:style style:name="Heading"[^>]*>\s*<style:paragraph-properties[^>]*\/>\s*<style:text-properties style:font-name="Open Sans"/)
  })
})

describe('text colours', () => {
  it('moves a colour span that wraps a heading marker inside the heading', () => {
    expect(repairWrappedHeadings('<span style="color:#3370ff"># Jésus est Dieu</span>\n\ntexte'))
      .toBe('# <span style="color:#3370ff">Jésus est Dieu</span>\n\ntexte')
    expect(repairWrappedHeadings('<span style="color:#e64340">## Test **gras**</span>  '))
      .toBe('## <span style="color:#e64340">Test **gras**</span>')
  })

  it('leaves correct headings, plain spans and code fences alone', () => {
    const untouched = [
      '# <span style="color:#3370ff">Titre</span>',
      '<span style="color:#3370ff">#hashtag</span>',
      '```md\n<span style="color:#3370ff"># Titre</span>\n```'
    ].join('\n\n')
    expect(repairWrappedHeadings(untouched)).toBe(untouched)
  })

  it('reads the colours back from a style name and ignores other styles', () => {
    expect(parseColorStyleName('MT Color 3370FF')).toEqual({ color: '3370FF', background: undefined })
    expect(parseColorStyleName('MT Color E64340 Background FFF3C4')).toEqual({ color: 'E64340', background: 'FFF3C4' })
    expect(parseColorStyleName('MT Background FFF3C4')).toEqual({ color: undefined, background: 'FFF3C4' })
    expect(parseColorStyleName('MT')).toBeNull()
    expect(parseColorStyleName('Heading 1')).toBeNull()
  })

  it('colours the DOCX character styles pandoc created', () => {
    const styles = '<w:styles><w:style w:type="character" w:customStyle="1" w:styleId="MTColorE64340BackgroundFFF3C4">' +
      '<w:name w:val="MT Color E64340 Background FFF3C4" /><w:basedOn w:val="BodyTextChar" /></w:style>' +
      '<w:style w:type="character" w:styleId="VerbatimChar"><w:name w:val="Verbatim Char" /><w:rPr><w:sz w:val="22" /></w:rPr></w:style></w:styles>'
    const result = addDocxColorStyles(styles)
    expect(result).toContain('<w:rPr><w:color w:val="E64340" /><w:shd w:val="clear" w:color="auto" w:fill="FFF3C4" /></w:rPr></w:style>')
    expect(result).toContain('<w:rPr><w:sz w:val="22" /></w:rPr>')
  })

  it('defines the ODT colour styles content.xml refers to', () => {
    const content = '<text:span text:style-name="MT_20_Color_20_3370FF">a</text:span>' +
      '<text:span text:style-name="MT_20_Background_20_FFF3C4">b</text:span>'
    const result = addOdtColorStyles('<office:document-styles><office:styles></office:styles></office:document-styles>', content)
    expect(result).toContain('<style:style style:name="MT_20_Color_20_3370FF" style:display-name="MT Color 3370FF" ' +
      'style:family="text"><style:text-properties fo:color="#3370ff" /></style:style>')
    expect(result).toContain('fo:background-color="#fff3c4"')
    expect(addOdtColorStyles(result, content)).toBe(result)
  })
})

describe.skipIf(!hasPandoc)('colours through the installed pandoc', () => {
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mt-pandoc-colors-'))
  afterAll(() => fs.rmSync(workDir, { recursive: true, force: true }))

  const markdown = repairWrappedHeadings('<span style="color:#3370ff"># Titre bleu</span>\n\n' +
    'Texte <span style="color:#e64340;background-color:#fff3c4">rouge **gras**</span> fin.\n')

  const convert = (reader: 'gfm' | 'markdown', target: 'docx' | 'odt'): Record<string, Uint8Array> => {
    const filterPath = path.join(workDir, 'colors.lua')
    const outputPath = path.join(workDir, `out-${reader}.${target}`)
    fs.writeFileSync(filterPath, COLOR_SPANS_LUA)
    execFileSync('pandoc', ['-f', reader, '-t', target, `--lua-filter=${filterPath}`, '-o', outputPath], { input: markdown })
    return unzipSync(finishStyledExport(target, fs.readFileSync(outputPath), { tableBorders: false }))
  }

  it.each(['gfm', 'markdown'] as const)('keeps heading and text colours in a DOCX (%s reader)', (reader) => {
    const entries = convert(reader, 'docx')
    const document = strFromU8(entries['word/document.xml'])
    const styles = strFromU8(entries['word/styles.xml'])
    expect(document).toMatch(/<w:pStyle w:val="Heading1" \/>[^]*?<w:rStyle w:val="MTColor3370FF" \/>[^]*?Titre bleu/)
    // The bold run inside the coloured span keeps both.
    expect(document).toMatch(/<w:rStyle w:val="MTColorE64340BackgroundFFF3C4" \/>\s*<w:b \/>[^]*?gras/)
    expect(styles).toContain('<w:color w:val="3370FF" />')
    expect(styles).toContain('w:fill="FFF3C4"')
  })

  it.each(['gfm', 'markdown'] as const)('keeps heading and text colours in an ODT (%s reader)', (reader) => {
    const entries = convert(reader, 'odt')
    const content = strFromU8(entries['content.xml'])
    const styles = strFromU8(entries['styles.xml'])
    expect(content).toMatch(/<text:h [^>]*>[^]*?text:style-name="MT_20_Color_20_3370FF"/)
    expect(styles).toContain('style:name="MT_20_Color_20_3370FF"')
    expect(styles).toMatch(/style:name="MT_20_Color_20_E64340_20_Background_20_FFF3C4"[^]*?fo:color="#e64340" fo:background-color="#fff3c4"/)
  })
})

describe('heading colours', () => {
  const headings = {
    colors: ['', '#3370FF', '', '', '', ''],
    backgrounds: ['', '#e1eaff', '', '#fff3c4', '', '']
  }
  const docxHeading = (level: number, body = '') =>
    `<w:style w:type="paragraph" w:styleId="Heading${level}"><w:name w:val="heading ${level}" />${body}</w:style>`

  it('replaces the theme colour of a DOCX heading style and shades its paragraph', () => {
    const styles = docxHeading(
      2,
      '<w:pPr><w:keepNext /><w:spacing w:before="160" /><w:outlineLvl w:val="1" /></w:pPr>' +
      '<w:rPr><w:rFonts w:ascii="X" /><w:color w:val="0F4761" w:themeColor="accent1" /><w:sz w:val="32" /></w:rPr>'
    )
    expect(setDocxHeadingColors(styles, headings)).toBe(docxHeading(
      2,
      '<w:pPr><w:keepNext /><w:shd w:val="clear" w:color="auto" w:fill="E1EAFF" /><w:spacing w:before="160" />' +
      '<w:outlineLvl w:val="1" /></w:pPr>' +
      '<w:rPr><w:rFonts w:ascii="X" /><w:color w:val="3370FF" /><w:sz w:val="32" /></w:rPr>'
    ))
  })

  it('adds the properties a DOCX heading style lacks, and leaves the other levels alone', () => {
    const styles = docxHeading(4) + docxHeading(1, '<w:rPr><w:b /></w:rPr>')
    expect(setDocxHeadingColors(styles, headings)).toBe(
      docxHeading(4, '<w:pPr><w:shd w:val="clear" w:color="auto" w:fill="FFF3C4" /></w:pPr>') +
      docxHeading(1, '<w:rPr><w:b /></w:rPr>')
    )
    // Nothing chosen: the styles are returned as they were.
    expect(setDocxHeadingColors(styles, { colors: [], backgrounds: [] })).toBe(styles)
    expect(setDocxHeadingColors(styles, undefined)).toBe(styles)
  })

  it('colours the ODT heading styles, creating a missing level', () => {
    const styles =
      '<office:document-styles><office:styles>' +
      '<style:style style:name="Heading_20_2" style:family="paragraph">' +
      '<style:text-properties fo:font-size="14pt" fo:color="#000000" /></style:style>' +
      '</office:styles></office:document-styles>'
    const next = setOdtHeadingColors(styles, headings)
    expect(next).toContain(
      '<style:style style:name="Heading_20_2" style:family="paragraph">' +
      '<style:paragraph-properties fo:background-color="#e1eaff" fo:padding="0.1cm" />' +
      '<style:text-properties fo:font-size="14pt" fo:color="#3370ff" /></style:style>'
    )
    expect(next).toContain(
      '<style:style style:name="Heading_20_4" style:display-name="Heading 4" style:family="paragraph" ' +
      'style:parent-style-name="Heading" style:next-style-name="Text_20_body" style:default-outline-level="4" ' +
      'style:class="text"><style:paragraph-properties fo:background-color="#fff3c4" fo:padding="0.1cm" />' +
      '</style:style></office:styles>'
    )
  })
})

describe.skipIf(!hasPandoc)('heading colours through the installed pandoc', () => {
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mt-pandoc-headings-'))
  afterAll(() => fs.rmSync(workDir, { recursive: true, force: true }))
  const headings = { colors: ['', '#e64340', '', '', '', ''], backgrounds: ['', '#fde2e2', '', '', '', ''] }
  const fonts = { text: '', heading: '', code: '' }

  it.each(['docx', 'odt'] as const)('styles the reference document pandoc applies to a %s', (target) => {
    const reference = styleReferenceDocument(
      target,
      execFileSync('pandoc', ['--print-default-data-file', `reference.${target}`]),
      fonts,
      headings
    )
    const referencePath = path.join(workDir, `reference.${target}`)
    const outputPath = path.join(workDir, `out.${target}`)
    fs.writeFileSync(referencePath, reference)
    execFileSync('pandoc', ['-f', 'gfm', '-t', target, `--reference-doc=${referencePath}`, '-o', outputPath], {
      input: '# Un\n\n## Deux\n'
    })
    const entries = unzipSync(fs.readFileSync(outputPath))
    const styles = strFromU8(entries[target === 'docx' ? 'word/styles.xml' : 'styles.xml'])
    if (target === 'docx') {
      const heading2 = /<w:style [^>]*w:styleId="Heading2"[^]*?<\/w:style>/.exec(styles)?.[0] ?? ''
      expect(heading2).toContain('<w:color w:val="E64340" />')
      expect(heading2).toContain('w:fill="FDE2E2"')
      const heading1 = /<w:style [^>]*w:styleId="Heading1"[^]*?<\/w:style>/.exec(styles)?.[0] ?? ''
      expect(heading1).not.toContain('E64340')
    } else {
      const heading2 = /<style:style style:name="Heading_20_2"[^]*?<\/style:style>/.exec(styles)?.[0] ?? ''
      expect(heading2).toContain('fo:color="#e64340"')
      expect(heading2).toContain('fo:background-color="#fde2e2"')
    }
  })
})

const blockStyles = (patch: Partial<{ headingRule: Partial<BlockStyles['headingRule']>, frame: Partial<BlockStyles['frame']>, tableAlign: BlockStyles['tableAlign'] }>): BlockStyles => ({
  headingRule: { ...DEFAULT_BLOCK_STYLES.headingRule, ...patch.headingRule },
  frame: { ...DEFAULT_BLOCK_STYLES.frame, ...patch.frame },
  tableAlign: patch.tableAlign ?? DEFAULT_BLOCK_STYLES.tableAlign
})

describe('heading rule, frames, alerts and table position', () => {
  const docxParagraph = (id: string, body = '') =>
    `<w:styles><w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${id}" />${body}</w:style></w:styles>`

  it('draws a DOCX rule under the chosen heading levels, before the shading as the schema orders it', () => {
    const rule = blockStyles({ headingRule: { style: 'dashed', width: 2, color: '#3370ff', levels: [2] } })
    const heading2 = docxStyle(setDocxBlockStyles(docxParagraph('Heading2', '<w:pPr><w:keepNext /><w:shd w:val="clear" w:fill="E1EAFF" /><w:outlineLvl w:val="1" /></w:pPr>'), rule), 'Heading2')
    expect(heading2).toContain('<w:pPr><w:keepNext /><w:pBdr><w:bottom w:val="dashed" w:sz="12" w:space="1" w:color="3370FF" /></w:pBdr><w:shd ')
    expect(docxStyle(setDocxBlockStyles(docxParagraph('Heading1'), rule), 'Heading1')).not.toContain('pBdr')
  })

  it('leaves DOCX headings alone while the rule follows the theme', () => {
    const styles = docxParagraph('Heading1', '<w:pPr><w:keepNext /></w:pPr>')
    expect(docxStyle(setDocxBlockStyles(styles, DEFAULT_BLOCK_STYLES), 'Heading1')).toBe(docxStyle(styles, 'Heading1'))
  })

  it('frames DOCX quotes and code, creating the code style pandoc would otherwise add bare', () => {
    const frame = blockStyles({ frame: { style: 'dotted', width: 1, color: '', targets: ['blockquote', 'code'] } })
    const next = setDocxBlockStyles(docxParagraph('BlockText', '<w:pPr><w:ind w:left="480" /></w:pPr>'), frame)
    expect(docxStyle(next, 'BlockText')).toContain('<w:pBdr><w:left w:val="dotted" w:sz="6" w:space="8" w:color="D0D7DE" /></w:pBdr><w:ind ')
    const code = docxStyle(next, 'SourceCode')
    expect(code).toContain('<w:name w:val="Source Code" />')
    for (const edge of ['top', 'left', 'bottom', 'right']) expect(code).toContain(`<w:${edge} w:val="dotted"`)
  })

  it('defines one DOCX style per alert kind, barred in its own colour by default', () => {
    const next = setDocxBlockStyles('<w:styles></w:styles>', DEFAULT_BLOCK_STYLES)
    expect(docxStyle(next, 'AlertNote')).toContain('<w:left w:val="single" w:sz="18" w:space="8" w:color="0969DA" />')
    expect(docxStyle(next, 'AlertCaution')).toContain('w:color="D1242F"')
    // A frame that targets alerts restyles them; "none" removes the bar.
    const dashed = setDocxBlockStyles('<w:styles></w:styles>', blockStyles({ frame: { style: 'dashed', width: 2, color: '#7b61ff' } }))
    expect(docxStyle(dashed, 'AlertTip')).toContain('<w:left w:val="dashed" w:sz="12" w:space="8" w:color="7B61FF" />')
    const none = setDocxBlockStyles('<w:styles></w:styles>', blockStyles({ frame: { style: 'none' } }))
    expect(docxStyle(none, 'AlertTip')).not.toContain('pBdr')
  })

  it('draws the ODT heading rule, quote bar and code frame', () => {
    const styles = blockStyles({
      headingRule: { style: 'solid', width: 1, color: '', levels: [1] },
      frame: { style: 'double', width: 1, color: '#e64340', targets: ['blockquote', 'code'] }
    })
    const odt = ODT_STYLES.replace('</office:styles>',
      '<style:style style:name="Quotations" style:family="paragraph"><style:paragraph-properties fo:margin-left="0.4in" /></style:style></office:styles>')
    const next = setOdtBlockStyles(odt, styles)
    expect(next).toMatch(/style:name="Heading_20_1"[^]*?fo:border-bottom="0.75pt solid #d0d7de" fo:padding-bottom="0.1cm"/)
    expect(next).not.toMatch(/style:name="Heading_20_2"[^]*?fo:border-bottom[^]*?<\/style:style>/)
    expect(next).toContain('<style:paragraph-properties fo:margin-left="0.4in" fo:border-left="2.25pt double #e64340" fo:padding-left="0.3cm" />')
    expect(next).toMatch(/style:name="Preformatted_20_Text"[^]*?fo:border="2.25pt double #e64340" fo:padding="0.15cm"/)
    expect(next).toMatch(/style:name="Alert_20_Warning"[^]*?fo:border-left="2.25pt solid #9a6700"/)
  })

  it('redraws the DOCX table borders with the frame line when tables are targeted', () => {
    const framed = styleDocxStyles(DOCX_STYLES, FONTS)
    const dashed = docxStyle(setDocxBlockStyles(framed, blockStyles({ frame: { style: 'dashed', width: 1, color: '#000000', targets: ['table'] } })), 'Table')
    for (const edge of ['top', 'left', 'bottom', 'right', 'insideH', 'insideV']) {
      expect(dashed).toContain(`<w:${edge} w:val="dashed" w:sz="6" w:space="0" w:color="000000" />`)
    }
    expect(dashed.match(/<w:tblBorders>/g)).toHaveLength(1)
    // The line under the header row, from pandoc's first-row format, follows too.
    expect(dashed).toMatch(/<w:tblStylePr w:type="firstRow">[^]*<w:bottom w:val="dashed" w:sz="6" w:space="0" w:color="000000" \/>/)
    // Without a colour, the cells keep their grey; "none" removes every line.
    expect(docxStyle(setDocxBlockStyles(framed, blockStyles({ frame: { style: 'dotted', width: 2, color: '', targets: ['table'] } })), 'Table'))
      .toContain('<w:insideH w:val="dotted" w:sz="12" w:space="0" w:color="A6A6A6" />')
    const none = docxStyle(setDocxBlockStyles(framed, blockStyles({ frame: { style: 'none', targets: ['table'] } })), 'Table')
    expect(none).toContain('<w:tblBorders><w:top w:val="nil" />')
    expect(none).not.toContain('w:val="single"')
    expect(none).toMatch(/<w:tblStylePr w:type="firstRow">[^]*<w:bottom w:val="nil" \/>/)
    // Tables not targeted, or a frame left to the theme: the grey frame stays.
    expect(docxStyle(setDocxBlockStyles(framed, blockStyles({ frame: { style: 'dashed', targets: ['code'] } })), 'Table')).toBe(docxStyle(framed, 'Table'))
    expect(docxStyle(setDocxBlockStyles(framed, blockStyles({ frame: { style: 'theme', targets: ['table'] } })), 'Table')).toBe(docxStyle(framed, 'Table'))
  })

  it('draws the ODT table cells with the frame line', () => {
    expect(tableFrame(blockStyles({ frame: { style: 'dashed', targets: ['code'] } }))).toBeNull()
    expect(tableFrame(blockStyles({ frame: { style: 'theme', targets: ['table'] } }))).toBeNull()
    const cells = '<style:style style:name="TableRowCell" style:family="table-cell">\n  <style:table-cell-properties fo:border="none" />\n</style:style>'
    expect(addOdtTableBorders(cells, '1.5pt dotted #000000')).toContain('fo:border="1.5pt dotted #000000" fo:padding="0.1cm"')
    const odt = zipSync({ mimetype: strToU8('application/vnd.oasis.opendocument.text'), 'content.xml': strToU8(cells), 'styles.xml': strToU8('<office:document-styles />') })
    const frame = blockStyles({ frame: { style: 'double', width: 1, color: '#3370ff', targets: ['table'] } }).frame
    const content = (finished: Uint8Array): string => strFromU8(unzipSync(finished)['content.xml'])
    expect(content(finishStyledExport('odt', odt, { tableBorders: true, tableFrame: frame }))).toContain('fo:border="2.25pt double #3370ff"')
    expect(content(finishStyledExport('odt', odt, { tableBorders: true, tableFrame: { ...frame, style: 'none' } }))).toContain('fo:border="none" fo:padding="0.1cm"')
  })

  it('places DOCX tables through their properties, and ODT tables through their automatic style', () => {
    const table = '<w:tblPr><w:tblStyle w:val="Table" /><w:tblW w:type="auto" w:w="0" /><w:tblLook w:val="0020" /></w:tblPr>'
    expect(setDocxTableAlign(table, 'center')).toBe(
      '<w:tblPr><w:tblStyle w:val="Table" /><w:tblW w:type="auto" w:w="0" /><w:jc w:val="center" /><w:tblLook w:val="0020" /></w:tblPr>'
    )
    expect(setDocxTableAlign(table, 'left')).toBe(table)
    const content = '<style:style style:name="Table1" style:family="table">\n  <style:table-properties table:align="center" />\n</style:style>'
    expect(setOdtTableAlign(content, 'right')).toContain('<style:table-properties table:align="right" />')
  })
})

describe.skipIf(!hasPandoc)('heading rule, frames, alerts and table position through the installed pandoc', () => {
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mt-pandoc-blocks-'))
  afterAll(() => fs.rmSync(workDir, { recursive: true, force: true }))
  const styles = blockStyles({
    headingRule: { style: 'dashed', width: 2, color: '#3370ff', levels: [1] },
    frame: { style: 'dotted', width: 2, color: '', targets: ['blockquote', 'alert', 'code', 'table'] },
    tableAlign: 'center'
  })
  const markdown = '# Titre\n\n> Citation\n\n> [!WARNING]\n> Attention\n\n```\nx = 1\n```\n\n| a | b |\n|---|---|\n| 1 | 2 |\n'

  it.each(['docx', 'odt'] as const)('styles a %s from end to end', (target) => {
    const referencePath = path.join(workDir, `reference.${target}`)
    const filterPath = path.join(workDir, 'alerts.lua')
    const outputPath = path.join(workDir, `out.${target}`)
    fs.writeFileSync(filterPath, ALERTS_LUA)
    fs.writeFileSync(referencePath, styleReferenceDocument(
      target,
      execFileSync('pandoc', ['--print-default-data-file', `reference.${target}`]),
      { text: '', heading: '', code: '' },
      undefined,
      styles
    ))
    execFileSync('pandoc', ['-f', 'gfm+alerts', '-t', target, `--reference-doc=${referencePath}`, `--lua-filter=${filterPath}`, '-o', outputPath], { input: markdown })
    const entries = unzipSync(finishStyledExport(target, fs.readFileSync(outputPath), { tableBorders: true, tableAlign: 'center', tableFrame: tableFrame(styles) }))
    if (target === 'docx') {
      const document = strFromU8(entries['word/document.xml'])
      const xml = strFromU8(entries['word/styles.xml'])
      expect(document).toContain('<w:pStyle w:val="AlertWarning" />')
      expect(document).toContain('<w:jc w:val="center" />')
      expect(docxStyle(xml, 'Heading1')).toContain('<w:bottom w:val="dashed" w:sz="12" w:space="1" w:color="3370FF" />')
      expect(docxStyle(xml, 'BlockText')).toContain('<w:left w:val="dotted"')
      expect(docxStyle(xml, 'SourceCode')).toContain('<w:top w:val="dotted"')
      expect(docxStyle(xml, 'AlertWarning')).toContain('<w:left w:val="dotted" w:sz="12" w:space="8" w:color="9A6700" />')
      expect(docxStyle(xml, 'Table')).toContain('<w:insideV w:val="dotted" w:sz="12" w:space="0" w:color="A6A6A6" />')
    } else {
      const content = strFromU8(entries['content.xml'])
      const xml = strFromU8(entries['styles.xml'])
      expect(content).toContain('text:style-name="Alert_20_Warning"')
      expect(content).toMatch(/style:family="table">\s*<style:table-properties table:align="center"/)
      expect(xml).toMatch(/style:name="Heading_20_1"[^]*?fo:border-bottom="1.5pt dashed #3370ff"/)
      expect(xml).toMatch(/style:name="Quotations"[^]*?fo:border-left="1.5pt dotted #d0d7de"/)
      expect(xml).toMatch(/style:name="Alert_20_Warning"[^]*?fo:border-left="1.5pt dotted #9a6700"/)
      expect(content.match(/fo:border="1.5pt dotted #a6a6a6" fo:padding="0.1cm"/g)).toHaveLength(2)
    }
  })
})
