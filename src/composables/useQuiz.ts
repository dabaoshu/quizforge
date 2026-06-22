import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { examConfig as defaultExamConfig } from '../config/exam'
import {
  SPECIAL_TRAIN_GRADUATE_THRESHOLD,
  SPECIAL_TRAIN_GROUP_SIZE,
} from '../config/specialTrain'
import type {
  AnswerStatus,
  ExamConfig,
  ExamHistoryRecord,
  ExamPaperConfig,
  ExamSessionData,
  Question,
  QuizMode,
  SpecialTrainView,
  WrongQuestionHistoryEntry,
} from '../types/question'
import {
  appendExamHistoryRecord,
  clearExamHistoryRecords,
  deleteExamHistoryRecord,
  loadExamHistoryRecords,
  mergeExamHistoryRecords,
  replaceExamHistoryRecords,
} from '../utils/examHistoryStorage'
import type { TopicMeta, TopicsListResponse, TopicQuestionsResponse } from '../types/topic'
import { apiFetch } from '../utils/api'
import {
  buildImportPreview,
  mergeProgressData,
  parseImportInput,
  serializeQuizProgress,
  type ImportPreview,
  type QuizProgressData,
} from '../utils/quizStorage'

const CURRENT_TOPIC_KEY = 'ai_quiz_current_topic_id'
const DEFAULT_EXAM_DURATION = defaultExamConfig.examDuration

/**
 * 刷题应用核心状态与业务逻辑
 */
export function useQuiz() {
  const examConfig = ref<ExamConfig>({ ...defaultExamConfig })
  const topics = ref<TopicMeta[]>([])
  const currentTopicId = ref('')
  const topicsLoading = ref(false)
  const importingTopic = ref(false)
  const allQuestions = ref<Question[]>([])
  const currentQuestions = ref<Question[]>([])
  const currentIndex = ref(0)
  const lastAllIndex = ref(0)
  const mode = ref<QuizMode>('all')
  const wrongQuestionsIds = ref(new Set<string>())
  const favQuestionsIds = ref(new Set<string>())
  const wrongCorrectCounts = ref<Record<string, number>>({})
  const wrongQuestionHistory = ref<WrongQuestionHistoryEntry[]>([])
  const specialTrainPassedIds = ref(new Set<string>())
  const specialTrainView = ref<SpecialTrainView>('practice')
  const answeredStatus = ref<Record<string, AnswerStatus>>({})
  const currentSelection = ref(new Set<string>())

  const examQuestions = ref<Question[]>([])
  const examAnswers = ref<Record<string, string>>({})
  const examMarkedIds = ref(new Set<string>())
  const examVisitedIds = ref(new Set<string>())
  const timeRemaining = ref(DEFAULT_EXAM_DURATION)
  const examWrongIds = ref<string[]>([])
  const examHistoryRecords = ref<ExamHistoryRecord[]>([])
  const examReviewFromHistory = ref(false)
  const examResultDesc = ref('')
  const showAddWrongBtn = ref(false)
  const showReviewAllBtn = ref(false)
  const addWrongBtnText = ref('一键加入错题集')
  const addWrongBtnDisabled = ref(false)

  const loadError = ref('')
  const showAnswerSheet = ref(false)
  const resetConfirmPending = ref(false)

  let examTimerInterval: ReturnType<typeof setInterval> | null = null
  let resetConfirmTimeout: ReturnType<typeof setTimeout> | null = null

  const modeTitle = computed(() => {
    if (mode.value === 'exam-review' && examReviewFromHistory.value) {
      return '📖 历史试卷回顾'
    }
    const titles: Record<QuizMode, string> = {
      all: `📚 ${examConfig.value.title}`,
      wrong: '❌ 错题集',
      fav: '⭐ 收藏题集',
      'special-train': '🎯 错题和收藏题专训',
      exam: '⏱️ 模拟考试',
      'exam-review': '📖 试卷回顾',
    }
    return titles[mode.value]
  })

  const wrongCount = computed(() => wrongQuestionsIds.value.size)
  const favCount = computed(() => favQuestionsIds.value.size)
  const specialTrainPoolCount = computed(() => getSpecialTrainPoolIds().size)
  const specialTrainPassedCount = computed(() => specialTrainPassedIds.value.size)
  const currentQuestion = computed(() => currentQuestions.value[currentIndex.value] ?? null)

  const showQuizCard = computed(() => {
    if (mode.value === 'exam' && currentQuestions.value.length === 0) return false
    if (mode.value === 'wrong' || mode.value === 'fav' || mode.value === 'special-train') {
      return currentQuestions.value.length > 0
    }
    if (mode.value === 'exam-review') return true
    if (mode.value === 'all') return currentQuestions.value.length > 0
    if (mode.value === 'exam') return currentQuestions.value.length > 0
    return false
  })

  const showEmptyState = computed(() => {
    return (
      (mode.value === 'wrong' || mode.value === 'fav' || mode.value === 'special-train') &&
      currentQuestions.value.length === 0
    )
  })

  const showExamResult = ref(false)

  const showExamStart = computed(
    () => mode.value === 'exam' && currentQuestions.value.length === 0 && !showExamResult.value,
  )

  /** 考试进行中是否应展示答题卡（含 PC 侧栏 / 移动端弹窗） */
  const showExamAnswerSheet = computed(() => {
    const paperCount = Math.max(examQuestions.value.length, currentQuestions.value.length)
    if (paperCount === 0) return false
    if (mode.value === 'exam-review') return true
    if (mode.value === 'exam' && !showExamResult.value) return true
    return false
  })

  const showTimer = computed(
    () => mode.value === 'exam' && currentQuestions.value.length > 0 && !showExamResult.value,
  )

  const showProgress = computed(() => {
    if (showExamResult.value) return false
    if (mode.value === 'exam' && currentQuestions.value.length === 0) return false
    return mode.value !== 'exam' || currentQuestions.value.length > 0
  })

  const timerDisplay = computed(() => {
    const m = Math.floor(timeRemaining.value / 60).toString().padStart(2, '0')
    const s = (timeRemaining.value % 60).toString().padStart(2, '0')
    return `${m}:${s}`
  })

  const timerUrgent = computed(() => timeRemaining.value <= 300)
  const progressDisplay = computed(() => {
    const base = `${currentIndex.value + 1} / ${currentQuestions.value.length}`
    if (mode.value === 'exam' && !showExamResult.value && currentQuestions.value.length > 0) {
      return `${base} · 未答 ${examUnansweredCount.value}`
    }
    if (mode.value === 'special-train' && specialTrainView.value !== 'practice') {
      const viewLabel = specialTrainView.value === 'pending' ? '未通过' : '已通过'
      return `${viewLabel} · ${base}`
    }
    return base
  })

  const emptyStateTitle = computed(() => {
    if (mode.value === 'fav') return '暂无收藏'
    if (mode.value === 'special-train') {
      if (specialTrainView.value === 'passed') return '暂无已通过题目'
      if (specialTrainView.value === 'pending') return '暂无未通过题目'
      return '暂无可专训题目'
    }
    return '暂无题目'
  })

  const emptyStateDesc = computed(() => {
    if (mode.value === 'fav') {
      return '还没有收藏任何题目，在刷题时点击 ☆ 可收藏题目。'
    }
    if (mode.value === 'special-train') {
      const basePool = getSpecialTrainBaseIds()
      if (basePool.size === 0) {
        return '错题集和收藏题集均为空，请先刷题积累错题或收藏题目后再来专训。'
      }
      if (specialTrainView.value === 'passed') {
        return '还没有题目达到专训通过标准（累计答对 5 次），继续随机练习吧。'
      }
      if (specialTrainView.value === 'pending') {
        return '太棒了！专训池中所有题目均已通过，可在「已通过」分类中查看。'
      }
      if (specialTrainPoolCount.value === 0) {
        return '专训池中所有题目均已通过，请切换到「已通过」分类查看，或返回全部题库。'
      }
      return '当前没有可抽取的专训题目。'
    }
    return '当前列表中没有可练习的题目。'
  })

  const showSpecialTrainViewBar = computed(() => mode.value === 'special-train')

  const examAnsweredCount = computed(
    () => examQuestions.value.filter((q) => !!examAnswers.value[q.id]).length,
  )

  const examUnansweredCount = computed(
    () => examQuestions.value.length - examAnsweredCount.value,
  )

  const examMarkedCount = computed(() => examMarkedIds.value.size)

  const savedExamSession = computed(() => readExamSession())

  const hasSavedExamSession = computed(() => savedExamSession.value !== null)

  const savedExamSessionSummary = computed(() => {
    const session = savedExamSession.value
    if (!session) return ''
    const answered = Object.keys(session.answers).filter((id) => session.answers[id]).length
    const marked = session.markedIds.length
    const remaining = session.questionIds.length - answered
    return `共 ${session.questionIds.length} 题，已答 ${answered} 题，未答 ${remaining} 题，标记 ${marked} 题`
  })

  /**
   * 获取考试会话 localStorage 键名
   */
  function getExamSessionKey(): string {
    return getStorageKey('ai_quiz_exam_session')
  }

  /**
   * 读取进行中的考试会话
   */
  function readExamSession(): ExamSessionData | null {
    const raw = localStorage.getItem(getExamSessionKey())
    if (!raw) return null

    try {
      const parsed = JSON.parse(raw) as ExamSessionData
      if (!Array.isArray(parsed.questionIds) || parsed.questionIds.length === 0) return null
      return parsed
    } catch {
      return null
    }
  }

  /**
   * 持久化进行中的考试会话
   */
  function saveExamSession(): void {
    if (mode.value !== 'exam' || examQuestions.value.length === 0 || showExamResult.value) return

    const data: ExamSessionData = {
      questionIds: examQuestions.value.map((q) => q.id),
      answers: { ...examAnswers.value },
      markedIds: [...examMarkedIds.value],
      visitedIds: [...examVisitedIds.value],
      currentIndex: currentIndex.value,
      timeRemaining: timeRemaining.value,
      savedAt: new Date().toISOString(),
    }
    localStorage.setItem(getExamSessionKey(), JSON.stringify(data))
  }

  /**
   * 清除进行中的考试会话
   */
  function clearExamSession(): void {
    localStorage.removeItem(getExamSessionKey())
  }

  /**
   * 记录当前考试题目已浏览
   */
  function markExamQuestionVisited(index = currentIndex.value): void {
    const q = examQuestions.value[index]
    if (!q) return
    examVisitedIds.value = new Set([...examVisitedIds.value, q.id])
    saveExamSession()
  }

  /**
   * 刷新当前专题的考试历史
   */
  function refreshExamHistory(): void {
    examHistoryRecords.value = loadExamHistoryRecords(examConfig.value.examId)
  }

  /**
   * 生成考试历史记录 ID
   */
  function createExamHistoryId(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID()
    }
    return `exam_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
  }

  /**
   * 保存本次交卷记录到历史
   */
  function saveExamHistoryRecord(payload: {
    score: number
    wrongIds: string[]
    unanswered: number
    usedTime: number
  }): void {
    const record: ExamHistoryRecord = {
      id: createExamHistoryId(),
      topicId: examConfig.value.examId,
      topicTitle: examConfig.value.title,
      submittedAt: new Date().toISOString(),
      score: payload.score,
      totalCount: examQuestions.value.length,
      usedTimeSeconds: payload.usedTime,
      unansweredCount: payload.unanswered,
      questionIds: examQuestions.value.map((q) => q.id),
      answers: { ...examAnswers.value },
      wrongIds: payload.wrongIds,
    }

    examHistoryRecords.value = appendExamHistoryRecord(examConfig.value.examId, record)
  }

  /**
   * 回顾历史试卷
   */
  function reviewHistoryExam(recordId: string): void {
    const record = examHistoryRecords.value.find((item) => item.id === recordId)
    if (!record) return

    const questionMap = new Map(allQuestions.value.map((q) => [q.id, q]))
    const paper = record.questionIds
      .map((id) => questionMap.get(id))
      .filter((q): q is Question => !!q)

    if (paper.length === 0) {
      alert('历史试卷题目已不存在于当前题库，无法回顾')
      return
    }

    examQuestions.value = paper
    examAnswers.value = { ...record.answers }
    examReviewFromHistory.value = true
    mode.value = 'exam-review'
    currentQuestions.value = paper
    currentIndex.value = 0
    currentSelection.value = new Set()
    showExamResult.value = false
  }

  /**
   * 将历史考试错题加入错题集
   */
  function addHistoryWrongToBank(recordId: string): void {
    const record = examHistoryRecords.value.find((item) => item.id === recordId)
    if (!record || record.wrongIds.length === 0) return

    record.wrongIds.forEach((id) => addQuestionToWrongBank(id))
    saveStorage()
    alert(`已将 ${record.wrongIds.length} 道历史错题加入错题集`)
  }

  /**
   * 删除单条考试历史
   */
  function removeExamHistoryRecord(recordId: string): void {
    examHistoryRecords.value = deleteExamHistoryRecord(examConfig.value.examId, recordId)
  }

  /**
   * 清空考试历史
   */
  function clearExamHistory(): void {
    clearExamHistoryRecords(examConfig.value.examId)
    examHistoryRecords.value = []
  }

  /**
   * 应用云端考试历史到本地
   */
  function applyExamHistoryFromCloud(records: ExamHistoryRecord[], merge: boolean): number {
    if (merge) {
      examHistoryRecords.value = mergeExamHistoryRecords(
        examConfig.value.examId,
        examHistoryRecords.value,
        records,
      )
    } else {
      examHistoryRecords.value = replaceExamHistoryRecords(examConfig.value.examId, records)
    }
    return examHistoryRecords.value.length
  }

  /**
   * 获取 localStorage 键名
   */
  function getStorageKey(key: string): string {
    return `${key}_${examConfig.value.examId}`
  }

  /** 迁移旧版 localStorage 数据 */
  function migrateOldData(): void {
    const oldKeys = [
      'ai_quiz_wrong_ids',
      'ai_quiz_fav_ids',
      'ai_quiz_answered_status',
      'ai_quiz_last_index',
    ]
    oldKeys.forEach((oldKey) => {
      const newKey = getStorageKey(oldKey)
      const oldData = localStorage.getItem(oldKey)
      if (oldData && !localStorage.getItem(newKey)) {
        localStorage.setItem(newKey, oldData)
        localStorage.removeItem(oldKey)
      }
    })
  }

  /** 从 localStorage 加载进度 */
  function loadStorage(): void {
    const savedWrong = localStorage.getItem(getStorageKey('ai_quiz_wrong_ids'))
    if (savedWrong) wrongQuestionsIds.value = new Set(JSON.parse(savedWrong) as string[])

    const savedFav = localStorage.getItem(getStorageKey('ai_quiz_fav_ids'))
    if (savedFav) favQuestionsIds.value = new Set(JSON.parse(savedFav) as string[])

    const savedStatus = localStorage.getItem(getStorageKey('ai_quiz_answered_status'))
    if (savedStatus) answeredStatus.value = JSON.parse(savedStatus) as Record<string, AnswerStatus>

    const savedIndex = localStorage.getItem(getStorageKey('ai_quiz_last_index'))
    if (savedIndex) {
      lastAllIndex.value = parseInt(savedIndex, 10)
      if (mode.value === 'all') currentIndex.value = lastAllIndex.value
    }

    const savedCorrectCounts = localStorage.getItem(getStorageKey('ai_quiz_wrong_correct_counts'))
    if (savedCorrectCounts) {
      wrongCorrectCounts.value = JSON.parse(savedCorrectCounts) as Record<string, number>
    }

    const savedWrongHistory = localStorage.getItem(getStorageKey('ai_quiz_wrong_history'))
    if (savedWrongHistory) {
      wrongQuestionHistory.value = JSON.parse(savedWrongHistory) as WrongQuestionHistoryEntry[]
    }

    const savedPassed = localStorage.getItem(getStorageKey('ai_quiz_special_train_passed_ids'))
    if (savedPassed) {
      specialTrainPassedIds.value = new Set(JSON.parse(savedPassed) as string[])
    }
  }

  /** 保存进度到 localStorage */
  function saveStorage(): void {
    localStorage.setItem(
      getStorageKey('ai_quiz_wrong_ids'),
      JSON.stringify([...wrongQuestionsIds.value]),
    )
    localStorage.setItem(getStorageKey('ai_quiz_fav_ids'), JSON.stringify([...favQuestionsIds.value]))
    localStorage.setItem(
      getStorageKey('ai_quiz_answered_status'),
      JSON.stringify(answeredStatus.value),
    )
    localStorage.setItem(
      getStorageKey('ai_quiz_wrong_correct_counts'),
      JSON.stringify(wrongCorrectCounts.value),
    )
    localStorage.setItem(
      getStorageKey('ai_quiz_wrong_history'),
      JSON.stringify(wrongQuestionHistory.value),
    )
    localStorage.setItem(
      getStorageKey('ai_quiz_special_train_passed_ids'),
      JSON.stringify([...specialTrainPassedIds.value]),
    )
    if (mode.value === 'all') lastAllIndex.value = currentIndex.value
    localStorage.setItem(getStorageKey('ai_quiz_last_index'), String(lastAllIndex.value))
  }

  /**
   * 记录错题历史
   */
  function recordWrongHistory(
    questionId: string,
    type: WrongQuestionHistoryEntry['type'],
    correctCount?: number,
  ): void {
    wrongQuestionHistory.value = [
      ...wrongQuestionHistory.value,
      {
        questionId,
        type,
        timestamp: new Date().toISOString(),
        ...(correctCount !== undefined ? { correctCount } : {}),
      },
    ]
  }

  /**
   * 将题目加入错题集并写入历史
   */
  function addQuestionToWrongBank(questionId: string): void {
    if (!wrongQuestionsIds.value.has(questionId)) {
      wrongQuestionsIds.value = new Set([...wrongQuestionsIds.value, questionId])
      recordWrongHistory(questionId, 'added')
    }
  }

  /**
   * 获取专训底池（错题集 ∪ 收藏题集）
   */
  function getSpecialTrainBaseIds(): Set<string> {
    return new Set([...wrongQuestionsIds.value, ...favQuestionsIds.value])
  }

  /**
   * 获取专训抽题池（错题集 ∪ 收藏题集，排除已通过）
   */
  function getSpecialTrainPoolIds(): Set<string> {
    const pool = getSpecialTrainBaseIds()
    specialTrainPassedIds.value.forEach((id) => pool.delete(id))
    return pool
  }

  /**
   * 重置专训题目作答标记，允许重新作答
   */
  function resetSpecialTrainAnswerFlags(questions: Question[]): void {
    questions.forEach((q) => {
      if (answeredStatus.value[q.id]) {
        answeredStatus.value[q.id].isSpecialTrainModeAnswer = false
      }
    })
  }

  /**
   * 加载专训分类题目列表
   */
  function loadSpecialTrainCategoryList(category: 'pending' | 'passed'): void {
    const ids = category === 'pending' ? getSpecialTrainPoolIds() : specialTrainPassedIds.value
    currentQuestions.value = allQuestions.value.filter((q) => ids.has(q.id))
    resetSpecialTrainAnswerFlags(currentQuestions.value)
    currentIndex.value = 0
    currentSelection.value = new Set()
  }

  /**
   * 按当前专训子视图刷新题目列表
   */
  function refreshSpecialTrainQuestions(): void {
    if (specialTrainView.value === 'practice') {
      startSpecialTrainGroup()
      return
    }
    loadSpecialTrainCategoryList(specialTrainView.value)
  }

  /**
   * 切换专训分类视图
   */
  function switchSpecialTrainView(view: SpecialTrainView): void {
    if (mode.value !== 'special-train' || specialTrainView.value === view) return
    specialTrainView.value = view
    refreshSpecialTrainQuestions()
    saveStorage()
  }

  /**
   * Fisher-Yates 洗牌
   */
  function shuffleQuestions<T>(items: T[]): T[] {
    const shuffled = [...items]
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
    }
    return shuffled
  }

  /**
   * 随机抽取一组专训题目（最多 50 道，不足 50 也算一组）
   */
  function startSpecialTrainGroup(): void {
    const poolIds = getSpecialTrainPoolIds()
    const pool = allQuestions.value.filter((q) => poolIds.has(q.id))

    if (pool.length === 0) {
      currentQuestions.value = []
      return
    }

    currentQuestions.value = shuffleQuestions(pool).slice(0, SPECIAL_TRAIN_GROUP_SIZE)
    resetSpecialTrainAnswerFlags(currentQuestions.value)
    currentIndex.value = 0
    currentSelection.value = new Set()
  }

  /**
   * 专训分类浏览时，答对/答错导致通过状态变化后同步列表
   */
  function syncSpecialTrainViewAfterAnswer(questionId: string): void {
    if (mode.value !== 'special-train' || specialTrainView.value === 'practice') return

    const shouldRemove =
      (specialTrainView.value === 'pending' && specialTrainPassedIds.value.has(questionId)) ||
      (specialTrainView.value === 'passed' && !specialTrainPassedIds.value.has(questionId))

    if (!shouldRemove) return

    const prevIndex = currentIndex.value
    currentQuestions.value = currentQuestions.value.filter((item) => item.id !== questionId)
    if (currentQuestions.value.length === 0) {
      currentIndex.value = 0
      return
    }
    if (prevIndex >= currentQuestions.value.length) {
      currentIndex.value = currentQuestions.value.length - 1
    }
  }

  /**
   * 专训模式下处理答对逻辑：累计 5 次标记为已通过
   */
  function handleSpecialTrainCorrect(questionId: string): void {
    const nextCount = (wrongCorrectCounts.value[questionId] ?? 0) + 1
    wrongCorrectCounts.value = { ...wrongCorrectCounts.value, [questionId]: nextCount }

    if (nextCount >= SPECIAL_TRAIN_GRADUATE_THRESHOLD) {
      specialTrainPassedIds.value = new Set([...specialTrainPassedIds.value, questionId])
      recordWrongHistory(questionId, 'passed', nextCount)
    }
  }

  /**
   * 专训模式下处理答错逻辑
   */
  function handleSpecialTrainWrong(questionId: string): void {
    wrongCorrectCounts.value = { ...wrongCorrectCounts.value, [questionId]: 0 }
    if (specialTrainPassedIds.value.has(questionId)) {
      const nextPassed = new Set(specialTrainPassedIds.value)
      nextPassed.delete(questionId)
      specialTrainPassedIds.value = nextPassed
    }
    addQuestionToWrongBank(questionId)
  }

  /**
   * 获取当前题目的作答状态
   */
  function getQuestionStatus(qId: string): AnswerStatus | null {
    const status = answeredStatus.value[qId]
    if (mode.value === 'wrong' && status && !status.isWrongModeAnswer) return null
    if (mode.value === 'fav' && status && !status.isFavModeAnswer) return null
    if (mode.value === 'special-train' && status && !status.isSpecialTrainModeAnswer) return null
    return status ?? null
  }

  /**
   * 切换练习模式
   */
  function switchMode(newMode: QuizMode, resetIndex = true): void {
    if (mode.value === 'all') lastAllIndex.value = currentIndex.value
    if (mode.value === 'exam' && newMode !== 'exam') stopTimer()

    mode.value = newMode
    showExamResult.value = false

    if (mode.value === 'all') {
      currentIndex.value = lastAllIndex.value
    } else if (resetIndex) {
      currentIndex.value = 0
    }

    if (mode.value === 'exam') {
      currentQuestions.value = []
      return
    }

    if (mode.value === 'all') {
      currentQuestions.value = allQuestions.value
    } else if (mode.value === 'wrong') {
      currentQuestions.value = allQuestions.value.filter((q) => wrongQuestionsIds.value.has(q.id))
      currentQuestions.value.forEach((q) => {
        if (answeredStatus.value[q.id]) answeredStatus.value[q.id].isWrongModeAnswer = false
      })
    } else if (mode.value === 'fav') {
      currentQuestions.value = allQuestions.value.filter((q) => favQuestionsIds.value.has(q.id))
      currentQuestions.value.forEach((q) => {
        if (answeredStatus.value[q.id]) answeredStatus.value[q.id].isFavModeAnswer = false
      })
    } else if (mode.value === 'special-train') {
      specialTrainView.value = 'practice'
      startSpecialTrainGroup()
    }

    saveStorage()
  }

  /**
   * 选择选项
   */
  function selectOption(key: string, type?: string): void {
    const q = currentQuestion.value
    if (!q) return

    if (type === '多选题') {
      const selection = new Set(currentSelection.value)
      if (selection.has(key)) selection.delete(key)
      else selection.add(key)
      currentSelection.value = selection

      if (mode.value === 'exam') {
        examAnswers.value = {
          ...examAnswers.value,
          [q.id]: [...selection].sort().join(''),
        }
        saveExamSession()
      }
    } else if (mode.value === 'exam') {
      examAnswers.value = { ...examAnswers.value, [q.id]: key }
      saveExamSession()
      setTimeout(() => nextQuestion(), 300)
    } else {
      submitAnswer(key)
    }
  }

  /** 提交多选题答案 */
  function submitMultiAnswer(): void {
    if (currentSelection.value.size === 0) {
      alert('请至少选择一个选项')
      return
    }
    submitAnswer([...currentSelection.value].sort().join(''))
  }

  /**
   * 提交答案
   */
  function submitAnswer(selected: string): void {
    const q = currentQuestion.value
    if (!q) return

    const isCorrect = selected === q.answer
    const prevStatus = answeredStatus.value[q.id] ?? {}

    answeredStatus.value = {
      ...answeredStatus.value,
      [q.id]: {
        selected,
        isCorrect,
        isWrongModeAnswer: mode.value === 'wrong' ? true : prevStatus.isWrongModeAnswer,
        isFavModeAnswer: mode.value === 'fav' ? true : prevStatus.isFavModeAnswer,
        isSpecialTrainModeAnswer:
          mode.value === 'special-train' ? true : prevStatus.isSpecialTrainModeAnswer,
      },
    }

    if (mode.value === 'special-train') {
      if (!isCorrect) {
        handleSpecialTrainWrong(q.id)
      } else {
        handleSpecialTrainCorrect(q.id)
      }
      syncSpecialTrainViewAfterAnswer(q.id)
    } else if (!isCorrect) {
      addQuestionToWrongBank(q.id)
    }

    currentSelection.value = new Set()
    saveStorage()
  }

  /** 查看答案（视为未答对） */
  function showAnswer(): void {
    const q = currentQuestion.value
    if (!q || getQuestionStatus(q.id)) return

    const prevStatus = answeredStatus.value[q.id] ?? {}
    answeredStatus.value = {
      ...answeredStatus.value,
      [q.id]: {
        selected: null,
        isCorrect: false,
        isWrongModeAnswer: mode.value === 'wrong' ? true : prevStatus.isWrongModeAnswer,
        isFavModeAnswer: mode.value === 'fav' ? true : prevStatus.isFavModeAnswer,
        isSpecialTrainModeAnswer:
          mode.value === 'special-train' ? true : prevStatus.isSpecialTrainModeAnswer,
      },
    }
    if (mode.value === 'special-train') {
      handleSpecialTrainWrong(q.id)
      syncSpecialTrainViewAfterAnswer(q.id)
    } else {
      addQuestionToWrongBank(q.id)
    }
    saveStorage()
  }

  /** 下一题 */
  function nextQuestion(): void {
    if (currentIndex.value < currentQuestions.value.length - 1) {
      currentIndex.value++
      currentSelection.value = new Set()
      saveStorage()
    } else {
      if (mode.value === 'wrong') {
        alert('本轮错题复习完毕，开启下一轮！💪')
        switchMode('wrong', true)
      } else if (mode.value === 'fav') {
        alert('本轮收藏题集浏览完毕！')
        switchMode('all', true)
      } else if (mode.value === 'special-train') {
        if (specialTrainView.value === 'practice') {
          const poolSize = specialTrainPoolCount.value
          if (poolSize > 0) {
            alert(
              `本组 ${currentQuestions.value.length} 题已完成！专训池剩余 ${poolSize} 道（已通过 ${specialTrainPassedCount.value} 道），将随机抽取下一组。`,
            )
            startSpecialTrainGroup()
          } else {
            alert('太棒了！专训池中所有题目均已通过！🎉')
            switchSpecialTrainView('passed')
          }
        } else if (specialTrainView.value === 'pending') {
          alert('未通过题目浏览完毕！')
          currentIndex.value = 0
          currentSelection.value = new Set()
        } else {
          alert('已通过题目浏览完毕！')
          currentIndex.value = 0
          currentSelection.value = new Set()
        }
      } else {
        alert('恭喜你，已经刷完当前列表的所有题目！')
      }
    }
  }

  /** 上一题 */
  function prevQuestion(): void {
    if (currentIndex.value > 0) {
      currentIndex.value--
      currentSelection.value = new Set()
      saveStorage()
    }
  }

  /** 切换收藏 */
  function toggleFav(): void {
    const q = currentQuestion.value
    if (!q) return

    if (favQuestionsIds.value.has(q.id)) {
      const next = new Set(favQuestionsIds.value)
      next.delete(q.id)
      favQuestionsIds.value = next

      if (mode.value === 'fav') {
        currentQuestions.value = allQuestions.value.filter((item) => favQuestionsIds.value.has(item.id))
        if (currentIndex.value >= currentQuestions.value.length && currentQuestions.value.length > 0) {
          currentIndex.value = currentQuestions.value.length - 1
        }
      }
    } else {
      favQuestionsIds.value = new Set([...favQuestionsIds.value, q.id])
    }

    saveStorage()
  }

  /**
   * 获取当前进度快照
   */
  function getCurrentProgressData(): QuizProgressData {
    return {
      examId: examConfig.value.examId,
      wrongIds: [...wrongQuestionsIds.value],
      favIds: [...favQuestionsIds.value],
      answeredStatus: { ...answeredStatus.value },
      lastIndex: lastAllIndex.value,
      wrongCorrectCounts: { ...wrongCorrectCounts.value },
      wrongQuestionHistory: [...wrongQuestionHistory.value],
      specialTrainPassedIds: [...specialTrainPassedIds.value],
    }
  }

  /**
   * 预览导入数据
   */
  function previewImportProgress(input: string): { preview: ImportPreview | null; error?: string } {
    try {
      const parsed = parseImportInput(input)
      const preview = buildImportPreview(parsed, allQuestions.value.map((q) => q.id))
      if (preview.stats.matchedCount === 0) {
        return { preview: null, error: '未找到与当前题库匹配的记录，请确认导入的是同一套题库' }
      }
      return { preview }
    } catch (error) {
      return {
        preview: null,
        error: error instanceof Error ? error.message : '解析导入数据失败',
      }
    }
  }

  /**
   * 应用导入的刷题进度
   */
  function applyImportedProgress(data: QuizProgressData, merge: boolean): ImportPreview {
    const questionIds = allQuestions.value.map((q) => q.id)
    const filtered = buildImportPreview(data, questionIds).data
    const merged = mergeProgressData(getCurrentProgressData(), filtered, merge)

    wrongQuestionsIds.value = new Set(merged.wrongIds)
    favQuestionsIds.value = new Set(merged.favIds)
    answeredStatus.value = merged.answeredStatus
    lastAllIndex.value = merged.lastIndex
    wrongCorrectCounts.value = merged.wrongCorrectCounts ?? {}
    wrongQuestionHistory.value = merged.wrongQuestionHistory ?? []
    specialTrainPassedIds.value = new Set(merged.specialTrainPassedIds ?? [])

    if (mode.value === 'all') currentIndex.value = merged.lastIndex
    saveStorage()
    switchMode(mode.value, false)

    return buildImportPreview(merged, questionIds)
  }

  /**
   * 导入历史刷题数据
   */
  function importProgress(
    input: string,
    merge: boolean,
  ): { success: boolean; message: string; preview?: ImportPreview } {
    const { preview, error } = previewImportProgress(input)
    if (!preview) {
      return { success: false, message: error ?? '导入失败' }
    }

    const result = applyImportedProgress(preview.data, merge)
    const modeText = merge ? '已合并' : '已覆盖'
    return {
      success: true,
      message: `${modeText}导入：错题 ${result.stats.wrongCount} 道，收藏 ${result.stats.favCount} 道，已作答 ${result.stats.answeredCount} 道`,
      preview: result,
    }
  }

  /**
   * 导出当前刷题进度为 JSON 并下载
   */
  function exportProgress(): void {
    const json = serializeQuizProgress(
      examConfig.value.examId,
      [...wrongQuestionsIds.value],
      [...favQuestionsIds.value],
      answeredStatus.value,
      lastAllIndex.value,
      wrongCorrectCounts.value,
      wrongQuestionHistory.value,
      [...specialTrainPassedIds.value],
    )

    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `quiz-progress-${examConfig.value.examId}-${Date.now()}.json`
    link.click()
    URL.revokeObjectURL(url)
  }

  /** 重置学习进度 */
  function resetProgress(): void {
    if (!resetConfirmPending.value) {
      resetConfirmPending.value = true
      resetConfirmTimeout = setTimeout(() => {
        resetConfirmPending.value = false
      }, 3000)
      return
    }

    if (resetConfirmTimeout) clearTimeout(resetConfirmTimeout)
    resetConfirmPending.value = false

    localStorage.removeItem(getStorageKey('ai_quiz_wrong_ids'))
    localStorage.removeItem(getStorageKey('ai_quiz_answered_status'))
    localStorage.removeItem(getStorageKey('ai_quiz_last_index'))
    localStorage.removeItem(getStorageKey('ai_quiz_fav_ids'))
    localStorage.removeItem(getStorageKey('ai_quiz_wrong_correct_counts'))
    localStorage.removeItem(getStorageKey('ai_quiz_wrong_history'))
    localStorage.removeItem(getStorageKey('ai_quiz_special_train_passed_ids'))

    wrongQuestionsIds.value = new Set()
    favQuestionsIds.value = new Set()
    wrongCorrectCounts.value = {}
    wrongQuestionHistory.value = []
    specialTrainPassedIds.value = new Set()
    answeredStatus.value = {}
    currentIndex.value = 0
    lastAllIndex.value = 0
    switchMode('all', true)
  }

  /** 跳转到当前学习进度 */
  function jumpToCurrentProgress(): void {
    if (mode.value !== 'all') switchMode('all', false)

    let targetIndex = allQuestions.value.findIndex((q) => !answeredStatus.value[q.id])
    if (targetIndex === -1) targetIndex = allQuestions.value.length - 1

    currentIndex.value = targetIndex
    currentSelection.value = new Set()
    saveStorage()
  }

  /** 跳转到指定题号 */
  function promptJump(): void {
    const input = prompt(
      `请输入要跳转的题号 (1 - ${currentQuestions.value.length})：\n提示：在全部题库模式下，题号即为原始题号。`,
    )
    if (input !== null && input.trim() !== '') {
      const num = parseInt(input, 10)
      if (!isNaN(num) && num >= 1 && num <= currentQuestions.value.length) {
        currentIndex.value = num - 1
        currentSelection.value = new Set()
        saveStorage()
      } else {
        alert('输入的题号无效或超出范围！')
      }
    }
  }

  /** 点击进度显示 */
  function handleProgressClick(): void {
    if (mode.value === 'exam' || mode.value === 'exam-review') {
      showAnswerSheet.value = true
    } else {
      promptJump()
    }
  }

  /** 生成模拟考试试卷 */
  function generateExam(): Question[] {
    let config: ExamPaperConfig = { 单选题: 80, 判断题: 20 }
    const examId = examConfig.value.examId

    if (examId.includes('三级') || examId.includes('3级')) {
      config = { 单选题: 70, 判断题: 10, 多选题: 20 }
    } else if (examId.includes('四级') || examId.includes('4级')) {
      config = { 单选题: 80, 判断题: 20 }
    }

    let selectedQuestions: Question[] = []
    const shuffle = <T,>(array: T[]): T[] => [...array].sort(() => Math.random() - 0.5)

    for (const [type, count] of Object.entries(config)) {
      const pool = allQuestions.value.filter((q) => q.type === type)
      const unattempted = pool.filter((q) => !answeredStatus.value[q.id])
      const attempted = pool.filter((q) => answeredStatus.value[q.id])

      let typeQuestions: Question[] = []
      if (unattempted.length >= count) {
        typeQuestions = shuffle(unattempted).slice(0, count)
      } else {
        typeQuestions = unattempted
        const remaining = count - typeQuestions.length
        if (attempted.length >= remaining) {
          typeQuestions = typeQuestions.concat(shuffle(attempted).slice(0, remaining))
        } else {
          typeQuestions = typeQuestions.concat(attempted)
        }
      }
      selectedQuestions = selectedQuestions.concat(typeQuestions)
    }

    return selectedQuestions
  }

  /** 开始模拟考试 */
  function startExam(): void {
    clearExamSession()
    const paper = generateExam()
    if (paper.length === 0) {
      alert('题库为空，无法组卷！')
      return
    }

    beginExam(paper)
  }

  /**
   * 继续未完成的模拟考试
   */
  function continueExam(): boolean {
    const session = readExamSession()
    if (!session) return false

    const questionMap = new Map(allQuestions.value.map((q) => [q.id, q]))
    const paper = session.questionIds
      .map((id) => questionMap.get(id))
      .filter((q): q is Question => !!q)

    if (paper.length === 0) {
      clearExamSession()
      return false
    }

    beginExam(paper, session)
    return true
  }

  /**
   * 启动考试并恢复会话数据
   */
  function beginExam(paper: Question[], session?: ExamSessionData): void {
    examQuestions.value = paper
    examAnswers.value = session ? { ...session.answers } : {}
    examMarkedIds.value = new Set(session?.markedIds ?? [])
    examVisitedIds.value = new Set(session?.visitedIds ?? [])
    currentQuestions.value = paper
    currentIndex.value = session ? Math.min(session.currentIndex, paper.length - 1) : 0
    currentSelection.value = new Set()
    showExamResult.value = false
    markExamQuestionVisited(currentIndex.value)

    if (session) {
      timeRemaining.value = Math.max(0, session.timeRemaining)
      startTimer(false)
    } else {
      startTimer(true)
    }

    saveExamSession()
  }

  /** 启动考试计时器 */
  function startTimer(resetDuration = true): void {
    if (resetDuration) {
      timeRemaining.value = examConfig.value.examDuration
    }
    if (examTimerInterval) clearInterval(examTimerInterval)

    examTimerInterval = setInterval(() => {
      timeRemaining.value--
      saveExamSession()
      if (timeRemaining.value <= 0) {
        if (examTimerInterval) clearInterval(examTimerInterval)
        alert('考试时间到，系统将自动交卷！')
        submitExam()
      }
    }, 1000)
  }

  /** 停止考试计时器 */
  function stopTimer(): void {
    if (examTimerInterval) {
      clearInterval(examTimerInterval)
      examTimerInterval = null
    }
  }

  /** 交卷 */
  function submitExam(): void {
    stopTimer()
    clearExamSession()
    let score = 0
    const wrongIds: string[] = []
    const newWrongIds: string[] = []

    examQuestions.value.forEach((q) => {
      const selected = examAnswers.value[q.id] || ''
      if (selected === q.answer) {
        score++
        if (wrongQuestionsIds.value.has(q.id)) {
          const next = new Set(wrongQuestionsIds.value)
          next.delete(q.id)
          wrongQuestionsIds.value = next
        }
      } else {
        wrongIds.push(q.id)
        if (!wrongQuestionsIds.value.has(q.id)) {
          newWrongIds.push(q.id)
        }
      }
    })

    examWrongIds.value = newWrongIds
    saveStorage()

    const usedTime = examConfig.value.examDuration - timeRemaining.value
    const um = Math.floor(usedTime / 60).toString().padStart(2, '0')
    const us = (usedTime % 60).toString().padStart(2, '0')
    const unanswered = examQuestions.value.filter((q) => !examAnswers.value[q.id]).length

    saveExamHistoryRecord({ score, wrongIds, unanswered, usedTime })

    examResultDesc.value = `得分：<b>${score} / ${examQuestions.value.length}</b><br>用时：${um}:${us}<br>未作答：${unanswered} 道<br>本次错题：${wrongIds.length} 道`
    showReviewAllBtn.value = true
    showAddWrongBtn.value = newWrongIds.length > 0
    addWrongBtnText.value = '一键加入错题集'
    addWrongBtnDisabled.value = false
    showExamResult.value = true
    currentQuestions.value = []
  }

  /** 一键加入错题集 */
  function addAllExamWrongToBank(): void {
    examWrongIds.value.forEach((id) => addQuestionToWrongBank(id))
    saveStorage()
    addWrongBtnText.value = '已加入错题集'
    addWrongBtnDisabled.value = true
  }

  /**
   * 跳转到考试题目
   */
  function jumpToExamQuestion(index: number): void {
    showAnswerSheet.value = false
    currentIndex.value = index
    currentSelection.value = new Set()
    markExamQuestionVisited(index)
  }

  /**
   * 切换当前题目标记状态
   */
  function toggleExamMark(): void {
    const q = currentQuestion.value
    if (!q || mode.value !== 'exam') return

    toggleExamMarkByQuestionId(q.id)
  }

  /**
   * 按题目 ID 切换标记
   */
  function toggleExamMarkByQuestionId(questionId: string): void {
    if (mode.value !== 'exam') return

    const next = new Set(examMarkedIds.value)
    if (next.has(questionId)) next.delete(questionId)
    else next.add(questionId)
    examMarkedIds.value = next
    saveExamSession()
  }

  /**
   * 跳转到下一道未答题
   */
  function jumpToNextUnanswered(): void {
    if (examQuestions.value.length === 0) return

    const start = currentIndex.value + 1
    for (let offset = 0; offset < examQuestions.value.length; offset++) {
      const index = (start + offset) % examQuestions.value.length
      const q = examQuestions.value[index]
      if (!examAnswers.value[q.id]) {
        jumpToExamQuestion(index)
        return
      }
    }
    alert('所有题目均已作答')
  }

  /**
   * 跳转到下一道标记题
   */
  function jumpToNextMarked(): void {
    if (examMarkedIds.value.size === 0) {
      alert('暂无标记题目')
      return
    }

    const start = currentIndex.value + 1
    for (let offset = 0; offset < examQuestions.value.length; offset++) {
      const index = (start + offset) % examQuestions.value.length
      const q = examQuestions.value[index]
      if (examMarkedIds.value.has(q.id)) {
        jumpToExamQuestion(index)
        return
      }
    }
  }

  /** 打开答题卡 */
  function openAnswerSheet(): void {
    showAnswerSheet.value = true
  }

  /** 回顾整卷 */
  function reviewExamAll(): void {
    examReviewFromHistory.value = false
    mode.value = 'exam-review'
    currentQuestions.value = examQuestions.value
    currentIndex.value = 0
    currentSelection.value = new Set()
    showExamResult.value = false
  }

  /** 结束试卷回顾 */
  function exitExamReview(): void {
    if (examReviewFromHistory.value) {
      examReviewFromHistory.value = false
      mode.value = 'exam'
      currentQuestions.value = []
      showExamResult.value = false
      return
    }

    showExamResult.value = true
    mode.value = 'exam'
    currentQuestions.value = []
  }

  /**
   * 切换专题并加载对应题库与进度
   */
  async function switchTopic(
    topicId: string,
    options?: { skipPersist?: boolean },
  ): Promise<void> {
    if (mode.value === 'exam') stopTimer()
    showExamResult.value = false
    loadError.value = ''

    try {
      const response = await apiFetch<TopicQuestionsResponse>(
        `/api/topics/${encodeURIComponent(topicId)}/questions`,
      )

      currentTopicId.value = topicId
      examConfig.value = {
        examId: response.topic.id,
        title: response.topic.title,
        examDuration: response.topic.examDuration ?? DEFAULT_EXAM_DURATION,
      }
      allQuestions.value = response.questions

      if (!options?.skipPersist) {
        localStorage.setItem(CURRENT_TOPIC_KEY, topicId)
      }

      wrongQuestionsIds.value = new Set()
      favQuestionsIds.value = new Set()
      wrongCorrectCounts.value = {}
      wrongQuestionHistory.value = []
      specialTrainPassedIds.value = new Set()
      answeredStatus.value = {}
      currentIndex.value = 0
      lastAllIndex.value = 0
      examQuestions.value = []
      examAnswers.value = {}
      examMarkedIds.value = new Set()
      examVisitedIds.value = new Set()
      clearExamSession()
      currentQuestions.value = []

      migrateOldData()
      loadStorage()
      refreshExamHistory()
      switchMode('all', false)
    } catch (error) {
      console.error('Failed to load topic:', error)
      loadError.value = error instanceof Error ? error.message : '加载专题失败'
    }
  }

  /**
   * 导入新专题题库
   */
  async function importTopic(
    title: string,
    questions: Question[],
  ): Promise<{ success: boolean; message: string }> {
    importingTopic.value = true
    try {
      const result = await apiFetch<{ topic: TopicMeta }>('/api/topics', {
        method: 'POST',
        body: JSON.stringify({ title, questions }),
      })
      const list = await apiFetch<TopicsListResponse>('/api/topics')
      topics.value = list.topics
      await switchTopic(result.topic.id)
      return {
        success: true,
        message: `专题「${result.topic.title}」导入成功，共 ${result.topic.questionCount} 题`,
      }
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : '导入专题失败',
      }
    } finally {
      importingTopic.value = false
    }
  }

  /** 初始化加载专题列表与题库 */
  async function init(): Promise<void> {
    topicsLoading.value = true
    loadError.value = ''

    try {
      const data = await apiFetch<TopicsListResponse>('/api/topics')
      topics.value = data.topics

      const savedTopicId = localStorage.getItem(CURRENT_TOPIC_KEY)
      const targetTopicId =
        (savedTopicId && data.topics.some((topic) => topic.id === savedTopicId) && savedTopicId) ||
        data.defaultTopicId ||
        data.topics[0]?.id ||
        ''

      if (!targetTopicId) {
        loadError.value = '暂无可用专题，请先导入题库。'
        return
      }

      await switchTopic(targetTopicId, { skipPersist: true })
      localStorage.setItem(CURRENT_TOPIC_KEY, targetTopicId)
    } catch (error) {
      console.error('Failed to load topics:', error)
      loadError.value = '加载专题失败，请检查后端服务是否已启动。'
    } finally {
      topicsLoading.value = false
    }
  }

  onMounted(() => {
    void init()
  })
  onUnmounted(() => stopTimer())

  watch(currentIndex, () => {
    const q = currentQuestion.value
    if (q && q.type === '多选题' && mode.value === 'exam') {
      const sel = examAnswers.value[q.id] || ''
      currentSelection.value = new Set(sel.split('').filter(Boolean))
    } else {
      currentSelection.value = new Set()
    }

    if (mode.value === 'exam' && !showExamResult.value) {
      markExamQuestionVisited()
    }
  })

  return {
    examConfig,
    topics,
    currentTopicId,
    topicsLoading,
    importingTopic,
    allQuestions,
    currentQuestions,
    currentIndex,
    mode,
    wrongQuestionsIds,
    favQuestionsIds,
    answeredStatus,
    currentSelection,
    examQuestions,
    examAnswers,
    examMarkedIds,
    examVisitedIds,
    examAnsweredCount,
    examUnansweredCount,
    examMarkedCount,
    hasSavedExamSession,
    savedExamSessionSummary,
    timeRemaining,
    examWrongIds,
    examHistoryRecords,
    examReviewFromHistory,
    loadError,
    showAnswerSheet,
    resetConfirmPending,
    modeTitle,
    wrongCount,
    favCount,
    specialTrainPoolCount,
    specialTrainPassedCount,
    specialTrainPassedIds,
    specialTrainView,
    showSpecialTrainViewBar,
    wrongCorrectCounts,
    currentQuestion,
    showQuizCard,
    showEmptyState,
    showExamStart,
    showExamResult,
    showExamAnswerSheet,
    showTimer,
    showProgress,
    timerDisplay,
    timerUrgent,
    progressDisplay,
    emptyStateTitle,
    emptyStateDesc,
    examResultDesc,
    showAddWrongBtn,
    showReviewAllBtn,
    addWrongBtnText,
    addWrongBtnDisabled,
    getQuestionStatus,
    switchMode,
    switchSpecialTrainView,
    selectOption,
    submitMultiAnswer,
    showAnswer,
    nextQuestion,
    prevQuestion,
    toggleFav,
    resetProgress,
    previewImportProgress,
    importProgress,
    exportProgress,
    getProgressSnapshot: getCurrentProgressData,
    applyProgressData: applyImportedProgress,
    jumpToCurrentProgress,
    handleProgressClick,
    startExam,
    submitExam,
    addAllExamWrongToBank,
    jumpToExamQuestion,
    toggleExamMark,
    toggleExamMarkByQuestionId,
    jumpToNextUnanswered,
    jumpToNextMarked,
    openAnswerSheet,
    continueExam,
    reviewExamAll,
    exitExamReview,
    reviewHistoryExam,
    addHistoryWrongToBank,
    removeExamHistoryRecord,
    clearExamHistory,
    applyExamHistoryFromCloud,
    switchTopic,
    importTopic,
  }
}
