import {
  existsSync,
  mkdirSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from 'fs'
import path from 'path'
import type { Question } from '../../src/types/question'
import type { ImportTopicBody, TopicMeta, TopicsIndex } from '../types/topic'

const DEFAULT_EXAM_DURATION = 90 * 60
const LEGACY_QUESTIONS_FILENAME = 'questions.json'
const TOPICS_DIR_NAME = 'topics'
const INDEX_FILENAME = 'index.json'

/**
 * 专题数据目录路径
 */
function getTopicsDir(dataDir: string): string {
  return path.join(dataDir, TOPICS_DIR_NAME)
}

/**
 * 将标题转为可用作文件名的专题 ID
 */
function slugifyTopicId(title: string): string {
  const cleaned = title
    .trim()
    .replace(/[/\\?%*:|"<>]/g, '_')
    .replace(/\s+/g, '_')
    .slice(0, 64)
  return cleaned || `topic_${Date.now()}`
}

/**
 * 生成不重复的专题 ID
 */
function createUniqueTopicId(title: string, existingIds: Set<string>): string {
  const base = slugifyTopicId(title)
  if (!existingIds.has(base)) return base

  let suffix = 2
  while (existingIds.has(`${base}_${suffix}`)) {
    suffix++
  }
  return `${base}_${suffix}`
}

/**
 * 校验题目结构
 */
function isValidQuestion(value: unknown): value is Question {
  if (!value || typeof value !== 'object') return false
  const item = value as Record<string, unknown>
  return (
    typeof item.id === 'string' &&
    typeof item.question === 'string' &&
    typeof item.answer === 'string' &&
    item.options !== null &&
    typeof item.options === 'object' &&
    !Array.isArray(item.options)
  )
}

/**
 * 读取专题索引
 */
function readTopicsIndex(topicsDir: string): TopicsIndex {
  const indexPath = path.join(topicsDir, INDEX_FILENAME)
  if (!existsSync(indexPath)) return { topics: [] }

  try {
    const parsed = JSON.parse(readFileSync(indexPath, 'utf-8')) as TopicsIndex
    return { topics: Array.isArray(parsed.topics) ? parsed.topics : [] }
  } catch (error) {
    console.error('读取专题索引失败:', error)
    return { topics: [] }
  }
}

/**
 * 写入专题索引
 */
function writeTopicsIndex(topicsDir: string, index: TopicsIndex): void {
  mkdirSync(topicsDir, { recursive: true })
  writeFileSync(path.join(topicsDir, INDEX_FILENAME), JSON.stringify(index, null, 2), 'utf-8')
}

/**
 * 读取单个专题题库
 */
function readTopicQuestions(topicsDir: string, topicId: string): Question[] {
  const filePath = path.join(topicsDir, `${topicId}.json`)
  if (!existsSync(filePath)) return []

  try {
    const parsed = JSON.parse(readFileSync(filePath, 'utf-8')) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter(isValidQuestion)
  } catch (error) {
    console.error(`读取专题 ${topicId} 题库失败:`, error)
    return []
  }
}

/**
 * 写入专题题库
 */
function writeTopicQuestions(topicsDir: string, topicId: string, questions: Question[]): void {
  mkdirSync(topicsDir, { recursive: true })
  writeFileSync(path.join(topicsDir, `${topicId}.json`), JSON.stringify(questions, null, 2), 'utf-8')
}

/**
 * 从旧版 questions.json 迁移默认专题
 */
function migrateLegacyQuestions(dataDir: string, topicsDir: string, defaultTopicId: string): void {
  const legacyPath = path.join(dataDir, LEGACY_QUESTIONS_FILENAME)
  if (!existsSync(legacyPath)) return

  const index = readTopicsIndex(topicsDir)
  if (index.topics.length > 0) return

  try {
    const parsed = JSON.parse(readFileSync(legacyPath, 'utf-8')) as unknown
    if (!Array.isArray(parsed)) return

    const questions = parsed.filter(isValidQuestion)
    if (questions.length === 0) return

    const title = process.env.EXAM_TITLE || defaultTopicId
    const topicId = defaultTopicId

    writeTopicQuestions(topicsDir, topicId, questions)
    writeTopicsIndex(topicsDir, {
      topics: [
        {
          id: topicId,
          title,
          questionCount: questions.length,
          createdAt: new Date().toISOString(),
          examDuration: DEFAULT_EXAM_DURATION,
        },
      ],
    })
    console.log(`已从 ${LEGACY_QUESTIONS_FILENAME} 迁移默认专题: ${topicId} (${questions.length} 题)`)
  } catch (error) {
    console.error('迁移旧版题库失败:', error)
  }
}

/**
 * 专题管理服务
 */
export class TopicsService {
  private readonly dataDir: string
  private readonly topicsDir: string
  private readonly defaultTopicId: string

  constructor(dataDir: string) {
    this.dataDir = dataDir
    this.topicsDir = getTopicsDir(dataDir)
    this.defaultTopicId = process.env.EXAM_ID || 'AI训练师_三级'
    mkdirSync(this.topicsDir, { recursive: true })
    migrateLegacyQuestions(this.dataDir, this.topicsDir, this.defaultTopicId)
  }

  /**
   * 获取全部专题列表
   */
  listTopics(): TopicMeta[] {
    const index = readTopicsIndex(this.topicsDir)
    return index.topics.map((topic) => ({
      ...topic,
      questionCount: readTopicQuestions(this.topicsDir, topic.id).length || topic.questionCount,
    }))
  }

  /**
   * 获取默认专题 ID
   */
  getDefaultTopicId(): string {
    const topics = this.listTopics()
    if (topics.length === 0) return this.defaultTopicId

    const matched = topics.find((topic) => topic.id === this.defaultTopicId)
    return matched?.id ?? topics[0].id
  }

  /**
   * 按 ID 获取专题元信息
   */
  getTopicMeta(topicId: string): TopicMeta | null {
    return this.listTopics().find((topic) => topic.id === topicId) ?? null
  }

  /**
   * 获取专题题目
   */
  getTopicQuestions(topicId: string): Question[] | null {
    const meta = this.getTopicMeta(topicId)
    if (!meta) return null
    return readTopicQuestions(this.topicsDir, topicId)
  }

  /**
   * 导入新专题
   */
  importTopic(body: ImportTopicBody): TopicMeta {
    const title = body.title?.trim()
    if (!title) throw new Error('专题名称不能为空')

    if (!Array.isArray(body.questions) || body.questions.length === 0) {
      throw new Error('题库不能为空')
    }

    const questions = body.questions.filter(isValidQuestion)
    if (questions.length === 0) {
      throw new Error('未识别到有效题目，请确认 JSON 格式正确')
    }

    const index = readTopicsIndex(this.topicsDir)
    const existingIds = new Set(index.topics.map((topic) => topic.id))
    const topicId = createUniqueTopicId(title, existingIds)

    const meta: TopicMeta = {
      id: topicId,
      title,
      questionCount: questions.length,
      createdAt: new Date().toISOString(),
      examDuration: DEFAULT_EXAM_DURATION,
    }

    writeTopicQuestions(this.topicsDir, topicId, questions)
    writeTopicsIndex(this.topicsDir, { topics: [...index.topics, meta] })

    return meta
  }

  /**
   * 删除用户导入的专题（内置默认专题不可删）
   */
  deleteTopic(topicId: string): boolean {
    const index = readTopicsIndex(this.topicsDir)
    const target = index.topics.find((topic) => topic.id === topicId)
    if (!target) return false

    const filePath = path.join(this.topicsDir, `${topicId}.json`)
    if (existsSync(filePath)) {
      unlinkSync(filePath)
    }

    writeTopicsIndex(this.topicsDir, {
      topics: index.topics.filter((topic) => topic.id !== topicId),
    })
    return true
  }
}
