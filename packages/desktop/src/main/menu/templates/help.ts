import path from 'path'
import { shell, type BrowserWindow, type MenuItemConstructorOptions } from 'electron'
import { isFile } from 'common/filesystem'
import * as actions from '../actions/help'
import { checkUpdates } from '../actions/marktext'
import { GITHUB_REPO_URL, ORIGINAL_REPO_URL } from '../../config'
import { t } from '../../i18n'

export const isUpdatable = (): boolean => {
  // TODO: If not updatable, allow to check whether there is a new version available.

  const resFile = isFile(path.join(process.resourcesPath, 'app-update.yml'))
  if (!resFile) {
    return false
  } else if (process.env.APPIMAGE) {
    return true
  } else if (process.platform === 'win32' && isFile(path.join(process.resourcesPath, 'md.ico'))) {
    // Windows is a little but tricky. The update resource file is always available and
    // there is no way to check the target type at runtime (electron-builder#4119).
    // As workaround we check whether "md.ico" exists that is only included in the setup.
    return true
  }

  return false
}

export default function(): MenuItemConstructorOptions {
  // Marktext_Evo is a fork: its own repository receives bug reports, and the
  // only link back to MarkText credits the original project.
  const submenu: MenuItemConstructorOptions[] = [
    {
      id: 'helpMarkdownReferenceMenuItem',
      label: t('menu.help.markdownReference'),
      click(_menuItem, browserWindow) {
        actions.openMarkdownReference(browserWindow as BrowserWindow | undefined)
      }
    },
    {
      type: 'separator'
    },
    {
      label: t('menu.help.reportBug'),
      click() {
        shell.openExternal(`${GITHUB_REPO_URL}/issues`)
      }
    },
    {
      label: t('menu.help.viewSource'),
      click() {
        shell.openExternal(GITHUB_REPO_URL)
      }
    },
    {
      label: t('menu.help.license'),
      click() {
        shell.openExternal(`${GITHUB_REPO_URL}/blob/main/LICENSE`)
      }
    },
    {
      type: 'separator'
    },
    {
      label: t('menu.help.honorOriginal'),
      click() {
        shell.openExternal(ORIGINAL_REPO_URL)
      }
    }
  ]

  const helpMenu: MenuItemConstructorOptions = {
    label: t('menu.help.help'),
    role: 'help',
    submenu
  }

  if (isUpdatable()) {
    submenu.push(
      {
        type: 'separator'
      },
      {
        label: t('menu.help.checkUpdates'),
        click(_menuItem, browserWindow) {
          checkUpdates((browserWindow as BrowserWindow | undefined) ?? null)
        }
      }
    )
  }

  if (process.platform !== 'darwin') {
    submenu.push(
      {
        type: 'separator'
      },
      {
        id: 'helpAboutMenuItem',
        label: t('menu.help.about'),
        click(_menuItem, browserWindow) {
          actions.showAboutDialog(browserWindow as BrowserWindow | undefined)
        }
      }
    )
  }
  return helpMenu
}
