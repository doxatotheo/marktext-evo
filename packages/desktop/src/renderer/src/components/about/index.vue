<template>
  <div class="about-dialog">
    <el-dialog
      v-model="showAboutDialog"
      :show-close="false"
      :modal="true"
      custom-class="ag-dialog-table"
      width="400px"
    >
      <img
        class="logo"
        :src="MarkTextLogo"
      >
      <el-row>
        <el-col :span="24">
          <h3 class="title">
            {{ name }}
          </h3>
        </el-col>
        <el-col :span="24">
          <div class="text">
            {{ store.appVersion }}
          </div>
        </el-col>
        <el-col :span="24">
          <div class="text">
            {{ basedOn }}
          </div>
        </el-col>
        <el-col :span="24">
          <div class="text">
            {{ copyright }}
          </div>
        </el-col>
        <el-col :span="24">
          <div class="text original">
            {{ originalCopyright }}
          </div>
        </el-col>
      </el-row>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, onMounted, onBeforeUnmount } from 'vue'
import { useMainStore } from '@/store'
import bus from '../../bus'
import MarkTextLogo from '../../assets/images/logo.png'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

const name = 'Marktext_Evo'
// MIT requires keeping MarkText's copyright notice next to the fork's own.
const FORK_START_YEAR = 2026
const year = new Date().getFullYear()
const years = year > FORK_START_YEAR ? `${FORK_START_YEAR}-${year}` : `${FORK_START_YEAR}`
const copyright = `Copyright © ${years} hervel`
// Computed so the texts follow the interface language, which loads after mount.
const basedOn = computed(() => t('about.basedOn'))
const originalCopyright = computed(() => t('about.originalCopyright', { year }))
const showAboutDialog = ref(false)

const store = useMainStore()

const showDialog = () => {
  showAboutDialog.value = true
  bus.emit('editor-blur')
}

onMounted(() => {
  bus.on('aboutDialog', showDialog)
})

onBeforeUnmount(() => {
  bus.off('aboutDialog', showDialog)
})
</script>

<style>
.about-dialog el-row,
.about-dialog el-col {
  display: block;
}

.about-dialog img.logo {
  width: 80px;
  height: 80px;
  display: inherit;
  margin: 0 auto;
}

.about-dialog .title,
.about-dialog .text {
  min-height: 32px;
  text-align: center;
}

.about-dialog .title {
  color: var(--floatFontColor);
}

.about-dialog .text {
  color: var(--floatFontColor);
}

.about-dialog .text.original {
  min-height: auto;
  font-size: 12px;
  opacity: 0.75;
}
</style>
