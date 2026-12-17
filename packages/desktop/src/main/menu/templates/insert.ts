import { type BrowserWindow, type MenuItemConstructorOptions } from 'electron'
import * as paragraphActions from '../actions/paragraph'
import * as formatActions from '../actions/format'
import { editorCreateParagraph } from '../actions/blocks'
import { COMMANDS } from '../../commands'
import { t } from '../../i18n'
import type Keybindings from '../../keyboard/shortcutHandler'
import type Preference from '../../preferences'

type Win = BrowserWindow | undefined

// Proper names stay as they are in every language; the two generic kinds are translated.
const DIAGRAMS: ReadonlyArray<{ type: paragraphActions.DiagramType, label: () => string }> = [
  { type: 'mermaid', label: () => 'Mermaid' },
  { type: 'plantuml', label: () => 'PlantUML' },
  { type: 'vega-lite', label: () => 'Vega-Lite' },
  { type: 'flowchart', label: () => t('menu.insert.flowchart') },
  { type: 'sequence', label: () => t('menu.insert.sequence') }
]

/**
 * Everything that adds something to the document. The block entries keep their
 * ids and checkbox state from the Paragraph and Format menus they came from, so
 * `updateSelectionMenus` still ticks the block under the caret.
 */
export default function(keybindings: Keybindings, userPreference: Preference): MenuItemConstructorOptions {
  // A math block writes `$$…$$`, which the editor no longer reads back once
  // pandoc's tex_math_dollars is off — so the entry goes away with it (#5446).
  const texMathDollars = userPreference.getItem<boolean>('texMathDollars') !== false

  return {
    id: 'insertMenuEntry',
    label: t('menu.insert.title'),
    submenu: [
      {
        id: 'tableMenuItem',
        label: t('menu.paragraph.table'),
        type: 'checkbox',
        accelerator: keybindings.getAccelerator('paragraph.table') ?? undefined,
        click(_menuItem, focusedWindow) {
          paragraphActions.table(focusedWindow as Win)
        }
      },
      {
        id: 'imageMenuItem',
        label: t('menu.format.image'),
        type: 'checkbox',
        accelerator: keybindings.getAccelerator('format.image') ?? undefined,
        click(_menuItem, focusedWindow) {
          formatActions.image(focusedWindow as Win)
        }
      },
      {
        id: 'hyperlinkMenuItem',
        label: t('menu.format.hyperlink'),
        type: 'checkbox',
        accelerator: keybindings.getAccelerator('format.hyperlink') ?? undefined,
        click(_menuItem, focusedWindow) {
          formatActions.hyperlink(focusedWindow as Win)
        }
      },
      {
        type: 'separator'
      },
      {
        id: 'horizontalLineMenuItem',
        label: t('menu.paragraph.horizontalRule'),
        type: 'checkbox',
        accelerator: keybindings.getAccelerator('paragraph.horizontal-line') ?? undefined,
        click(_menuItem, focusedWindow) {
          paragraphActions.horizontalLine(focusedWindow as Win)
        }
      },
      {
        id: 'codeFencesMenuItem',
        label: t('menu.paragraph.codeFences'),
        type: 'checkbox',
        accelerator: keybindings.getAccelerator('paragraph.code-fence') ?? undefined,
        click(_menuItem, focusedWindow) {
          paragraphActions.codeFence(focusedWindow as Win)
        }
      },
      ...(texMathDollars
        ? [
          {
            id: 'mathBlockMenuItem',
            label: t('menu.paragraph.mathBlock'),
            type: 'checkbox' as const,
            accelerator: keybindings.getAccelerator('paragraph.math-formula') ?? undefined,
            click(_menuItem: unknown, focusedWindow: unknown) {
              paragraphActions.mathFormula(focusedWindow as Win)
            }
          }
        ]
        : []),
      {
        id: 'htmlBlockMenuItem',
        label: t('menu.paragraph.htmlBlock'),
        type: 'checkbox',
        accelerator: keybindings.getAccelerator('paragraph.html-block') ?? undefined,
        click(_menuItem, focusedWindow) {
          paragraphActions.htmlBlock(focusedWindow as Win)
        }
      },
      {
        id: 'diagramMenuItem',
        label: t('menu.insert.diagram'),
        submenu: DIAGRAMS.map(({ type, label }) => ({
          id: `diagram-${type}MenuItem`,
          label: label(),
          click(_menuItem: unknown, focusedWindow: unknown) {
            paragraphActions.diagram(focusedWindow as Win, type)
          }
        }))
      },
      {
        id: 'frontMatterMenuItem',
        label: t('menu.paragraph.frontMatter'),
        type: 'checkbox',
        accelerator: keybindings.getAccelerator('paragraph.front-matter') ?? undefined,
        click(_menuItem, focusedWindow) {
          paragraphActions.frontMatter(focusedWindow as Win)
        }
      },
      {
        type: 'separator'
      },
      {
        id: 'insertParagraphBeforeMenuItem',
        label: t('menu.insert.paragraphBefore'),
        click(_menuItem, focusedWindow) {
          paragraphActions.insertParagraph(focusedWindow as Win, 'before')
        }
      },
      {
        id: 'createParagraphMenuItem',
        label: t('menu.insert.paragraphAfter'),
        accelerator: keybindings.getAccelerator(COMMANDS.EDIT_CREATE_PARAGRAPH) ?? undefined,
        click(_menuItem, focusedWindow) {
          editorCreateParagraph(focusedWindow as Win)
        }
      }
    ]
  }
}
