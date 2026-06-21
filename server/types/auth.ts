import type { AnswerStatus } from '../../src/types/question'

/** 用户记录 */
export interface UserRecord {
  id: string
  username: string
  passwordHash: string
  createdAt: string
}

/** 云端刷题进度 */
export interface ProgressRecord {
  userId: string
  examId: string
  wrongIds: string[]
  favIds: string[]
  answeredStatus: Record<string, AnswerStatus>
  lastIndex: number
  updatedAt: string
}

/** JWT 载荷 */
export interface AuthTokenPayload {
  userId: string
  username: string
}

/** Express 请求扩展 */
export interface AuthenticatedRequest {
  user?: AuthTokenPayload
}
