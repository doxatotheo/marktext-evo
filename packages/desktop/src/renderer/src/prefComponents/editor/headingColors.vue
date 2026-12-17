<template>
  <setting-row
    class="pref-heading-colors"
    :description="description"
    :notes="notes"
    wide
  >
    <template #default="{ descriptionId }">
      <div
        class="heading-colors"
        role="group"
        :aria-label="description"
        :aria-describedby="descriptionId"
      >
        <el-checkbox
          id="setting-headingColorsSame"
          :model-value="same"
          @update:model-value="setSame"
        >
          {{ t('preferences.editor.textEditor.headingColorsSame') }}
        </el-checkbox>
        <div class="heading-colors__grid">
          <span />
          <span class="heading-colors__column">{{ t('menu.format.textColor') }}</span>
          <span class="heading-colors__column">{{ t('menu.format.backgroundColor') }}</span>
          <template
            v-for="row in rows"
            :key="row.level"
          >
            <span
              class="heading-colors__sample"
              :style="sampleStyle(row.level)"
            >{{ row.label }}</span>
            <el-select
              :model-value="toOption(colors[row.level - 1])"
              :aria-label="`${row.label} — ${t('menu.format.textColor')}`"
              popper-class="pref-dropdown"
              @update:model-value="(value: string) => choose('headingColors', row.level, value)"
            >
              <el-option
                v-for="option in textOptions"
                :key="option.value"
                :label="option.label"
                :value="option.value"
              >
                <span
                  class="heading-colors__swatch"
                  :style="{ backgroundColor: option.swatch }"
                />{{ option.label }}
              </el-option>
            </el-select>
            <el-select
              :model-value="toOption(backgrounds[row.level - 1])"
              :aria-label="`${row.label} — ${t('menu.format.backgroundColor')}`"
              popper-class="pref-dropdown"
              @update:model-value="(value: string) => choose('headingBackgrounds', row.level, value)"
            >
              <el-option
                v-for="option in backgroundOptions"
                :key="option.value"
                :label="option.label"
                :value="option.value"
              >
                <span
                  class="heading-colors__swatch"
                  :style="{ backgroundColor: option.swatch }"
                />{{ option.label }}
              </el-option>
            </el-select>
          </template>
        </div>
      </div>
    </template>
  </setting-row>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useI18n } from 'vue-i18n'
import SettingRow from '../common/settingRow.vue'
import { usePreferencesStore } from '@/store/preferences'
import {
  BACKGROUND_COLORS,
  HEADING_LEVELS,
  TEXT_COLORS,
  editorHeadingColors,
  normalizeHeadingColors,
  type PaletteColor
} from 'common/colors'
import { isDarkThemeId } from 'common/theme'

defineProps<{ description: string; notes?: string }>()

const { t } = useI18n()
const preferenceStore = usePreferencesStore()
const { headingColors, headingBackgrounds, theme } = storeToRefs(preferenceStore)

// el-select treats '' as "nothing selected", so "theme / none" has its own value.
const NONE = 'none'
const toOption = (color: string): string => color || NONE

const colors = computed(() => normalizeHeadingColors(headingColors.value))
const backgrounds = computed(() => normalizeHeadingColors(headingBackgrounds.value))

const allEqual = (list: string[]): boolean => list.every((entry) => entry === list[0])
const same = ref(allEqual(colors.value) && allEqual(backgrounds.value) && !!(colors.value[0] || backgrounds.value[0]))

const rows = computed(() =>
  same.value
    ? [{ level: 1, label: t('preferences.editor.textEditor.headingAllLevels') }]
    : HEADING_LEVELS.map((level) => ({
      level,
      label: t('preferences.editor.textEditor.headingLevel', { level })
    }))
)

const paletteOptions = (palette: readonly PaletteColor[], resetLabel: string) => [
  { value: NONE, label: resetLabel, swatch: 'transparent' },
  ...palette.map(({ name, value }) => ({ value, label: t(`menu.format.colors.${name}`), swatch: value }))
]
const textOptions = computed(() =>
  paletteOptions(TEXT_COLORS, t('preferences.editor.textEditor.headingColorAuto'))
)
const backgroundOptions = computed(() =>
  paletteOptions(BACKGROUND_COLORS, t('menu.format.colors.noBackground'))
)

// The sample shows the heading as the editor will, toned down on a dark theme.
const sampleStyle = (level: number): Record<string, string> => {
  const shown = editorHeadingColors(colors.value, backgrounds.value, isDarkThemeId(theme.value))
  return {
    color: shown.headingColors[level - 1] || 'inherit',
    backgroundColor: shown.headingBackgrounds[level - 1] || 'transparent'
  }
}

const save = (type: 'headingColors' | 'headingBackgrounds', value: string[]): void => {
  preferenceStore.SET_SINGLE_PREFERENCE({ type, value })
}

const choose = (type: 'headingColors' | 'headingBackgrounds', level: number, option: string): void => {
  const color = option === NONE ? '' : option
  const next = [...(type === 'headingColors' ? colors.value : backgrounds.value)]
  if (same.value) next.fill(color)
  else next[level - 1] = color
  save(type, next)
}

// "Same for every level" spreads the first level's choice over the others.
const setSame = (value: string | number | boolean): void => {
  same.value = !!value
  if (!same.value) return
  if (!allEqual(colors.value)) save('headingColors', colors.value.map(() => colors.value[0]))
  if (!allEqual(backgrounds.value)) save('headingBackgrounds', backgrounds.value.map(() => backgrounds.value[0]))
}
</script>

<style scoped>
.heading-colors {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.heading-colors__grid {
  display: grid;
  grid-template-columns: minmax(110px, auto) minmax(140px, 1fr) minmax(140px, 1fr);
  align-items: center;
  gap: 6px 12px;
}
.heading-colors__column {
  font-size: 12px;
  opacity: 0.75;
}
.heading-colors__sample {
  padding: 2px 6px;
  border-radius: 3px;
  font-weight: bold;
}
.heading-colors__swatch {
  display: inline-block;
  width: 12px;
  height: 12px;
  margin-right: 8px;
  vertical-align: -1px;
  border: 1px solid var(--floatBorderColor);
  border-radius: 2px;
}
</style>
