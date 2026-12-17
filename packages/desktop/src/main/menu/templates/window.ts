import { Menu, type BrowserWindow, type MenuItemConstructorOptions } from 'electron'
import { minimizeWindow, toggleAlwaysOnTop } from '../actions/window'
import { isOsx } from '../../config'
import { t } from '../../i18n'
import type Keybindings from '../../keyboard/shortcutHandler'

export default function(keybindings: Keybindings): MenuItemConstructorOptions {
  const submenu: MenuItemConstructorOptions[] = [
    {
      label: t('menu.window.minimize'),
      accelerator: keybindings.getAccelerator('window.minimize') ?? undefined,
      click(_menuItem, browserWindow) {
        minimizeWindow(browserWindow as BrowserWindow | undefined)
      }
    },
    {
      id: 'alwaysOnTopMenuItem',
      label: t('menu.window.alwaysOnTop'),
      type: 'checkbox',
      accelerator: keybindings.getAccelerator('window.toggle-always-on-top') ?? undefined,
      click(_menuItem, browserWindow) {
        toggleAlwaysOnTop(browserWindow as BrowserWindow | undefined)
      }
    }
  ]

  const menu: MenuItemConstructorOptions = {
    label: t('menu.window.title'),
    role: 'window',
    submenu
  }

  if (isOsx) {
    submenu.push({ type: 'separator' }, {
      label: t('menu.window.bringAllToFront'),
      click() {
        Menu.sendActionToFirstResponder('arrangeInFront:')
      }
    })
  }
  return menu
}
