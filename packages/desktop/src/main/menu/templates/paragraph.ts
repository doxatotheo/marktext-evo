import { type BrowserWindow, type MenuItemConstructorOptions } from 'electron'
import * as actions from '../actions/paragraph'
import { editorDeleteParagraph, editorDuplicate } from '../actions/blocks'
import { COMMANDS } from '../../commands'
import { t } from '../../i18n'
import type Keybindings from '../../keyboard/shortcutHandler'
import type Preference from '../../preferences'

export default function(
  keybindings: Keybindings,
  userPreference: Preference
): MenuItemConstructorOptions {
  const githubAlerts = userPreference.getItem<boolean>('githubAlerts') === true

  // The current block's kind and level. What adds something new is in the Insert menu.
  return {
    id: 'paragraphMenuEntry',
    label: t('menu.paragraph.title'),
    submenu: [
      {
        id: 'paragraphMenuItem',
        label: t('menu.paragraph.paragraph'),
        type: 'checkbox',
        accelerator: keybindings.getAccelerator('paragraph.paragraph') ?? undefined,
        click(_menuItem, focusedWindow) {
          actions.paragraph(focusedWindow as BrowserWindow | undefined)
        }
      },
      {
        id: 'heading1MenuItem',
        label: t('menu.paragraph.heading1'),
        type: 'checkbox',
        accelerator: keybindings.getAccelerator('paragraph.heading-1') ?? undefined,
        click(_menuItem, focusedWindow) {
          actions.heading1(focusedWindow as BrowserWindow | undefined)
        }
      },
      {
        id: 'heading2MenuItem',
        label: t('menu.paragraph.heading2'),
        type: 'checkbox',
        accelerator: keybindings.getAccelerator('paragraph.heading-2') ?? undefined,
        click(_menuItem, focusedWindow) {
          actions.heading2(focusedWindow as BrowserWindow | undefined)
        }
      },
      {
        id: 'heading3MenuItem',
        label: t('menu.paragraph.heading3'),
        type: 'checkbox',
        accelerator: keybindings.getAccelerator('paragraph.heading-3') ?? undefined,
        click(_menuItem, focusedWindow) {
          actions.heading3(focusedWindow as BrowserWindow | undefined)
        }
      },
      {
        id: 'heading4MenuItem',
        label: t('menu.paragraph.heading4'),
        type: 'checkbox',
        accelerator: keybindings.getAccelerator('paragraph.heading-4') ?? undefined,
        click(_menuItem, focusedWindow) {
          actions.heading4(focusedWindow as BrowserWindow | undefined)
        }
      },
      {
        id: 'heading5MenuItem',
        label: t('menu.paragraph.heading5'),
        type: 'checkbox',
        accelerator: keybindings.getAccelerator('paragraph.heading-5') ?? undefined,
        click(_menuItem, focusedWindow) {
          actions.heading5(focusedWindow as BrowserWindow | undefined)
        }
      },
      {
        id: 'heading6MenuItem',
        label: t('menu.paragraph.heading6'),
        type: 'checkbox',
        accelerator: keybindings.getAccelerator('paragraph.heading-6') ?? undefined,
        click(_menuItem, focusedWindow) {
          actions.heading6(focusedWindow as BrowserWindow | undefined)
        }
      },
      {
        type: 'separator'
      },
      {
        id: 'upgradeHeadingMenuItem',
        label: t('menu.paragraph.promoteHeading'),
        accelerator: keybindings.getAccelerator('paragraph.upgrade-heading') ?? undefined,
        click(_menuItem, focusedWindow) {
          actions.increaseHeading(focusedWindow as BrowserWindow | undefined)
        }
      },
      {
        id: 'degradeHeadingMenuItem',
        label: t('menu.paragraph.demoteHeading'),
        accelerator: keybindings.getAccelerator('paragraph.degrade-heading') ?? undefined,
        click(_menuItem, focusedWindow) {
          actions.degradeHeading(focusedWindow as BrowserWindow | undefined)
        }
      },
      {
        type: 'separator'
      },
      {
        id: 'orderListMenuItem',
        label: t('menu.paragraph.orderedList'),
        type: 'checkbox',
        accelerator: keybindings.getAccelerator('paragraph.order-list') ?? undefined,
        click(_menuItem, focusedWindow) {
          actions.orderedList(focusedWindow as BrowserWindow | undefined)
        }
      },
      {
        id: 'bulletListMenuItem',
        label: t('menu.paragraph.bulletList'),
        type: 'checkbox',
        accelerator: keybindings.getAccelerator('paragraph.bullet-list') ?? undefined,
        click(_menuItem, focusedWindow) {
          actions.bulletList(focusedWindow as BrowserWindow | undefined)
        }
      },
      {
        id: 'taskListMenuItem',
        label: t('menu.paragraph.taskList'),
        type: 'checkbox',
        accelerator: keybindings.getAccelerator('paragraph.task-list') ?? undefined,
        click(_menuItem, focusedWindow) {
          actions.taskList(focusedWindow as BrowserWindow | undefined)
        }
      },
      {
        id: 'looseListItemMenuItem',
        label: t('menu.paragraph.looseListItem'),
        type: 'checkbox',
        accelerator: keybindings.getAccelerator('paragraph.loose-list-item') ?? undefined,
        click(_menuItem, focusedWindow) {
          actions.looseListItem(focusedWindow as BrowserWindow | undefined)
        }
      },
      {
        type: 'separator'
      },
      {
        id: 'quoteBlockMenuItem',
        label: t('menu.paragraph.quoteBlock'),
        type: 'checkbox',
        accelerator: keybindings.getAccelerator('paragraph.quote-block') ?? undefined,
        click(_menuItem, focusedWindow) {
          actions.quoteBlock(focusedWindow as BrowserWindow | undefined)
        }
      },
      ...(githubAlerts
        ? [
          {
            id: 'githubAlertsMenuItem',
            label: t('menu.paragraph.githubAlerts'),
            submenu: ['NOTE', 'TIP', 'IMPORTANT', 'WARNING', 'CAUTION'].map((type) => ({
              id: `githubAlert${type}MenuItem`,
              label: type,
              type: 'checkbox' as const,
              click(_menuItem: unknown, focusedWindow: unknown) {
                actions.githubAlert(focusedWindow as BrowserWindow | undefined, type)
              }
            }))
          }
        ]
        : []),
      {
        type: 'separator'
      },
      {
        id: 'duplicateMenuItem',
        label: t('menu.edit.duplicate'),
        accelerator: keybindings.getAccelerator(COMMANDS.EDIT_DUPLICATE) ?? undefined,
        click(_menuItem, focusedWindow) {
          editorDuplicate(focusedWindow as BrowserWindow | undefined)
        }
      },
      {
        id: 'deleteParagraphMenuItem',
        label: t('menu.edit.deleteParagraph'),
        accelerator: keybindings.getAccelerator(COMMANDS.EDIT_DELETE_PARAGRAPH) ?? undefined,
        click(_menuItem, focusedWindow) {
          editorDeleteParagraph(focusedWindow as BrowserWindow | undefined)
        }
      }
    ]
  }
}
