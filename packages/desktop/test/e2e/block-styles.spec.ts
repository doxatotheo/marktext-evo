import { expect, test } from '@playwright/test'
import type { ElectronApplication, Page } from 'playwright'
import { spawnSync } from 'node:child_process'
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import { strFromU8, unzipSync } from 'fflate'
import { launchWithMarkdown, sendIpcToRenderer } from './helpers'

// Preferences › Appearance › Lines, frames and tables: the rule under headings,
// the frame of quotes / alerts / code and the table position, applied to the
// editor and to the Word export. Stored as preferences, never in the file.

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
      frameTargets: ['blockquote'],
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
  })
})
