/** 专题元信息 */
export interface TopicMeta {
  id: string
  title: string
  questionCount: number
  createdAt: string
  examDuration?: number
}

/** 专题索引文件结构 */
export interface TopicsIndex {
  topics: TopicMeta[]
}

/** 导入专题请求体 */
export interface ImportTopicBody {
  title: string
  questions: unknown[]
}
