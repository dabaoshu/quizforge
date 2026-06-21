import { ref } from 'vue'
import type { CloudProgressResponse, SyncUploadResponse } from '../types/auth'
import type { QuizProgressData } from '../utils/quizStorage'
import { apiFetch } from '../utils/api'

/**
 * 刷题进度云端同步
 */
export function useProgressSync() {
  const syncing = ref(false)
  const syncMessage = ref('')

  /**
   * 上传本地进度到云端
   */
  async function uploadProgress(examId: string, data: QuizProgressData): Promise<boolean> {
    syncing.value = true
    syncMessage.value = ''
    try {
      const result = await apiFetch<SyncUploadResponse>(
        `/api/progress/${encodeURIComponent(examId)}`,
        {
          method: 'PUT',
          body: JSON.stringify({
            wrongIds: data.wrongIds,
            favIds: data.favIds,
            answeredStatus: data.answeredStatus,
            lastIndex: data.lastIndex,
          }),
        },
      )
      syncMessage.value = `已同步：错题 ${result.stats.wrongCount} 道，收藏 ${result.stats.favCount} 道，已作答 ${result.stats.answeredCount} 道`
      return true
    } catch (err) {
      syncMessage.value = err instanceof Error ? err.message : '同步失败'
      return false
    } finally {
      syncing.value = false
    }
  }

  /**
   * 从云端拉取进度
   */
  async function downloadProgress(examId: string): Promise<QuizProgressData | null> {
    syncing.value = true
    syncMessage.value = ''
    try {
      const result = await apiFetch<CloudProgressResponse>(
        `/api/progress/${encodeURIComponent(examId)}`,
      )
      syncMessage.value = '已从云端获取进度'
      return {
        examId: result.examId,
        wrongIds: result.wrongIds,
        favIds: result.favIds,
        answeredStatus: result.answeredStatus,
        lastIndex: result.lastIndex,
      }
    } catch (err) {
      syncMessage.value = err instanceof Error ? err.message : '获取云端进度失败'
      return null
    } finally {
      syncing.value = false
    }
  }

  return {
    syncing,
    syncMessage,
    uploadProgress,
    downloadProgress,
  }
}
