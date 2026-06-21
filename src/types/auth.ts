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

/** API 错误响应 */
export interface ApiErrorResponse {
  message: string
}
