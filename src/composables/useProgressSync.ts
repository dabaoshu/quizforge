import { ref } from 'vue'
import type {
  CloudExamHistoryResponse,
  CloudProgressResponse,
  SyncExamHistoryUploadResponse,
  SyncUploadResponse,
} from '../types/auth'
import type { ExamHistoryRecord } from '../types/question'
import type { QuizProgressData } from '../utils/quizStorage'
import { apiFetch } from '../utils/api'

/**
 * 刷题进度与考试历史云端同步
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
      syncMessage.value = `刷题进度：错题 ${result.stats.wrongCount} 道，收藏 ${result.stats.favCount} 道，已作答 ${result.stats.answeredCount} 道`
      return true
    } catch (err) {
      syncMessage.value = err instanceof Error ? err.message : '刷题进度同步失败'
      return false
    } finally {
      syncing.value = false
    }
  }

  /**
   * 从云端拉取进度
   */
  async function downloadProgress(examId: string): Promise<QuizProgressData | null> {
    try {
      const result = await apiFetch<CloudProgressResponse>(
        `/api/progress/${encodeURIComponent(examId)}`,
      )
      return {
        examId: result.examId,
        wrongIds: result.wrongIds,
        favIds: result.favIds,
        answeredStatus: result.answeredStatus,
        lastIndex: result.lastIndex,
      }
    } catch {
      return null
    }
  }

  /**
   * 上传本地考试历史到云端
   */
  async function uploadExamHistory(
    examId: string,
    records: ExamHistoryRecord[],
  ): Promise<{ ok: boolean; stats?: SyncExamHistoryUploadResponse['stats'] }> {
    try {
      const result = await apiFetch<SyncExamHistoryUploadResponse>(
        `/api/exam-history/${encodeURIComponent(examId)}`,
        {
          method: 'PUT',
          body: JSON.stringify({ records }),
        },
      )
      return { ok: true, stats: result.stats }
    } catch (err) {
      syncMessage.value = err instanceof Error ? err.message : '考试历史同步失败'
      return { ok: false }
    }
  }

  /**
   * 从云端拉取考试历史
   */
  async function downloadExamHistory(examId: string): Promise<ExamHistoryRecord[] | null> {
    try {
      const result = await apiFetch<CloudExamHistoryResponse>(
        `/api/exam-history/${encodeURIComponent(examId)}`,
      )
      return result.records
    } catch {
      return null
    }
  }

  /**
   * 同步刷题进度与考试历史到云端
   */
  async function uploadAll(examId: string, data: QuizProgressData, records: ExamHistoryRecord[]): Promise<boolean> {
    syncing.value = true
    syncMessage.value = ''
    const parts: string[] = []
    let progressOk = false
    let historyOk = false

    try {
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
        progressOk = true
        parts.push(
          `刷题进度：错题 ${result.stats.wrongCount} 道，收藏 ${result.stats.favCount} 道，已作答 ${result.stats.answeredCount} 道`,
        )
      } catch (err) {
        parts.push(err instanceof Error ? err.message : '刷题进度同步失败')
      }

      try {
        const result = await apiFetch<SyncExamHistoryUploadResponse>(
          `/api/exam-history/${encodeURIComponent(examId)}`,
          {
            method: 'PUT',
            body: JSON.stringify({ records }),
          },
        )
        historyOk = true
        parts.push(`考试历史：${result.stats.recordCount} 条记录`)
      } catch (err) {
        parts.push(err instanceof Error ? err.message : '考试历史同步失败')
      }

      syncMessage.value = parts.join('；')
      return progressOk || historyOk
    } finally {
      syncing.value = false
    }
  }

  /**
   * 从云端恢复刷题进度与考试历史
   */
  async function downloadAll(
    examId: string,
  ): Promise<{ progress: QuizProgressData | null; examHistory: ExamHistoryRecord[] | null }> {
    syncing.value = true
    syncMessage.value = ''
    try {
      const [progress, examHistory] = await Promise.all([
        downloadProgress(examId),
        downloadExamHistory(examId),
      ])

      if (!progress && !examHistory) {
        syncMessage.value = '云端暂无刷题记录或考试历史'
        return { progress: null, examHistory: null }
      }

      syncMessage.value = '已从云端获取数据'
      return { progress, examHistory }
    } catch (err) {
      syncMessage.value = err instanceof Error ? err.message : '获取云端数据失败'
      return { progress: null, examHistory: null }
    } finally {
      syncing.value = false
    }
  }

  return {
    syncing,
    syncMessage,
    uploadProgress,
    downloadProgress,
    uploadExamHistory,
    downloadExamHistory,
    uploadAll,
    downloadAll,
  }
}
