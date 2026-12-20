import fs from 'fs'
import path from 'path'

// Electron names the user data folder after package.json, whose `name` is still
// "marktext"; MarkText uses that folder, and its single instance lock lives in
// it, so Marktext_Evo picks its own.
export const USER_DATA_DIR_NAME = 'Marktext_Evo'
export const LEGACY_USER_DATA_DIR_NAME = 'marktext'

// What a user set up, as opposed to caches, sessions and logs. The legacy
// folder stays untouched, so whatever is left behind can still be copied by hand.
export const IMPORTED_ENTRIES = [
  'preferences.json',
  'keybindings.json',
  'dataCenter.json',
  'recently-used-documents.json',
  'Custom Dictionary.txt',
  'themes'
]

export const defaultUserDataPath = (appDataPath: string): string =>
  path.join(appDataPath, USER_DATA_DIR_NAME)

export const legacyUserDataPath = (appDataPath: string): string =>
  path.join(appDataPath, LEGACY_USER_DATA_DIR_NAME)

// Written once the import question is answered. The folder itself is no proof:
// Evo fills it while the question is still open, and an Evo killed then must ask again.
export const IMPORT_ANSWER_FILE = 'legacy-import.json'

export type ImportAnswer = 'imported' | 'skipped'

export const isImportAnswered = (userDataPath: string): boolean =>
  fs.existsSync(path.join(userDataPath, IMPORT_ANSWER_FILE))

export const recordImportAnswer = (userDataPath: string, answer: ImportAnswer): void => {
  fs.mkdirSync(userDataPath, { recursive: true })
  fs.writeFileSync(
    path.join(userDataPath, IMPORT_ANSWER_FILE),
    JSON.stringify({ answer, date: new Date().toISOString() }, null, 2)
  )
}

/** Entries of the legacy folder that an import would copy. */
export const importableEntries = (legacyDir: string): string[] =>
  IMPORTED_ENTRIES.filter((name) => fs.existsSync(path.join(legacyDir, name)))

const isInside = (child: string, parent: string): boolean => {
  const relative = path.relative(parent, child)
  return relative === '' || (!!relative && !relative.startsWith('..') && !path.isAbsolute(relative))
}

/** Points the image and screenshot folders kept in the old folder at the new one. */
const rebaseDataCenter = (file: string, legacyDir: string, targetDir: string): void => {
  let data: Record<string, unknown>
  try {
    data = JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return // copied as it is
  }
  let changed = false
  for (const [key, value] of Object.entries(data)) {
    if (typeof value === 'string' && path.isAbsolute(value) && isInside(value, legacyDir)) {
      data[key] = path.join(targetDir, path.relative(legacyDir, value))
      changed = true
    }
  }
  if (changed) fs.writeFileSync(file, JSON.stringify(data, null, '\t'))
}

/**
 * Copies the settings of the legacy folder into the target folder, replacing
 * the ones there, and returns the names copied.
 */
export const importLegacyUserData = (legacyDir: string, targetDir: string): string[] => {
  const copied: string[] = []
  fs.mkdirSync(targetDir, { recursive: true })
  for (const name of importableEntries(legacyDir)) {
    const source = path.join(legacyDir, name)
    const target = path.join(targetDir, name)
    if (fs.statSync(source).isDirectory()) {
      fs.cpSync(source, target, { recursive: true, force: true })
    } else {
      fs.copyFileSync(source, target)
    }
    copied.push(name)
  }
  if (copied.includes('dataCenter.json')) {
    rebaseDataCenter(path.join(targetDir, 'dataCenter.json'), legacyDir, targetDir)
  }
  return copied
}
