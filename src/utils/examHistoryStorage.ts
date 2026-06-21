import type { ExamHistoryRecord } from '../types/question'

const MAX_HISTORY_COUNT = 50
const HISTORY_KEY_PREFIX = 'ai_quiz_exam_history'

/**
 * 生成考试历史 localStorage 键名
 */
export function buildExamHistoryKey(examId: string): string {
  return `${HISTORY_KEY_PREFIX}_${examId}`
}

/**
 * 覆盖写入专题考试历史
 */
export function replaceExamHistoryRecords(
  examId: string,
  records: ExamHistoryRecord[],
): ExamHistoryRecord[] {
  const next = [...records]
    .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())
    .slice(0, MAX_HISTORY_COUNT)
  localStorage.setItem(buildExamHistoryKey(examId), JSON.stringify(next))
  return next
}

/**
 * 合并本地与云端考试历史
 */
export function mergeExamHistoryRecords(
  examId: string,
  localRecords: ExamHistoryRecord[],
  cloudRecords: ExamHistoryRecord[],
): ExamHistoryRecord[] {
  const merged = new Map<string, ExamHistoryRecord>()

  for (const record of [...cloudRecords, ...localRecords]) {
    const existing = merged.get(record.id)
    if (!existing || new Date(record.submittedAt).getTime() >= new Date(existing.submittedAt).getTime()) {
      merged.set(record.id, record)
    }
  }

  return replaceExamHistoryRecords(examId, [...merged.values()])
}

/**
 * 读取专题下的模拟考试历史
 */
export function loadExamHistoryRecords(examId: string): ExamHistoryRecord[] {
  const raw = localStorage.getItem(buildExamHistoryKey(examId))
  if (!raw) return []

  try {
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(isExamHistoryRecord)
      .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())
  } catch {
    return []
  }
}

/**
 * 追加一条考试历史记录
 */
export function appendExamHistoryRecord(examId: string, record: ExamHistoryRecord): ExamHistoryRecord[] {
  const existing = loadExamHistoryRecords(examId)
  const next = [record, ...existing].slice(0, MAX_HISTORY_COUNT)
  localStorage.setItem(buildExamHistoryKey(examId), JSON.stringify(next))
  return next
}

/**
 * 删除单条考试历史
 */
export function deleteExamHistoryRecord(examId: string, recordId: string): ExamHistoryRecord[] {
  const next = loadExamHistoryRecords(examId).filter((item) => item.id !== recordId)
  localStorage.setItem(buildExamHistoryKey(examId), JSON.stringify(next))
  return next
}

/**
 * 清空专题下的考试历史
 */
export function clearExamHistoryRecords(examId: string): void {
  localStorage.removeItem(buildExamHistoryKey(examId))
}

/**
 * 校验考试历史记录结构
 */
function isExamHistoryRecord(value: unknown): value is ExamHistoryRecord {
  if (!value || typeof value !== 'object') return false
  const item = value as Record<string, unknown>
  return (
    typeof item.id === 'string' &&
    typeof item.topicId === 'string' &&
    typeof item.submittedAt === 'string' &&
    typeof item.score === 'number' &&
    typeof item.totalCount === 'number' &&
    Array.isArray(item.questionIds) &&
    item.questionIds.every((id) => typeof id === 'string') &&
    item.answers !== null &&
    typeof item.answers === 'object' &&
    Array.isArray(item.wrongIds) &&
    item.wrongIds.every((id) => typeof id === 'string')
  )
}

/**
 * 格式化考试用时
 */
export function formatExamDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds))
  const minutes = Math.floor(safe / 60).toString().padStart(2, '0')
  const remain = (safe % 60).toString().padStart(2, '0')
  return `${minutes}:${remain}`
}

/**
 * 格式化考试提交时间
 */
export function formatExamSubmittedAt(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/**
 * 计算考试得分率
 */
export function calcExamScoreRate(score: number, totalCount: number): number {
  if (totalCount <= 0) return 0
  return Math.round((score / totalCount) * 100)
}
