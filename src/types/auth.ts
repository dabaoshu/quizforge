/** 登录用户信息 */
export interface AuthUser {
  id: string
  username: string
}

/** 登录/注册响应 */
export interface AuthResponse {
  token: string
  user: AuthUser
}

/** 云端进度响应 */
export interface CloudProgressResponse {
  examId: string
  wrongIds: string[]
  favIds: string[]
  answeredStatus: Record<string, import('./question').AnswerStatus>
  lastIndex: number
  updatedAt: string
}

/** 同步上传响应 */
export interface SyncUploadResponse {
  message: string
  examId: string
  updatedAt: string
  stats: {
    wrongCount: number
    favCount: number
    answeredCount: number
    lastIndex: number
  }
}

/** 云端考试历史响应 */
export interface CloudExamHistoryResponse {
  examId: string
  records: import('./question').ExamHistoryRecord[]
  updatedAt: string
  stats: {
    recordCount: number
    latestScore: number
    latestTotal: number
  }
}

/** 考试历史上传响应 */
export interface SyncExamHistoryUploadResponse {
  message: string
  examId: string
  updatedAt: string
  stats: {
    recordCount: number
    latestScore: number
    latestTotal: number
  }
}

/** API 错误响应 */
export interface ApiErrorResponse {
  message: string
}
