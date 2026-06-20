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
}

/** 练习模式 */
export type QuizMode = 'all' | 'wrong' | 'fav' | 'exam' | 'exam-review'

/** 考试配置 */
export interface ExamConfig {
  examId: string
  title: string
  examDuration: number
}

/** 组卷题型配置 */
export type ExamPaperConfig = Record<string, number>
