import { ref, onMounted, onUnmounted } from 'vue'

/**
 * 监听媒体查询匹配状态
 * @param query CSS 媒体查询字符串
 */
export function useMediaQuery(query: string) {
  const matches = ref(
    typeof window !== 'undefined' ? window.matchMedia(query).matches : false,
  )

  let mediaQuery: MediaQueryList | null = null

  /** 同步媒体查询结果 */
  const update = () => {
    if (mediaQuery) matches.value = mediaQuery.matches
  }

  onMounted(() => {
    mediaQuery = window.matchMedia(query)
    update()
    mediaQuery.addEventListener('change', update)
  })

  onUnmounted(() => {
    mediaQuery?.removeEventListener('change', update)
  })

  return matches
}

/**
 * 是否为移动端布局（宽度 ≤ 768px）
 */
export function useIsMobile() {
  return useMediaQuery('(max-width: 768px)')
}
