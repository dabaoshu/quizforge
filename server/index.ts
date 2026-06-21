import express from 'express'
import cors from 'cors'
import { existsSync } from 'fs'
import { fileURLToPath } from 'url'
import path from 'path'
import authRoutes from './routes/auth'
import progressRoutes from './routes/progress'
import examHistoryRoutes from './routes/examHistory'
import { createTopicsRouter } from './routes/topics'
import { TopicsService } from './services/topics'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const app = express()
const PORT = Number(process.env.PORT) || 3000
const dataDir = path.join(__dirname, 'data')

const topicsService = new TopicsService(dataDir)

app.use(cors())
app.use(express.json({ limit: '50mb' }))

/** 获取全部题目（兼容旧版 API，返回默认专题题目） */
app.get('/api/questions', (_req, res) => {
  const defaultTopicId = topicsService.getDefaultTopicId()
  const questions = topicsService.getTopicQuestions(defaultTopicId) ?? []
  res.json(questions)
})

/** 获取考试配置信息 */
app.get('/api/config', (_req, res) => {
  const defaultTopicId = topicsService.getDefaultTopicId()
  const meta = topicsService.getTopicMeta(defaultTopicId)
  const questions = topicsService.getTopicQuestions(defaultTopicId) ?? []

  res.json({
    examId: meta?.id ?? process.env.EXAM_ID ?? 'AI训练师_三级',
    title: meta?.title ?? process.env.EXAM_TITLE ?? 'AI训练师_三级',
    questionCount: questions.length,
  })
})

/** 健康检查 */
app.get('/api/health', (_req, res) => {
  const topics = topicsService.listTopics()
  const totalQuestions = topics.reduce((sum, topic) => sum + topic.questionCount, 0)

  res.json({
    status: 'ok',
    topicCount: topics.length,
    questionCount: totalQuestions,
  })
})

app.use('/api/topics', createTopicsRouter(topicsService))
app.use('/api/auth', authRoutes)
app.use('/api/progress', progressRoutes)
app.use('/api/exam-history', examHistoryRoutes)

const distPath = path.join(__dirname, '..', 'dist')

if (existsSync(distPath)) {
  app.use(express.static(distPath))
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api')) {
      next()
      return
    }
    res.sendFile(path.join(distPath, 'index.html'))
  })
}

app.listen(PORT, () => {
  const topics = topicsService.listTopics()
  console.log(`Server running at http://localhost:${PORT}`)
  console.log(`Loaded ${topics.length} topic(s)`)
})
