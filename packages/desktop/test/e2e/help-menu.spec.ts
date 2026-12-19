import { expect, test } from '@playwright/test'
import { clickMenuById, launchElectron } from './helpers'

test('the Markdown reference opens locally in the interface language', async() => {
  const { app, page } = await launchElectron([], { preferences: { language: 'fr' } })
  try {
    await clickMenuById(app, 'helpMarkdownReferenceMenuItem')
    await expect(page.locator('.tabs-container li.active')).toContainText('markdown-syntax.fr.md')
    await expect(page.locator('h1').first()).toContainText('Syntaxe Markdown')
    const image = page.locator('img[alt="Marktext_Evo"]').first()
    await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
  } finally {
    await app.close()
  }
})

test('the About dialog credits MarkText under the fork copyright', async() => {
  test.skip(process.platform === 'darwin', 'About lives in the application menu on macOS')
  const { app, page } = await launchElectron([], { preferences: { language: 'fr' } })
  try {
    await clickMenuById(app, 'helpAboutMenuItem')
    const dialog = page.locator('.about-dialog')
    await expect(dialog.locator('.title')).toHaveText('Marktext_Evo')
    await expect(dialog).toContainText('Basé sur MarkText')
    await expect(dialog).toContainText(/Copyright © 2026(-\d{4})? hervel/)
    await expect(dialog.locator('.original')).toContainText('Luo Ran et les contributeurs de MarkText — licence MIT')
    await expect(dialog).not.toContainText('Contributeurs aux droits')
  } finally {
    await app.close()
  }
})
