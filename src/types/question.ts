/** 题目 */
export interface Question {
  id: string
  question: string
  options: Record<string, string>
  answer: string
  difficulty?: string
  score?: string
  analysis?: string
  type?: string
}

/** 作答状态 */
export interface AnswerStatus {
  selected: string | null
  isCorrect: boolean
  isWrongModeAnswer?: boolean
  isFavModeAnswer?: boolean
  isSpecialTrainModeAnswer?: boolean
}

/** 错题历史记录条目 */
export interface WrongQuestionHistoryEntry {
  questionId: string
  type: 'added' | 'passed' | 'graduated'
  timestamp: string
  correctCount?: number
}

/** 练习模式 */
export type QuizMode = 'all' | 'wrong' | 'fav' | 'special-train' | 'exam' | 'exam-review'

/** 专训子视图：随机练习 / 未通过列表 / 已通过列表 */
export type SpecialTrainView = 'practice' | 'pending' | 'passed'

/** 考试配置 */
export interface ExamConfig {
  examId: string
  title: string
  examDuration: number
}

/** 组卷题型配置 */
export type ExamPaperConfig = Record<string, number>

/** 进行中的模拟考试会话（本地持久化） */
export interface ExamSessionData {
  questionIds: string[]
  answers: Record<string, string>
  markedIds: string[]
  visitedIds: string[]
  currentIndex: number
  timeRemaining: number
  savedAt: string
}

/** 已完成的模拟考试历史记录 */
export interface ExamHistoryRecord {
  id: string
  topicId: string
  topicTitle: string
  submittedAt: string
  score: number
  totalCount: number
  usedTimeSeconds: number
  unansweredCount: number
  questionIds: string[]
  answers: Record<string, string>
  wrongIds: string[]
}
