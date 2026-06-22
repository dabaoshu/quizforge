import type { AnswerStatus, WrongQuestionHistoryEntry } from '../types/question'

/** localStorage 键前缀，与旧版刷题工具保持一致 */
export const QUIZ_STORAGE_KEYS = {
  wrongIds: 'ai_quiz_wrong_ids',
  favIds: 'ai_quiz_fav_ids',
  answeredStatus: 'ai_quiz_answered_status',
  lastIndex: 'ai_quiz_last_index',
  wrongCorrectCounts: 'ai_quiz_wrong_correct_counts',
  wrongHistory: 'ai_quiz_wrong_history',
  specialTrainPassedIds: 'ai_quiz_special_train_passed_ids',
} as const

/** 导出文件格式版本 */
export const QUIZ_EXPORT_VERSION = 1

/** 刷题进度数据结构 */
export interface QuizProgressData {
  examId?: string
  wrongIds: string[]
  favIds: string[]
  answeredStatus: Record<string, AnswerStatus>
  lastIndex: number
  wrongCorrectCounts?: Record<string, number>
  wrongQuestionHistory?: WrongQuestionHistoryEntry[]
  specialTrainPassedIds?: string[]
}

/** 导入预览统计 */
export interface ImportPreview {
  data: QuizProgressData
  sourceExamId?: string
  stats: {
    wrongCount: number
    favCount: number
    answeredCount: number
    lastIndex: number
    matchedCount: number
    unknownCount: number
  }
}

/**
 * 根据 examId 生成 localStorage 键名
 */
export function buildStorageKey(baseKey: string, examId: string): string {
  return `${baseKey}_${examId}`
}

/**
 * 导出当前进度为 JSON 字符串
 */
export function serializeQuizProgress(
  examId: string,
  wrongIds: string[],
  favIds: string[],
  answeredStatus: Record<string, AnswerStatus>,
  lastIndex: number,
  wrongCorrectCounts?: Record<string, number>,
  wrongQuestionHistory?: WrongQuestionHistoryEntry[],
  specialTrainPassedIds?: string[],
): string {
  return JSON.stringify(
    {
      version: QUIZ_EXPORT_VERSION,
      examId,
      exportedAt: new Date().toISOString(),
      wrongIds,
      favIds,
      answeredStatus,
      lastIndex,
      wrongCorrectCounts: wrongCorrectCounts ?? {},
      wrongQuestionHistory: wrongQuestionHistory ?? [],
      specialTrainPassedIds: specialTrainPassedIds ?? [],
    },
    null,
    2,
  )
}

/**
 * 从 localStorage 原始键值对解析进度
 */
function parseLocalStorageDump(raw: Record<string, unknown>): QuizProgressData {
  const result: QuizProgressData = {
    wrongIds: [],
    favIds: [],
    answeredStatus: {},
    lastIndex: 0,
    wrongCorrectCounts: {},
    wrongQuestionHistory: [],
    specialTrainPassedIds: [],
  }
  let detectedExamId: string | undefined

  for (const [key, value] of Object.entries(raw)) {
    const strValue = typeof value === 'string' ? value : JSON.stringify(value)

    for (const [field, prefix] of [
      ['wrongIds', QUIZ_STORAGE_KEYS.wrongIds],
      ['favIds', QUIZ_STORAGE_KEYS.favIds],
      ['answeredStatus', QUIZ_STORAGE_KEYS.answeredStatus],
      ['lastIndex', QUIZ_STORAGE_KEYS.lastIndex],
      ['wrongCorrectCounts', QUIZ_STORAGE_KEYS.wrongCorrectCounts],
      ['wrongHistory', QUIZ_STORAGE_KEYS.wrongHistory],
      ['specialTrainPassedIds', QUIZ_STORAGE_KEYS.specialTrainPassedIds],
    ] as const) {
      if (key === prefix) {
        assignParsedField(result, field, strValue)
        continue
      }

      const suffixMatch = key.match(new RegExp(`^${prefix}_(.+)$`))
      if (suffixMatch) {
        if (!detectedExamId) detectedExamId = suffixMatch[1]
        assignParsedField(result, field, strValue)
      }
    }
  }

  result.examId = detectedExamId
  return result
}

/**
 * 将解析后的字段写入进度对象
 */
function assignParsedField(
  target: QuizProgressData,
  field:
    | 'wrongIds'
    | 'favIds'
    | 'answeredStatus'
    | 'lastIndex'
    | 'wrongCorrectCounts'
    | 'wrongHistory'
    | 'specialTrainPassedIds',
  rawValue: string,
): void {
  if (field === 'wrongIds') {
    target.wrongIds = parseStringArray(rawValue)
    return
  }
  if (field === 'favIds') {
    target.favIds = parseStringArray(rawValue)
    return
  }
  if (field === 'answeredStatus') {
    target.answeredStatus = parseAnsweredStatus(rawValue)
    return
  }
  if (field === 'wrongCorrectCounts') {
    target.wrongCorrectCounts = parseWrongCorrectCounts(rawValue)
    return
  }
  if (field === 'wrongHistory') {
    target.wrongQuestionHistory = parseWrongHistory(rawValue)
    return
  }
  if (field === 'specialTrainPassedIds') {
    target.specialTrainPassedIds = parseStringArray(rawValue)
    return
  }
  target.lastIndex = parseLastIndex(rawValue)
}

/**
 * 解析字符串数组
 */
function parseStringArray(raw: string): string[] {
  const parsed = JSON.parse(raw) as unknown
  if (!Array.isArray(parsed)) throw new Error('错题/收藏数据格式不正确，应为数组')
  return parsed.filter((item): item is string => typeof item === 'string')
}

/**
 * 解析作答状态对象
 */
function parseAnsweredStatus(raw: string): Record<string, AnswerStatus> {
  const parsed = JSON.parse(raw) as unknown
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('作答记录格式不正确，应为对象')
  }
  return parsed as Record<string, AnswerStatus>
}

/**
 * 解析专训累计答对次数
 */
function parseWrongCorrectCounts(raw: string): Record<string, number> {
  const parsed = JSON.parse(raw) as unknown
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
  return Object.fromEntries(
    Object.entries(parsed as Record<string, unknown>).filter(
      (entry): entry is [string, number] => typeof entry[1] === 'number',
    ),
  )
}

/**
 * 解析错题历史记录
 */
function parseWrongHistory(raw: string): WrongQuestionHistoryEntry[] {
  const parsed = JSON.parse(raw) as unknown
  if (!Array.isArray(parsed)) return []
  return parsed.filter(
    (item): item is WrongQuestionHistoryEntry =>
      !!item &&
      typeof item === 'object' &&
      typeof (item as WrongQuestionHistoryEntry).questionId === 'string' &&
      ((item as WrongQuestionHistoryEntry).type === 'added' ||
        (item as WrongQuestionHistoryEntry).type === 'passed' ||
        (item as WrongQuestionHistoryEntry).type === 'graduated') &&
      typeof (item as WrongQuestionHistoryEntry).timestamp === 'string',
  )
}

/**
 * 解析进度索引
 */
function parseLastIndex(raw: string): number {
  const index = parseInt(raw, 10)
  return Number.isNaN(index) ? 0 : Math.max(0, index)
}

/**
 * 解析结构化导出数据
 */
function parseStructuredExport(raw: Record<string, unknown>): QuizProgressData {
  return {
    examId: typeof raw.examId === 'string' ? raw.examId : undefined,
    wrongIds: Array.isArray(raw.wrongIds)
      ? raw.wrongIds.filter((id): id is string => typeof id === 'string')
      : [],
    favIds: Array.isArray(raw.favIds)
      ? raw.favIds.filter((id): id is string => typeof id === 'string')
      : [],
    answeredStatus:
      raw.answeredStatus && typeof raw.answeredStatus === 'object' && !Array.isArray(raw.answeredStatus)
        ? (raw.answeredStatus as Record<string, AnswerStatus>)
        : {},
    lastIndex: typeof raw.lastIndex === 'number' ? Math.max(0, raw.lastIndex) : 0,
    wrongCorrectCounts:
      raw.wrongCorrectCounts &&
      typeof raw.wrongCorrectCounts === 'object' &&
      !Array.isArray(raw.wrongCorrectCounts)
        ? Object.fromEntries(
            Object.entries(raw.wrongCorrectCounts as Record<string, unknown>).filter(
              (entry): entry is [string, number] => typeof entry[1] === 'number',
            ),
          )
        : {},
    wrongQuestionHistory: Array.isArray(raw.wrongQuestionHistory)
      ? (raw.wrongQuestionHistory as WrongQuestionHistoryEntry[]).filter(
          (item) =>
            typeof item?.questionId === 'string' &&
            (item.type === 'added' || item.type === 'passed' || item.type === 'graduated') &&
            typeof item.timestamp === 'string',
        )
      : [],
    specialTrainPassedIds: Array.isArray(raw.specialTrainPassedIds)
      ? raw.specialTrainPassedIds.filter((id): id is string => typeof id === 'string')
      : [],
  }
}

/**
 * 判断是否为 localStorage 原始导出格式
 */
function isLocalStorageDump(raw: Record<string, unknown>): boolean {
  return Object.keys(raw).some((key) => key.startsWith('ai_quiz_'))
}

/**
 * 判断是否为结构化进度格式
 */
function isStructuredProgress(raw: Record<string, unknown>): boolean {
  return (
    'wrongIds' in raw ||
    'favIds' in raw ||
    'answeredStatus' in raw ||
    'lastIndex' in raw ||
    'version' in raw
  )
}

/**
 * 解析导入文本，兼容旧版 localStorage 导出与本项目 JSON 格式
 */
export function parseImportInput(input: string): QuizProgressData {
  const trimmed = input.trim()
  if (!trimmed) throw new Error('导入内容不能为空')

  let parsed: unknown
  try {
    parsed = JSON.parse(trimmed)
  } catch {
    throw new Error('JSON 格式无效，请检查粘贴内容')
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('导入数据应为 JSON 对象')
  }

  const raw = parsed as Record<string, unknown>

  if (isLocalStorageDump(raw)) return parseLocalStorageDump(raw)
  if (isStructuredProgress(raw)) return parseStructuredExport(raw)

  throw new Error('未识别到有效的刷题进度数据')
}

/**
 * 过滤并统计导入数据
 */
export function buildImportPreview(data: QuizProgressData, questionIds: string[]): ImportPreview {
  const validIds = new Set(questionIds)
  const wrongIds = data.wrongIds.filter((id) => validIds.has(id))
  const favIds = data.favIds.filter((id) => validIds.has(id))
  const answeredStatus = Object.fromEntries(
    Object.entries(data.answeredStatus).filter(([id]) => validIds.has(id)),
  )

  const referencedIds = new Set([
    ...wrongIds,
    ...favIds,
    ...Object.keys(answeredStatus),
  ])
  const unknownCount = [
    ...data.wrongIds,
    ...data.favIds,
    ...Object.keys(data.answeredStatus),
  ].filter((id) => !validIds.has(id)).length

  const maxIndex = Math.max(0, questionIds.length - 1)
  const lastIndex = Math.min(Math.max(0, data.lastIndex), maxIndex)

  return {
    data: {
      ...data,
      wrongIds,
      favIds,
      answeredStatus,
      lastIndex,
      wrongCorrectCounts: data.wrongCorrectCounts ?? {},
      wrongQuestionHistory: data.wrongQuestionHistory ?? [],
      specialTrainPassedIds: data.specialTrainPassedIds ?? [],
    },
    sourceExamId: data.examId,
    stats: {
      wrongCount: wrongIds.length,
      favCount: favIds.length,
      answeredCount: Object.keys(answeredStatus).length,
      lastIndex,
      matchedCount: referencedIds.size,
      unknownCount,
    },
  }
}

/**
 * 合并或覆盖进度数据
 */
export function mergeProgressData(
  current: QuizProgressData,
  imported: QuizProgressData,
  merge: boolean,
): QuizProgressData {
  if (!merge) return imported

  const mergedStatus = { ...imported.answeredStatus, ...current.answeredStatus }

  return {
    examId: current.examId ?? imported.examId,
    wrongIds: [...new Set([...current.wrongIds, ...imported.wrongIds])],
    favIds: [...new Set([...current.favIds, ...imported.favIds])],
    answeredStatus: mergedStatus,
    lastIndex: Math.max(current.lastIndex, imported.lastIndex),
    wrongCorrectCounts: {
      ...(imported.wrongCorrectCounts ?? {}),
      ...(current.wrongCorrectCounts ?? {}),
    },
    wrongQuestionHistory: [
      ...(imported.wrongQuestionHistory ?? []),
      ...(current.wrongQuestionHistory ?? []),
    ],
    specialTrainPassedIds: [
      ...new Set([
        ...(imported.specialTrainPassedIds ?? []),
        ...(current.specialTrainPassedIds ?? []),
      ]),
    ],
  }
}

/** 旧版项目控制台导出脚本提示 */
export const LEGACY_EXPORT_SCRIPT = `JSON.stringify(
  Object.fromEntries(
    Object.keys(localStorage)
      .filter((k) => k.startsWith('ai_quiz_'))
      .map((k) => [k, localStorage.getItem(k)])
  ),
  null,
  2
)`
