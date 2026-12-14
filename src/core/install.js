import { ref, computed, onMounted } from 'vue'

/**
 * PWA 安装引导
 * - Android / Chrome：监听 beforeinstallprompt，能主动唤起安装
 * - iOS Safari：没有安装接口，只能提示用户手动「添加到主屏幕」
 * - 已经以独立窗口运行时不显示任何提示
 */
export function useInstall() {
  const promptEvent = ref(null)
  const dismissed = ref(false)
  const standalone = ref(false)
  const isIOS = ref(false)

  onMounted(() => {
    standalone.value =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true

    isIOS.value = /iphone|ipad|ipod/i.test(navigator.userAgent)

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault()
      promptEvent.value = e
    })

    window.addEventListener('appinstalled', () => {
      promptEvent.value = null
      standalone.value = true
    })
  })

  const canPrompt = computed(() => !!promptEvent.value)
  const showTip = computed(() => !standalone.value && !dismissed.value)

  async function install() {
    if (!promptEvent.value) return
    promptEvent.value.prompt()
    try {
      await promptEvent.value.userChoice
    } catch (e) {
      /* 用户取消，忽略 */
    }
    promptEvent.value = null
  }

  function dismiss() {
    dismissed.value = true
  }

  return { showTip, canPrompt, isIOS, install, dismiss }
}
