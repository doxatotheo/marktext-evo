import { expect, test } from '@playwright/test'
import type { ElectronApplication, Page } from 'playwright'
import { spawnSync } from 'node:child_process'
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import { strFromU8, unzipSync } from 'fflate'
import { oneDarkThemes, railscastsThemes } from '../../src/common/theme'
import { launchWithMarkdown, sendIpcToRenderer } from './helpers'

// Preferences › Appearance › Lines, frames and tables: the rule under headings,
// the frame of quotes / alerts / code and the table position, applied to the
// editor and to the Word export. Stored as preferences, never in the file.

const THEMES_DIR = path.join(__dirname, '../../src/renderer/src/assets/themes')

const hasPandoc = spawnSync('pandoc', ['--version']).status === 0

const DOC =
  '# Titre un\n\nTexte.\n\n### Titre trois\n\n' +
  '> Une citation.\n\n' +
  '> [!WARNING]\n> Attention.\n\n' +
  '```\nx = 1\n```\n\n' +
  '| a | b |\n|---|---|\n| 1 | 2 |\n'

const setPreferences = async(page: Page, payload: Record<string, unknown>): Promise<void> => {
  await page.evaluate((prefs) => {
    window.electron.ipcRenderer.send('mt::set-user-preference', prefs)
  }, payload)
}

const css = (page: Page, selector: string, property: string, pseudo: string | null = null): Promise<string> =>
  page.evaluate(({ selector, property, pseudo }) => {
    const element = document.querySelector(selector)
    return element ? getComputedStyle(element, pseudo).getPropertyValue(property) : 'missing'
  }, { selector, property, pseudo })

// WCAG contrast ratio of the code block frame against the block. Both colours
// are painted on a canvas over the page background, so translucent theme
// colours and `color-mix()` are measured as they are shown.
const codeFrameContrast = (page: Page): Promise<number> =>
  page.evaluate(() => {
    const block = document.querySelector('.mu-container .mu-code-block') as HTMLElement
    const style = getComputedStyle(block)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1
    const ctx = canvas.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D
    const paint = (...colors: string[]): number[] => {
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, 1, 1)
      for (const color of colors) {
        ctx.fillStyle = color
        ctx.fillRect(0, 0, 1, 1)
      }
      return [...ctx.getImageData(0, 0, 1, 1).data.slice(0, 3)]
    }
    const luminance = (rgb: number[]): number => {
      const [r, g, b] = rgb.map((v) => {
        const c = v / 255
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const body = getComputedStyle(document.body).backgroundColor
    const editor = getComputedStyle(document.querySelector('.editor-wrapper') ?? document.body).backgroundColor
    const back = paint(body, editor, style.backgroundColor)
    const line = paint(body, editor, style.backgroundColor, style.borderTopColor)
    const [light, dark] = [luminance(back), luminance(line)].sort((a, b) => b - a)
    return (light + 0.05) / (dark + 0.05)
  })

test.describe('lines, frames and tables', () => {
  let app: ElectronApplication
  let page: Page
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mt-e2e-blocks-'))

  test.beforeAll(async() => {
    const launched = await launchWithMarkdown(DOC, { preferences: { githubAlerts: true } })
    app = launched.app
    page = launched.page
    await page.locator('.mu-container table').waitFor()
  })

  test.afterAll(async() => {
    if (app) await app.close()
    fs.rmSync(outDir, { recursive: true, force: true })
  })

  test('the theme look is kept until something is chosen', async() => {
    expect(await css(page, '.mu-container h1', 'border-bottom-style')).toBe('none')
    expect(await css(page, '.mu-container blockquote', 'background-color', '::before')).not.toBe('rgba(0, 0, 0, 0)')
  })

  test('draws the chosen rule, frames and table position in the editor', async() => {
    await setPreferences(page, {
      headingRuleStyle: 'dashed',
      headingRuleWidth: 2,
      headingRuleColor: '#3370ff',
      headingRuleLevels: [1],
      frameStyle: 'dotted',
      frameWidth: 2,
      frameColor: '',
      frameTargets: ['blockquote', 'alert', 'code'],
      tableAlign: 'center'
    })
    await expect.poll(() => css(page, '.mu-container h1', 'border-bottom-style')).toBe('dashed')
    expect(await css(page, '.mu-container h1', 'border-bottom-width')).toBe('2px')
    expect(await css(page, '.mu-container h1', 'border-bottom-color')).toBe('rgb(51, 112, 255)')
    expect(await css(page, '.mu-container h3', 'border-bottom-style')).toBe('none')
    expect(await css(page, '.mu-container blockquote', 'border-left-style', '::before')).toBe('dotted')
    expect(await css(page, '.mu-container .mu-github-alert', 'border-left-style')).toBe('dotted')
    expect(await css(page, '.mu-container .mu-code-block', 'border-top-style')).toBe('dotted')
    const margins = await page.evaluate(() => {
      const table = document.querySelector('.mu-container table') as HTMLElement
      const style = getComputedStyle(table)
      return [parseFloat(style.marginLeft), parseFloat(style.marginRight)]
    })
    expect(margins[0]).toBeGreaterThan(20)
    expect(Math.abs(margins[0] - margins[1])).toBeLessThan(2)
  })

  test('a chosen code frame wins over a dark theme that removes it', async() => {
    // one-dark removes code block borders with `!important`.
    await setPreferences(page, { theme: 'one-dark' })
    await expect.poll(() => css(page, '.mu-container .mu-code-block', 'background-color')).not.toBe('rgb(247, 247, 247)')
    expect(await css(page, '.mu-container .mu-code-block', 'border-top-style')).toBe('dotted')
    await setPreferences(page, { theme: 'light' })
    await page.waitForTimeout(500)
  })

  test('the automatic code frame stays visible on every dark theme', async() => {
    // A dotted frame with no colour chosen: on a dark theme its automatic
    // colour must reach 3:1, the WCAG minimum for a visible line.
    await setPreferences(page, { frameStyle: 'dotted', frameWidth: 2, frameColor: '', frameTargets: ['blockquote', 'alert', 'code'] })
    const results: Record<string, number> = {}
    for (const theme of [...oneDarkThemes, ...railscastsThemes]) {
      const file = fs.readFileSync(path.join(THEMES_DIR, `${theme}.theme.css`), 'utf8')
      const codeBg = /--codeBlockBgColor:\s*([^;]+);/.exec(file)?.[1].trim()
      await setPreferences(page, { theme })
      await expect.poll(() => page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue('--codeBlockBgColor').trim()
      )).toBe(codeBg)
      await page.waitForTimeout(150)
      expect(await css(page, '.mu-container .mu-code-block', 'border-top-style'), theme).toBe('dotted')
      results[theme] = Math.round(await codeFrameContrast(page) * 100) / 100
    }
    const faint = Object.entries(results).filter(([, ratio]) => ratio < 3)
    expect(faint, JSON.stringify(results)).toEqual([])
    await setPreferences(page, { theme: 'light' })
    await page.waitForTimeout(500)
  })

  test('frames table cells in black, shown as the text colour on a dark theme', async() => {
    await setPreferences(page, { frameStyle: 'dashed', frameWidth: 2, frameColor: '#000000', frameTargets: ['table'] })
    const cell = '.mu-container table td'
    await expect.poll(() => css(page, cell, 'border-top-style', '::before')).toBe('dashed')
    expect(await css(page, cell, 'border-top-width', '::before')).toBe('2px')
    expect(await css(page, cell, 'border-top-color', '::before')).toBe('rgb(0, 0, 0)')
    // Only the cells: code blocks keep the theme's look.
    expect(await css(page, '.mu-container .mu-code-block', 'border-top-style')).not.toBe('dashed')
    await setPreferences(page, { theme: 'dark' })
    await expect.poll(() => css(page, cell, 'border-top-color', '::before')).toBe('rgba(255, 255, 255, 0.7)')
    await setPreferences(page, { theme: 'light', frameTargets: ['blockquote', 'alert', 'code'] })
    await expect.poll(() => css(page, cell, 'border-top-style', '::before')).toBe('solid')
  })

  test('"none" removes the frames, and the theme look comes back', async() => {
    await setPreferences(page, { frameStyle: 'none' })
    await expect.poll(() => css(page, '.mu-container blockquote', 'display', '::before')).toBe('none')
    expect(await css(page, '.mu-container .mu-code-block', 'border-top-style')).toBe('none')
    await setPreferences(page, { headingRuleStyle: 'theme', frameStyle: 'theme', tableAlign: 'left' })
    await expect.poll(() => css(page, '.mu-container h1', 'border-bottom-style')).toBe('none')
    expect(await css(page, '.mu-container .mu-code-block', 'border-top-style')).toBe('solid')
  })

  test('styles the Word export the same way', async() => {
    test.skip(!hasPandoc, 'pandoc is not installed')
    await setPreferences(page, {
      headingRuleStyle: 'solid',
      headingRuleWidth: 2,
      headingRuleColor: '',
      headingRuleLevels: [1],
      frameStyle: 'dashed',
      frameWidth: 2,
      frameColor: '#000000',
      frameTargets: ['blockquote', 'table'],
      tableAlign: 'right'
    })
    await expect.poll(() => css(page, '.mu-container h1', 'border-bottom-style')).toBe('solid')
    const out = path.join(outDir, 'doc.docx')
    await app.evaluate(({ dialog }, target) => {
      ;(dialog as unknown as { showSaveDialog: unknown }).showSaveDialog = async() => ({ canceled: false, filePath: target })
    }, out)
    await sendIpcToRenderer(app, 'mt::export-with-pandoc', 'docx')
    await expect.poll(() => fs.existsSync(out) && fs.statSync(out).size > 0, { timeout: 30000 }).toBe(true)
    await page.waitForTimeout(500)
    const entries = unzipSync(fs.readFileSync(out))
    const document = strFromU8(entries['word/document.xml'])
    const styles = strFromU8(entries['word/styles.xml'])
    const style = (id: string): string => new RegExp(`<w:style [^>]*w:styleId="${id}"[^]*?</w:style>`).exec(styles)?.[0] ?? ''
    expect(style('Heading1')).toContain('<w:bottom w:val="single" w:sz="12" w:space="1" w:color="D0D7DE" />')
    expect(style('Heading3')).not.toContain('<w:pBdr>')
    expect(style('BlockText')).toContain('<w:left w:val="dashed"')
    // Alerts are not targeted: they keep their own coloured bar.
    expect(document).toContain('<w:pStyle w:val="AlertWarning" />')
    expect(style('AlertWarning')).toContain('w:color="9A6700"')
    expect(document).toContain('<w:jc w:val="right" />')
    // Table cells drawn with the frame line, in black.
    expect(style('Table')).toContain('<w:insideH w:val="dashed" w:sz="12" w:space="0" w:color="000000" />')
    expect(style('Table')).toMatch(/<w:tblStylePr w:type="firstRow">[^]*<w:bottom w:val="dashed" w:sz="12"/)
    expect(style('BlockText')).toContain('w:color="000000"')
  })

  test('styles the OpenDocument table cells the same way', async() => {
    test.skip(!hasPandoc, 'pandoc is not installed')
    const out = path.join(outDir, 'doc.odt')
    await app.evaluate(({ dialog }, target) => {
      ;(dialog as unknown as { showSaveDialog: unknown }).showSaveDialog = async() => ({ canceled: false, filePath: target })
    }, out)
    await sendIpcToRenderer(app, 'mt::export-with-pandoc', 'odt')
    await expect.poll(() => fs.existsSync(out) && fs.statSync(out).size > 0, { timeout: 30000 }).toBe(true)
    await page.waitForTimeout(500)
    const content = strFromU8(unzipSync(fs.readFileSync(out))['content.xml'])
    expect(content.match(/fo:border="1.5pt dashed #000000" fo:padding="0.1cm"/g)).toHaveLength(2)
    expect(content).toMatch(/style:family="table">\s*<style:table-properties table:align="right"/)
  })
})
