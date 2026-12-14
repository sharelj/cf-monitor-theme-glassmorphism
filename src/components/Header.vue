<script setup lang="ts">
import { Icon } from '@iconify/vue'
import { computed, inject, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import MonitorSettings from '@/components/MonitorSettings.vue'
import { useAssetSettings } from '@/composables/useAssetSettings'
import { useAppStore } from '@/stores/app'
import { getPrimarySite } from '@/cfsm/session'
import faviconUrl from '@/assets/favicon.svg'

defineProps<{ wideLayout: boolean }>()

const router = useRouter()
const appStore = useAppStore()
const { pageVisible: assetPageVisible } = useAssetSettings()

const isScrolled = inject<ReturnType<typeof ref<boolean>>>('isScrolled', ref(false))

// 自定义站点图标加载失败时（地址失效、跨域拦截等）回退到内置图标
const failedSiteIcon = ref('')
const siteFavicon = computed(() => appStore.siteIconUrl && appStore.siteIconUrl !== failedSiteIcon.value ? appStore.siteIconUrl : faviconUrl)
function onSiteIconError(): void {
  if (appStore.siteIconUrl)
    failedSiteIcon.value = appStore.siteIconUrl
}

const actionButtons = computed(() => {
  const themeTitleMap = {
    auto: appStore.managedThemeMode === 'beijing'
      ? appStore.isBeijingDaytime ? '自动主题：北京时间日间' : '自动主题：北京时间夜间'
      : appStore.managedThemeMode === 'light'
        ? '自动主题：后台浅色'
        : appStore.managedThemeMode === 'dark' ? '自动主题：后台深色' : '自动主题：跟随系统',
    light: '浅色主题',
    dark: '深色主题',
  } as const

  const themeIconMap = {
    auto: appStore.isDark ? 'icon-park-outline:moon' : 'icon-park-outline:sun-one',
    light: 'icon-park-outline:sun-one',
    dark: 'icon-park-outline:moon',
  } as const

  const buttons: Array<{ title: string, icon: string, action: string, pressed?: boolean }> = []

  if (router.currentRoute.value.name === 'home' && appStore.homeAdvancedToolsVisible) {
    buttons.push({
      title: appStore.homeAdvancedToolsVisible ? '收起首页工具' : '显示首页工具',
      icon: 'tabler:tools',
      action: 'toggleHomeTools',
      pressed: appStore.homeAdvancedToolsVisible,
    })
  }

  if (assetPageVisible.value && router.currentRoute.value.name !== 'assets') {
    buttons.push({
      title: '资产管理',
      icon: 'tabler:report-money',
      action: 'jumpToAssets',
    })
  }

  buttons.push({
    title: `${themeTitleMap[appStore.themeMode]}（点击切换）`,
    icon: themeIconMap[appStore.themeMode],
    action: 'toggleTheme',
  })

  if (!appStore.loading && (appStore.privateFeaturesAllowed || !appStore.hideAdminEntryWhenLoggedOut)) {
    buttons.push({
      title: '后台管理',
      icon: 'icon-park-outline:setting',
      action: 'jumpToSetting',
    })
  }
  return buttons
})

/** 管理后台固定由内置默认主题接管。 */
function adminUrl(): string {
  const site = getPrimarySite()
  if (!site || site.base === window.location.origin)
    return '/admin#/admin'
  return `${site.base.replace(/\/+$/, '')}/admin#/admin`
}

function handleButtonClick(action: string) {
  switch (action) {
    case 'toggleTheme':
      appStore.updateThemeMode()
      break
    case 'toggleHomeTools':
      appStore.homeAdvancedToolsVisible = !appStore.homeAdvancedToolsVisible
      break
    case 'jumpToAssets':
      void router.push('/assets')
      break
    case 'jumpToSetting':
      window.location.assign(adminUrl())
      break
  }
}

const sitename = computed(() => appStore.publicSettings?.sitename || 'Monitor')
</script>

<template>
  <div
    data-app-header
    class="app-header transition-all duration-200 top-0 sticky z-10 border-b border-transparent"
    :class="isScrolled ? '!border-slate-500/10 backdrop-blur-lg' : 'bg-transparent'"
  >
    <div data-app-header-content class="app-header-content flex-between h-14 mx-auto" :class="!wideLayout && 'max-w-[1280px]'">
      <div class="flex items-center gap-3 cursor-pointer" @click="router.push('/')">
        <!-- 图标自带圆角玻璃底，不再套圆形头像裁切 -->
        <img :src="siteFavicon" :alt="sitename" class="size-8 shrink-0 object-contain" width="32" height="32" @error="onSiteIconError">
        <h3 class="m-0 text-lg font-semibold">
          {{ sitename }}
        </h3>
      </div>
      <TooltipProvider :delay-duration="200">
        <div class="flex items-center gap-2">
          <MonitorSettings v-if="!appStore.loading && appStore.privateFeaturesAllowed" />
          <Tooltip v-for="button in actionButtons" :key="button.action">
            <TooltipTrigger as-child>
              <Button
                variant="ghost"
                size="icon-sm"
                :aria-label="button.title"
                :aria-pressed="button.pressed"
                :data-action="button.action"
                :class="button.pressed && 'bg-background/70 text-selection'"
                @click="handleButtonClick(button.action)"
              >
                <Icon :icon="button.icon" :width="18" :height="18" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{{ button.title }}</TooltipContent>
          </Tooltip>
        </div>
      </TooltipProvider>
    </div>
  </div>
</template>

<style scoped>
.app-header {
  padding-top: env(safe-area-inset-top, 0px);
  padding-top: var(--komari-safe-area-top, env(safe-area-inset-top, 0px));
}

.app-header-content {
  padding-right: max(1rem, env(safe-area-inset-right, 0px));
  padding-right: max(1rem, var(--komari-safe-area-right, env(safe-area-inset-right, 0px)));
  padding-left: max(1rem, env(safe-area-inset-left, 0px));
  padding-left: max(1rem, var(--komari-safe-area-left, env(safe-area-inset-left, 0px)));
}
</style>
