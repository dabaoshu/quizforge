import { Router } from 'express'
import type { TopicsService } from '../services/topics'

/**
 * 创建专题相关路由
 */
export function createTopicsRouter(topicsService: TopicsService): Router {
  const router = Router()

  /** 获取专题列表 */
  router.get('/', (_req, res) => {
    const topics = topicsService.listTopics()
    res.json({
      defaultTopicId: topicsService.getDefaultTopicId(),
      topics,
    })
  })

  /** 获取单个专题题目 */
  router.get('/:topicId/questions', (req, res) => {
    const topicId = decodeURIComponent(req.params.topicId)
    const meta = topicsService.getTopicMeta(topicId)
    if (!meta) {
      res.status(404).json({ message: '专题不存在' })
      return
    }

    const questions = topicsService.getTopicQuestions(topicId) ?? []
    res.json({
      topic: meta,
      questions,
    })
  })

  /** 导入新专题 */
  router.post('/', (req, res) => {
    try {
      const topic = topicsService.importTopic({
        title: typeof req.body?.title === 'string' ? req.body.title : '',
        questions: Array.isArray(req.body?.questions) ? req.body.questions : [],
      })
      res.status(201).json({ topic })
    } catch (error) {
      res.status(400).json({
        message: error instanceof Error ? error.message : '导入专题失败',
      })
    }
  })

  /** 删除专题 */
  router.delete('/:topicId', (req, res) => {
    const topicId = decodeURIComponent(req.params.topicId)
    const deleted = topicsService.deleteTopic(topicId)
    if (!deleted) {
      res.status(404).json({ message: '专题不存在' })
      return
    }
    res.json({ message: '专题已删除' })
  })

  return router
}
