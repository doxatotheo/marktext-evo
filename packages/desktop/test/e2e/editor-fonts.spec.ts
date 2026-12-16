import { expect, test } from '@playwright/test'
import type { ElectronApplication, Page } from 'playwright'
import { launchWithMarkdown, sendIpcToRenderer } from './helpers'

// The text and heading fonts chosen in Preferences → Appearance: headings get
// their own font on screen, and with "Use the editor fonts" (on by default)
// the printed document uses the same text and heading fonts.

const DOC = '# Titre\n\nUn paragraphe de texte.\n'
const TEXT_FONT = '"EB Garamond"'
const HEADING_FONT = '"DejaVu Serif"'

const setPreference = async(page: Page, prefs: Record<string, unknown>): Promise<void> => {
  await page.evaluate((payload) => {
    window.electron.ipcRenderer.send('mt::set-user-preference', payload)
  }, prefs)
}

const fontOf = async(page: Page, selector: string): Promise<string> =>
  await page.evaluate((sel) => {
    const element = document.querySelector(sel)
    return element ? getComputedStyle(element).fontFamily : ''
  }, selector)

test.describe('editor text and heading fonts', () => {
  let app: ElectronApplication
  let page: Page

  test.beforeAll(async() => {
    const launched = await launchWithMarkdown(DOC)
    app = launched.app
    page = launched.page
  })

  test.afterAll(async() => {
    if (app) await app.close()
  })

  test('headings follow the text font until a heading font is set', async() => {
    await setPreference(page, { editorFontFamily: TEXT_FONT, headingFontFamily: '' })
    await expect.poll(() => fontOf(page, '.mu-container p')).toContain('EB Garamond')
    expect(await fontOf(page, '.mu-container h1')).toContain('EB Garamond')

    await setPreference(page, { headingFontFamily: HEADING_FONT })
    await expect.poll(() => fontOf(page, '.mu-container h1')).toMatch(/^"DejaVu Serif"/)
    expect(await fontOf(page, '.mu-container p')).toMatch(/^"EB Garamond"/)

    await setPreference(page, { headingFontFamily: '' })
    await expect.poll(() => fontOf(page, '.mu-container h1')).toMatch(/^"EB Garamond"/)
  })

  test('the printed document uses the editor fonts by default', async() => {
    await setPreference(page, { editorFontFamily: TEXT_FONT, headingFontFamily: HEADING_FONT })
    await expect.poll(() => fontOf(page, '.mu-container h1')).toMatch(/^"DejaVu Serif"/)

    // The save dialog never answers, so the print container stays mounted.
    await app.evaluate(({ dialog }) => {
      ;(dialog as unknown as { showSaveDialog: unknown }).showSaveDialog = () => new Promise(() => {})
    })
    await sendIpcToRenderer(app, 'mt::show-export-dialog', 'pdf')
    const confirm = page.locator('.print-settings-dialog .button-primary')
    await confirm.waitFor({ state: 'visible', timeout: 10000 })
    await confirm.click()
    await page.waitForSelector('article.print-container .markdown-body h1', { state: 'attached' })
    await page.emulateMedia({ media: 'print' })

    expect(await fontOf(page, 'article.print-container .markdown-body p')).toContain('EB Garamond')
    expect(await fontOf(page, 'article.print-container .markdown-body h1')).toContain('DejaVu Serif')
  })
})
