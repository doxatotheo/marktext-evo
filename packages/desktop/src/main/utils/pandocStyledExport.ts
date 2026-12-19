import { mkdtemp, readFile, rm, writeFile } from 'fs/promises'
import os from 'os'
import path from 'path'
import log from 'electron-log'
import { isFile } from 'common/filesystem'
import { listSystemFonts } from '../ipc/fonts'
import pandoc from './pandoc'
import type { BlockStyles } from 'common/blockStyles'
import {
  ALERTS_LUA,
  COLOR_SPANS_LUA,
  TABLE_WIDTHS_LUA,
  finishStyledExport,
  tableFrame,
  parsePandocVersion,
  pickFontFamily,
  styleReferenceDocument,
  type PandocHeadingColors,
  supportsTableWidthFilter,
  type PandocFonts,
  type StyledPandocTarget
} from './pandocStyling'

/** The editor's font stacks as Preferences store them (CSS syntax). */
export interface PandocFontStacks {
  text: string
  heading: string
  code: string
}

export interface StyledExportPlan {
  /** Arguments for `pandoc.toFile`. */
  extraArgs: string[]
  /** Runs on the written file. */
  finish: (outputPath: string) => Promise<void>
  /** Removes the temporary reference document and filter. */
  cleanup: () => Promise<void>
}

const resolveFonts = async(stacks: PandocFontStacks): Promise<PandocFonts> => {
  const installed = new Set(
    (await listSystemFonts()).map((name) => name.replace(/"/g, '').trim().toLowerCase())
  )
  return {
    text: pickFontFamily(stacks.text, installed),
    heading: pickFontFamily(stacks.heading, installed),
    code: pickFontFamily(stacks.code, installed)
  }
}

/**
 * Prepares a styled DOCX/ODT export. Every step is optional: when one fails the
 * export still runs, with pandoc's defaults for that part, and the reason is logged.
 * A user reference document replaces the generated one, styles and page included.
 */
export const prepareStyledExport = async(
  target: StyledPandocTarget,
  stacks: PandocFontStacks,
  userReference = '',
  headingColors?: PandocHeadingColors,
  blockStyles?: BlockStyles
): Promise<StyledExportPlan> => {
  const workDir = await mkdtemp(path.join(os.tmpdir(), 'marktext-pandoc-'))
  const extraArgs: string[] = []
  let generatedReference = false

  try {
    if (supportsTableWidthFilter(parsePandocVersion(await pandoc.versionBanner()))) {
      const filters = { 'table-widths.lua': TABLE_WIDTHS_LUA, 'colors.lua': COLOR_SPANS_LUA, 'alerts.lua': ALERTS_LUA }
      for (const [name, source] of Object.entries(filters)) {
        const filterPath = path.join(workDir, name)
        await writeFile(filterPath, source, 'utf8')
        extraArgs.push(`--lua-filter=${filterPath}`)
      }
    }
  } catch (err) {
    log.warn('pandoc Lua filters unavailable:', err)
  }

  const reference = userReference.trim()
  if (reference && isFile(reference)) {
    extraArgs.push(`--reference-doc=${reference}`)
  } else {
    if (reference) log.warn(`pandoc reference document not found, using the generated one: ${reference}`)
    try {
      const fonts = await resolveFonts(stacks)
      const styled = styleReferenceDocument(
        target,
        await pandoc.readDataFile(`reference.${target}`),
        fonts,
        headingColors,
        blockStyles
      )
      const referencePath = path.join(workDir, `reference.${target}`)
      await writeFile(referencePath, styled)
      extraArgs.push(`--reference-doc=${referencePath}`)
      generatedReference = true
    } catch (err) {
      log.warn('pandoc reference document could not be generated:', err)
    }
  }

  return {
    extraArgs,
    finish: async(outputPath: string): Promise<void> => {
      try {
        // A user reference keeps pandoc's own table cells: its author chose that look.
        const finished = finishStyledExport(target, await readFile(outputPath), {
          tableBorders: generatedReference,
          tableAlign: generatedReference ? blockStyles?.tableAlign : undefined,
          tableFrame: generatedReference && blockStyles ? tableFrame(blockStyles) : null
        })
        await writeFile(outputPath, finished)
      } catch (err) {
        log.warn(`could not finish the ${target} export (colours, table borders):`, err)
      }
    },
    cleanup: async(): Promise<void> => {
      await rm(workDir, { recursive: true, force: true })
    }
  }
}
