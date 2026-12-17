import { expect, test } from '@playwright/test'
import type { ElectronApplication, Page } from 'playwright'
import {
  clickMenuById,
  getMarkdownContent,
  launchWithMarkdown,
  placeCaretInEditor,
  sendIpcToRenderer,
  setSourceMarkdown
} from './helpers'

// Menu bar since the reorganisation: an Insert menu, colours in Format,
// Theme/zoom in View; the context menu's table entries use the same IPC.

const selectWholeBlock = async(page: Page, selector: string): Promise<void> => {
  await page.evaluate((sel) => {
    const root = document.querySelector('.editor-component') as HTMLElement
    const target = document.querySelector(sel)
    if (!root || !target) throw new Error(`nothing matches ${sel}`)
    root.focus()
    const range = document.createRange()
    range.selectNodeContents(target)
    const selection = window.getSelection()
    if (!selection) throw new Error('no selection')
    selection.removeAllRanges()
    selection.addRange(range)
    document.dispatchEvent(new Event('selectionchange'))
    root.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowRight', bubbles: true }))
  }, selector)
  await page.waitForTimeout(150)
}

test.describe('Insert menu, colours and table editing', () => {
  let app: ElectronApplication
  let page: Page

  test.beforeAll(async() => {
    const launched = await launchWithMarkdown('seed\n')
    app = launched.app
    page = launched.page
  })

  test.afterAll(async() => {
    if (app) await app.close()
  })

  test('the menu bar has Insert between Edit and Format, and Theme under View', async() => {
    const layout = await app.evaluate(({ Menu }) => {
      const menu = Menu.getApplicationMenu()
      if (!menu) throw new Error('no application menu')
      const submenuIds = (id: string): string[] =>
        menu.getMenuItemById(id)?.submenu?.items.map((item) => item.id).filter(Boolean) ?? []
      return {
        topLevel: menu.items.map((item) => item.label),
        insert: submenuIds('insertMenuEntry'),
        paragraph: submenuIds('paragraphMenuEntry'),
        format: submenuIds('formatMenuItem'),
        themeInView: menu.items.some((top) => top.submenu?.items.some((item) => item.id === 'themeMenu'))
      }
    })
    const insertAt = layout.topLevel.findIndex((label) => /Insert/.test(label))
    expect(insertAt).toBeGreaterThan(0)
    expect(layout.insert).toEqual(expect.arrayContaining([
      'tableMenuItem', 'imageMenuItem', 'hyperlinkMenuItem', 'codeFencesMenuItem', 'diagramMenuItem',
      'frontMatterMenuItem', 'insertParagraphBeforeMenuItem', 'createParagraphMenuItem'
    ]))
    expect(layout.paragraph).not.toContain('tableMenuItem')
    expect(layout.paragraph).toEqual(expect.arrayContaining(['duplicateMenuItem', 'deleteParagraphMenuItem']))
    expect(layout.format).toEqual(expect.arrayContaining(['textColorMenuItem', 'backgroundColorMenuItem']))
    expect(layout.format).not.toContain('imageMenuItem')
    expect(layout.themeInView).toBe(true)
  })

  test('colouring a whole heading from the Format menu keeps it a heading', async() => {
    await setSourceMarkdown(page, app, '# Titre bleu\n\ntexte\n')
    await selectWholeBlock(page, '.editor-component h1 .mu-atxheading-content')
    await clickMenuById(app, 'textColor-blueMenuItem')
    await expect.poll(() => getMarkdownContent(page, app)).toBe(
      '# <span style="color:#3370ff">Titre bleu</span>\n\ntexte\n'
    )
  })

  test('a background colour from the Format menu wraps the selected text', async() => {
    await setSourceMarkdown(page, app, 'surligne\n')
    await selectWholeBlock(page, '.editor-component span.mu-paragraph-content')
    await clickMenuById(app, 'backgroundColor-yellowMenuItem')
    await expect.poll(() => getMarkdownContent(page, app)).toBe(
      '<span style="background-color:#fff3c4">surligne</span>\n'
    )
  })

  test('Insert > Diagram > Mermaid turns an empty paragraph into a mermaid block', async() => {
    await setSourceMarkdown(page, app, '\n')
    await placeCaretInEditor(page)
    await clickMenuById(app, 'diagram-mermaidMenuItem')
    await expect.poll(() => getMarkdownContent(page, app)).toMatch(/^```mermaid\n/)
  })

  test('the table row and column actions edit the table under the caret', async() => {
    await setSourceMarkdown(page, app, '| a | b |\n| --- | --- |\n| 1 | 2 |\n')
    await page.locator('.editor-component td .mu-table-cell-content', { hasText: /^1$/ }).click()
    await page.waitForTimeout(150)
    await sendIpcToRenderer(app, 'mt::editor-table-action', { action: 'insert', target: 'row', location: 'next' })
    await sendIpcToRenderer(app, 'mt::editor-table-action', { action: 'remove', target: 'column', location: 'current' })
    await expect.poll(async() => (await getMarkdownContent(page, app)).replace(/ +/g, ' ')).toBe(
      '| b |\n| --- |\n| 2 |\n| |\n'
    )
  })

  test('"every heading of this level" colours all headings of the caret level, not the file', async() => {
    const markdown = '## Un\n\ntexte\n\n## Deux\n\n### Trois\n'
    await setSourceMarkdown(page, app, markdown)
    const enabled = (): Promise<boolean> => app.evaluate(({ Menu }) =>
      Menu.getApplicationMenu()?.getMenuItemById('textColor-headingLevelMenuItem')?.enabled === true)

    await page.locator('.editor-component p .mu-paragraph-content', { hasText: 'texte' }).click()
    await expect.poll(enabled).toBe(false)
    await page.locator('.editor-component h2 .mu-atxheading-content', { hasText: 'Deux' }).click()
    await expect.poll(enabled).toBe(true)

    await clickMenuById(app, 'textColor-heading-blueMenuItem')
    await clickMenuById(app, 'backgroundColor-heading-yellowMenuItem')
    const looks = (): Promise<string[]> => page.evaluate(() =>
      [...document.querySelectorAll('.editor-component :is(h2, h3)')].map((heading) => {
        const style = getComputedStyle(heading)
        return `${heading.tagName} ${style.color} ${style.backgroundColor}`
      }))
    await expect.poll(looks).toEqual([
      'H2 rgb(51, 112, 255) rgb(255, 243, 196)',
      'H2 rgb(51, 112, 255) rgb(255, 243, 196)',
      expect.stringMatching(/^H3 (?!rgb\(51, 112, 255\))/)
    ])
    expect(await getMarkdownContent(page, app)).toBe(markdown)

    // Back to the theme's colours.
    await page.locator('.editor-component h2 .mu-atxheading-content', { hasText: 'Un' }).click()
    await expect.poll(enabled).toBe(true)
    await clickMenuById(app, 'textColor-heading-noneMenuItem')
    await clickMenuById(app, 'backgroundColor-heading-noneMenuItem')
    await expect.poll(async() => (await looks())[0]).not.toContain('51, 112, 255')
  })

  // Selecting heading text reveals the `###` marker and re-renders the line; the
  // format toolbar used to measure the detached range and jump to the window's
  // top-left corner, over the title bar's menu button.
  test('the format toolbar stays above a heading selected with the mouse', async() => {
    await setSourceMarkdown(page, app, 'Un paragraphe.\n\n### Critères de choix :\n\nTexte.\n')
    const heading = page.locator('.editor-component h3 .mu-atxheading-content')
    const box = await heading.boundingBox()
    if (!box) throw new Error('heading not rendered')
    await page.mouse.move(box.x + 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width - 2, box.y + box.height / 2, { steps: 8 })
    await page.mouse.up()
    const toolbar = page.locator('.mu-format-picker')
    await expect(toolbar).toBeVisible()
    await expect.poll(async() => {
      const rect = await toolbar.boundingBox()
      return !!rect && rect.x > box.x - 150 && rect.y + rect.height <= box.y + 2 && rect.y > box.y - 120
    }).toBe(true)
  })

  // Alt+- and Alt+0 are typed without Shift on the usual layouts; Alt+Plus is
  // not (Shift+= or Shift+1), so the injected chord checks the two others.
  test('Alt+- zooms out and Alt+0 resets the zoom (Linux and Windows)', async() => {
    test.skip(process.platform === 'darwin', 'macOS uses Ctrl+Cmd+- and Ctrl+Cmd+0')
    const press = async(key: string): Promise<void> => {
      const win = await app.browserWindow(page)
      await win.evaluate((window, keyCode) => {
        window.webContents.sendInputEvent({ type: 'keyDown', keyCode, modifiers: ['alt'] })
        window.webContents.sendInputEvent({ type: 'keyUp', keyCode, modifiers: ['alt'] })
      }, key)
    }
    const zoom = async(): Promise<number> =>
      (await app.browserWindow(page)).evaluate((window) => window.webContents.getZoomFactor())

    await placeCaretInEditor(page)
    await press('-')
    await expect.poll(zoom).toBeCloseTo(0.875, 3)
    await press('0')
    await expect.poll(zoom).toBeCloseTo(1, 3)
  })
})
