import express from 'express'
import cors from 'cors'
import { readFileSync, existsSync } from 'fs'
import { fileURLToPath } from 'url'
import path from 'path'
import type { Question } from '../src/types/question'
import authRoutes from './routes/auth'
import progressRoutes from './routes/progress'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const app = express()
const PORT = Number(process.env.PORT) || 3000

app.use(cors())
app.use(express.json())

let questions: Question[] = []

const questionsPath = path.join(__dirname, 'data', 'questions.json')

/**
 * 加载题库 JSON 数据
 */
function loadQuestions(): Question[] {
  if (!existsSync(questionsPath)) {
    console.warn(`题库文件不存在: ${questionsPath}`)
    return []
  }
  try {
    return JSON.parse(readFileSync(questionsPath, 'utf-8')) as Question[]
  } catch (error) {
    console.error('加载题库失败:', error)
    return []
  }
}

questions = loadQuestions()

/** 获取全部题目 */
app.get('/api/questions', (_req, res) => {
  res.json(questions)
})

/** 获取考试配置信息 */
app.get('/api/config', (_req, res) => {
  res.json({
    examId: process.env.EXAM_ID || 'AI训练师_三级',
    title: process.env.EXAM_TITLE || 'AI训练师_三级',
    questionCount: questions.length,
  })
})

/** 健康检查 */
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    questionCount: questions.length,
  })
})

app.use('/api/auth', authRoutes)
app.use('/api/progress', progressRoutes)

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
  console.log(`Server running at http://localhost:${PORT}`)
  console.log(`Loaded ${questions.length} questions`)
})
