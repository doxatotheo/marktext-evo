import { expect, test } from '@playwright/test'
import type { ElectronApplication, Page } from 'playwright'
import { spawnSync } from 'node:child_process'
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import { strFromU8, unzipSync } from 'fflate'
import { launchWithMarkdown, sendIpcToRenderer } from './helpers'

// File › Export › Word / OpenDocument: the files carry the editor's text font,
// A4 pages and framed tables whose columns follow their content. Needs pandoc.

const hasPandoc = spawnSync('pandoc', ['--version']).status === 0

const DOC =
  '# Titre\n\n' +
  '| Référence | Remarque |\n' +
  '|---|---|\n' +
  `| Jn 1.1 | ${'Une remarque nettement plus longue que la référence. '.repeat(3)} |\n`

const stubSaveDialog = async(app: ElectronApplication, savePath: string): Promise<void> => {
  await app.evaluate(({ dialog }, target) => {
    ;(dialog as unknown as { showSaveDialog: unknown }).showSaveDialog = async() => ({
      canceled: false,
      filePath: target
    })
  }, savePath)
}

const waitForFile = async(page: Page, filePath: string): Promise<Uint8Array> => {
  await expect.poll(() => fs.existsSync(filePath) && fs.statSync(filePath).size > 0, { timeout: 30000 }).toBe(true)
  // The ODT is rewritten once pandoc is done; wait for the success notice too.
  await page.waitForTimeout(500)
  return fs.readFileSync(filePath)
}

test.describe('Word and OpenDocument export', () => {
  test.skip(!hasPandoc, 'pandoc is not installed')

  let app: ElectronApplication
  let page: Page
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mt-e2e-docx-'))

  test.beforeAll(async() => {
    const launched = await launchWithMarkdown(DOC)
    app = launched.app
    page = launched.page
    await page.evaluate(() => {
      window.electron.ipcRenderer.send('mt::set-user-preference', {
        editorFontFamily: '"EB Garamond", serif',
        headingFontFamily: ''
      })
    })
  })

  test.afterAll(async() => {
    if (app) await app.close()
    fs.rmSync(outDir, { recursive: true, force: true })
  })

  test('DOCX uses the editor font, an A4 page and a framed, content-sized table', async() => {
    const out = path.join(outDir, 'doc.docx')
    await stubSaveDialog(app, out)
    await sendIpcToRenderer(app, 'mt::export-with-pandoc', 'docx')

    const entries = unzipSync(await waitForFile(page, out))
    const styles = strFromU8(entries['word/styles.xml'])
    const document = strFromU8(entries['word/document.xml'])
    expect(styles).toContain('w:ascii="EB Garamond"')
    expect(styles).toContain('<w:tblBorders>')
    expect(document).toMatch(/<w:pgSz (?=[^>]*w:w="11906")(?=[^>]*w:h="16838")[^>]*\/>/)
    const columns = [...document.matchAll(/<w:gridCol w:w="(\d+)"/g)].map((match) => Number(match[1]))
    expect(columns[1]).toBeGreaterThan(columns[0] * 2)
  })

  test('ODT uses the editor font, an A4 page and framed table cells', async() => {
    const out = path.join(outDir, 'doc.odt')
    await stubSaveDialog(app, out)
    await sendIpcToRenderer(app, 'mt::export-with-pandoc', 'odt')

    await waitForFile(page, out)
    await expect.poll(() => {
      const content = strFromU8(unzipSync(fs.readFileSync(out))['content.xml'])
      return /style:name="TableRowCell"[^]*?fo:border="0.5pt solid #a6a6a6"/.test(content)
    }, { timeout: 10000 }).toBe(true)
    const styles = strFromU8(unzipSync(fs.readFileSync(out))['styles.xml'])
    expect(styles).toContain('style:font-name="EB Garamond"')
    expect(styles).toContain('fo:page-width="21cm"')
  })
})
