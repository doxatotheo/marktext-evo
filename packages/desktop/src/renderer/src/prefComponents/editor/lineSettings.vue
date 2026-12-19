<template>
  <setting-row
    class="pref-line-settings"
    :description="description"
    :notes="notes"
    wide
  >
    <template #default="{ descriptionId }">
      <div
        class="line-settings"
        role="group"
        :aria-label="description"
        :aria-describedby="descriptionId"
      >
        <div class="line-settings__fields">
          <label class="line-settings__field">
            <span class="line-settings__label">{{ t('preferences.editor.lines.style') }}</span>
            <el-select
              :model-value="settings.style"
              :aria-label="`${description} — ${t('preferences.editor.lines.style')}`"
              popper-class="pref-dropdown"
              @update:model-value="(value: LineStyle) => save('Style', value)"
            >
              <el-option
                v-for="style in LINE_STYLES"
                :key="style"
                :label="t(`preferences.editor.lines.styles.${style}`)"
                :value="style"
              >
                <span
                  class="line-settings__line"
                  :style="lineSample(style)"
                />{{ t(`preferences.editor.lines.styles.${style}`) }}
              </el-option>
            </el-select>
          </label>
          <label class="line-settings__field">
            <span class="line-settings__label">{{ t('preferences.editor.lines.width') }}</span>
            <el-select
              :model-value="settings.width"
              :disabled="!drawn"
              :aria-label="`${description} — ${t('preferences.editor.lines.width')}`"
              popper-class="pref-dropdown"
              @update:model-value="(value: number) => save('Width', value)"
            >
              <el-option
                v-for="width in LINE_WIDTHS"
                :key="width"
                :label="`${width} px`"
                :value="width"
              />
            </el-select>
          </label>
          <label class="line-settings__field">
            <span class="line-settings__label">{{ t('preferences.editor.lines.color') }}</span>
            <el-select
              :model-value="settings.color || AUTO"
              :disabled="!drawn"
              :aria-label="`${description} — ${t('preferences.editor.lines.color')}`"
              popper-class="pref-dropdown"
              @update:model-value="(value: string) => save('Color', value === AUTO ? '' : value)"
            >
              <el-option
                v-for="option in colorOptions"
                :key="option.value"
                :label="option.label"
                :value="option.value"
              >
                <span
                  class="line-settings__swatch"
                  :style="{ backgroundColor: option.swatch }"
                />{{ option.label }}
              </el-option>
            </el-select>
          </label>
        </div>
        <div
          class="line-settings__choices"
          role="group"
          :aria-label="choicesLabel"
        >
          <span class="line-settings__label">{{ choicesLabel }}</span>
          <el-checkbox
            v-for="choice in choices"
            :key="choice.value"
            :model-value="selected.includes(choice.value)"
            :disabled="kind === 'headingRule' ? !drawn : settings.style === 'theme'"
            @update:model-value="(on: string | number | boolean) => toggle(choice.value, !!on)"
          >
            {{ choice.label }}
          </el-checkbox>
        </div>
      </div>
    </template>
  </setting-row>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import SettingRow from '../common/settingRow.vue'
import { usePreferencesStore } from '@/store/preferences'
import type { PreferencesState } from '@/store/preferences'
import { HEADING_LEVELS } from 'common/colors'
import {
  FRAME_TARGETS,
  LINE_COLORS,
  LINE_STYLES,
  LINE_WIDTHS,
  isDrawn,
  normalizeBlockStyles,
  type LineStyle
} from 'common/blockStyles'

/** `headingRule` edits headingRuleStyle / Width / Color / Levels; `frame` the frame* keys. */
const props = defineProps<{
  kind: 'headingRule' | 'frame'
  description: string
  notes?: string
}>()

const { t } = useI18n()
const preferenceStore = usePreferencesStore()

// el-select treats '' as "nothing selected", so the automatic colour has its own value.
const AUTO = 'auto'

const styles = computed(() => normalizeBlockStyles(preferenceStore))
const settings = computed(() => (props.kind === 'headingRule' ? styles.value.headingRule : styles.value.frame))
const drawn = computed(() => isDrawn(settings.value.style))

const colorOptions = computed(() => [
  {
    value: AUTO,
    label: t(props.kind === 'headingRule' ? 'preferences.editor.lines.colorAuto' : 'preferences.editor.lines.colorOwn'),
    swatch: 'transparent'
  },
  // Black is offered for lines only, so its label lives with them, not in the Format menu.
  ...LINE_COLORS.map(({ name, value }) => ({
    value,
    label: t(name === 'black' ? 'preferences.editor.lines.black' : `menu.format.colors.${name}`),
    swatch: value
  }))
])

type Choice = number | string
const choices = computed<{ value: Choice; label: string }[]>(() =>
  props.kind === 'headingRule'
    ? HEADING_LEVELS.map((level) => ({ value: level, label: `H${level}` }))
    : FRAME_TARGETS.map((target) => ({ value: target, label: t(`preferences.editor.lines.targets.${target}`) }))
)
const choicesLabel = computed(() =>
  t(props.kind === 'headingRule' ? 'preferences.editor.lines.levels' : 'preferences.editor.lines.appliesTo')
)
const selected = computed<Choice[]>(() =>
  props.kind === 'headingRule' ? styles.value.headingRule.levels : styles.value.frame.targets
)

const key = (part: 'Style' | 'Width' | 'Color' | 'Levels' | 'Targets'): keyof PreferencesState =>
  `${props.kind}${part}` as keyof PreferencesState

const save = (part: 'Style' | 'Width' | 'Color' | 'Levels' | 'Targets', value: unknown): void => {
  preferenceStore.SET_SINGLE_PREFERENCE({ type: key(part), value })
}

const toggle = (value: Choice, on: boolean): void => {
  const next = on ? [...selected.value, value] : selected.value.filter((entry) => entry !== value)
  // Keep the canonical order (H1…H6, quotes / alerts / code / tables).
  const order = choices.value.map((choice) => choice.value)
  save(props.kind === 'headingRule' ? 'Levels' : 'Targets', order.filter((entry) => next.includes(entry)))
}

/** The sample line drawn beside each style in the list. */
const lineSample = (style: LineStyle): Record<string, string> =>
  isDrawn(style)
    ? { borderBottom: `${style === 'double' ? 3 : 2}px ${style} currentColor` }
    : { borderBottom: '2px solid transparent' }
</script>

<style scoped>
.line-settings {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.line-settings__fields {
  display: grid;
  grid-template-columns: repeat(3, minmax(120px, 1fr));
  gap: 8px 12px;
}
.line-settings__field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.line-settings__label {
  font-size: 12px;
  opacity: 0.75;
}
.line-settings__choices {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 16px;
}
.line-settings__choices .el-checkbox {
  margin-right: 0;
}
.line-settings__line {
  display: inline-block;
  width: 28px;
  margin-right: 10px;
  vertical-align: middle;
}
.line-settings__swatch {
  display: inline-block;
  width: 12px;
  height: 12px;
  margin-right: 8px;
  vertical-align: -1px;
  border: 1px solid var(--floatBorderColor);
  border-radius: 2px;
}
</style>
