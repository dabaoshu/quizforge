import { Router } from 'express'
import { readProgress, saveProgress } from '../db/store'
import { authMiddleware, getAuthUser } from '../middleware/auth'
import type { ProgressRecord } from '../types/auth'

const router = Router()

router.use(authMiddleware)

/**
 * 获取云端刷题进度
 */
router.get('/:examId', (req, res) => {
  const authUser = getAuthUser(req)
  if (!authUser) {
    res.status(401).json({ message: '未登录' })
    return
  }

  const examId = decodeURIComponent(req.params.examId)
  const progress = readProgress(authUser.userId, examId)
  if (!progress) {
    res.status(404).json({ message: '云端暂无刷题记录' })
    return
  }

  res.json({
    examId: progress.examId,
    wrongIds: progress.wrongIds,
    favIds: progress.favIds,
    answeredStatus: progress.answeredStatus,
    lastIndex: progress.lastIndex,
    updatedAt: progress.updatedAt,
  })
})

/**
 * 上传/覆盖云端刷题进度
 */
router.put('/:examId', (req, res) => {
  const authUser = getAuthUser(req)
  if (!authUser) {
    res.status(401).json({ message: '未登录' })
    return
  }

  const examId = decodeURIComponent(req.params.examId)
  const wrongIds = Array.isArray(req.body?.wrongIds)
    ? req.body.wrongIds.filter((id: unknown): id is string => typeof id === 'string')
    : null
  const favIds = Array.isArray(req.body?.favIds)
    ? req.body.favIds.filter((id: unknown): id is string => typeof id === 'string')
    : null
  const answeredStatus =
    req.body?.answeredStatus && typeof req.body.answeredStatus === 'object'
      ? req.body.answeredStatus
      : null
  const lastIndex = typeof req.body?.lastIndex === 'number' ? req.body.lastIndex : null

  if (!wrongIds || !favIds || !answeredStatus || lastIndex === null) {
    res.status(400).json({ message: '进度数据格式不正确' })
    return
  }

  const record: ProgressRecord = {
    userId: authUser.userId,
    examId,
    wrongIds,
    favIds,
    answeredStatus,
    lastIndex: Math.max(0, lastIndex),
    updatedAt: new Date().toISOString(),
  }

  saveProgress(record)
  res.json({
    message: '同步成功',
    examId: record.examId,
    updatedAt: record.updatedAt,
    stats: {
      wrongCount: record.wrongIds.length,
      favCount: record.favIds.length,
      answeredCount: Object.keys(record.answeredStatus).length,
      lastIndex: record.lastIndex,
    },
  })
})

export default router
