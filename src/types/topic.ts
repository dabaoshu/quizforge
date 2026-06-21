import type { Question } from './question'

/** 专题元信息 */
export interface TopicMeta {
  id: string
  title: string
  questionCount: number
  createdAt: string
  examDuration?: number
}

/** 专题列表 API 响应 */
export interface TopicsListResponse {
  defaultTopicId: string
  topics: TopicMeta[]
}

/** 专题题目 API 响应 */
export interface TopicQuestionsResponse {
  topic: TopicMeta
  questions: Question[]
}
