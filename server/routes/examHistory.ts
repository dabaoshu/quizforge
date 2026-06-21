import { Router } from 'express'
import { readExamHistory, saveExamHistory } from '../db/store'
import { authMiddleware, getAuthUser } from '../middleware/auth'
import type { ExamHistoryCloudRecord } from '../types/auth'
import type { ExamHistoryRecord } from '../../src/types/question'

const router = Router()
const MAX_HISTORY_COUNT = 50

router.use(authMiddleware)

/**
 * 校验单条考试历史记录
 */
function isExamHistoryRecord(value: unknown): value is ExamHistoryRecord {
  if (!value || typeof value !== 'object') return false
  const item = value as Record<string, unknown>
  return (
    typeof item.id === 'string' &&
    typeof item.topicId === 'string' &&
    typeof item.topicTitle === 'string' &&
    typeof item.submittedAt === 'string' &&
    typeof item.score === 'number' &&
    typeof item.totalCount === 'number' &&
    typeof item.usedTimeSeconds === 'number' &&
    typeof item.unansweredCount === 'number' &&
    Array.isArray(item.questionIds) &&
    item.questionIds.every((id) => typeof id === 'string') &&
    item.answers !== null &&
    typeof item.answers === 'object' &&
    Array.isArray(item.wrongIds) &&
    item.wrongIds.every((id) => typeof id === 'string')
  )
}

/**
 * 解析并规范化考试历史列表
 */
function parseExamHistoryRecords(raw: unknown): ExamHistoryRecord[] | null {
  if (!Array.isArray(raw)) return null
  const records = raw.filter(isExamHistoryRecord)
  return records
    .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())
    .slice(0, MAX_HISTORY_COUNT)
}

/**
 * 获取云端模拟考试历史
 */
router.get('/:examId', (req, res) => {
  const authUser = getAuthUser(req)
  if (!authUser) {
    res.status(401).json({ message: '未登录' })
    return
  }

  const examId = decodeURIComponent(req.params.examId)
  const history = readExamHistory(authUser.userId, examId)
  if (!history) {
    res.status(404).json({ message: '云端暂无考试记录' })
    return
  }

  res.json({
    examId: history.examId,
    records: history.records,
    updatedAt: history.updatedAt,
    stats: {
      recordCount: history.records.length,
      latestScore: history.records[0]?.score ?? 0,
      latestTotal: history.records[0]?.totalCount ?? 0,
    },
  })
})

/**
 * 上传/覆盖云端模拟考试历史
 */
router.put('/:examId', (req, res) => {
  const authUser = getAuthUser(req)
  if (!authUser) {
    res.status(401).json({ message: '未登录' })
    return
  }

  const examId = decodeURIComponent(req.params.examId)
  const records = parseExamHistoryRecords(req.body?.records)
  if (!records) {
    res.status(400).json({ message: '考试历史数据格式不正确' })
    return
  }

  const record: ExamHistoryCloudRecord = {
    userId: authUser.userId,
    examId,
    records,
    updatedAt: new Date().toISOString(),
  }

  saveExamHistory(record)
  res.json({
    message: '考试历史同步成功',
    examId: record.examId,
    updatedAt: record.updatedAt,
    stats: {
      recordCount: records.length,
      latestScore: records[0]?.score ?? 0,
      latestTotal: records[0]?.totalCount ?? 0,
    },
  })
})

export default router
