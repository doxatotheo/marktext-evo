import { app } from 'electron'
import EnvPaths from 'common/envPaths'
import { ensureDirSync } from 'common/filesystem'
import {
  defaultUserDataPath,
  importableEntries,
  isImportAnswered,
  legacyUserDataPath
} from './userDataDir'

class AppPaths extends EnvPaths {
  /** MarkText's folder, while the offer to import its settings is still unanswered. */
  public readonly legacyUserDataPath: string | null

  /**
   * Configure and sets all application paths.
   *
   * @param userDataPath The user data path or empty string for default.
   */
  constructor(userDataPath: string = '') {
    let legacyPath: string | null = null
    if (!userDataPath) {
      const appDataPath = app.getPath('appData')
      userDataPath = defaultUserDataPath(appDataPath)
      const legacy = legacyUserDataPath(appDataPath)
      if (!isImportAnswered(userDataPath) && importableEntries(legacy).length) {
        legacyPath = legacy
      }
    }

    super(userDataPath)
    this.legacyUserDataPath = legacyPath

    // Changing the user data directory is only allowed during application bootstrap.
    // It must also precede requestSingleInstanceLock, whose lock lives in this folder.
    app.setPath('userData', this.electronUserDataPath)
  }
}

export const ensureAppDirectoriesSync = (paths: AppPaths): void => {
  ensureDirSync(paths.userDataPath)
  ensureDirSync(paths.logPath)
  // TODO(sessions): enable this...
  // ensureDirSync(paths.electronUserDataPath)
  // ensureDirSync(paths.globalStorage)
  // ensureDirSync(paths.preferencesPath)
  // ensureDirSync(paths.sessionsPath)
}

export default AppPaths
