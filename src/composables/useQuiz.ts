import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { examConfig } from '../config/exam'
import type {
  AnswerStatus,
  ExamPaperConfig,
  Question,
  QuizMode,
} from '../types/question'
import {
  buildImportPreview,
  mergeProgressData,
  parseImportInput,
  serializeQuizProgress,
  type ImportPreview,
  type QuizProgressData,
} from '../utils/quizStorage'

const EXAM_DURATION = examConfig.examDuration

/**
 * 刷题应用核心状态与业务逻辑
 */
export function useQuiz() {
  const allQuestions = ref<Question[]>([])
  const currentQuestions = ref<Question[]>([])
  const currentIndex = ref(0)
  const lastAllIndex = ref(0)
  const mode = ref<QuizMode>('all')
  const wrongQuestionsIds = ref(new Set<string>())
  const favQuestionsIds = ref(new Set<string>())
  const answeredStatus = ref<Record<string, AnswerStatus>>({})
  const currentSelection = ref(new Set<string>())

  const examQuestions = ref<Question[]>([])
  const examAnswers = ref<Record<string, string>>({})
  const timeRemaining = ref(EXAM_DURATION)
  const examWrongIds = ref<string[]>([])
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
    const titles: Record<QuizMode, string> = {
      all: '📚 全部题库',
      wrong: '❌ 错题集',
      fav: '⭐ 收藏题集',
      exam: '⏱️ 模拟考试',
      'exam-review': '📖 试卷回顾',
    }
    return titles[mode.value]
  })

  const wrongCount = computed(() => wrongQuestionsIds.value.size)
  const favCount = computed(() => favQuestionsIds.value.size)
  const currentQuestion = computed(() => currentQuestions.value[currentIndex.value] ?? null)

  const showQuizCard = computed(() => {
    if (mode.value === 'exam' && currentQuestions.value.length === 0) return false
    if (mode.value === 'wrong' || mode.value === 'fav') {
      return currentQuestions.value.length > 0
    }
    if (mode.value === 'exam-review') return true
    if (mode.value === 'all') return currentQuestions.value.length > 0
    if (mode.value === 'exam') return currentQuestions.value.length > 0
    return false
  })

  const showEmptyState = computed(() => {
    return (mode.value === 'wrong' || mode.value === 'fav') && currentQuestions.value.length === 0
  })

  const showExamResult = ref(false)

  const showExamStart = computed(
    () => mode.value === 'exam' && currentQuestions.value.length === 0 && !showExamResult.value,
  )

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
  const progressDisplay = computed(
    () => `${currentIndex.value + 1} / ${currentQuestions.value.length}`,
  )

  const emptyStateTitle = computed(() => (mode.value === 'fav' ? '暂无收藏' : '暂无题目'))

  const emptyStateDesc = computed(() =>
    mode.value === 'fav'
      ? '还没有收藏任何题目，在刷题时点击 ☆ 可收藏题目。'
      : '当前列表中没有可练习的题目。',
  )

  /**
   * 获取 localStorage 键名
   */
  function getStorageKey(key: string): string {
    return `${key}_${examConfig.examId}`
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
    if (mode.value === 'all') lastAllIndex.value = currentIndex.value
    localStorage.setItem(getStorageKey('ai_quiz_last_index'), String(lastAllIndex.value))
  }

  /**
   * 获取当前题目的作答状态
   */
  function getQuestionStatus(qId: string): AnswerStatus | null {
    const status = answeredStatus.value[qId]
    if (mode.value === 'wrong' && status && !status.isWrongModeAnswer) return null
    if (mode.value === 'fav' && status && !status.isFavModeAnswer) return null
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
      }
    } else if (mode.value === 'exam') {
      examAnswers.value = { ...examAnswers.value, [q.id]: key }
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
      },
    }

    if (!isCorrect) {
      wrongQuestionsIds.value = new Set([...wrongQuestionsIds.value, q.id])
    } else if (wrongQuestionsIds.value.has(q.id)) {
      const next = new Set(wrongQuestionsIds.value)
      next.delete(q.id)
      wrongQuestionsIds.value = next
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
      },
    }
    wrongQuestionsIds.value = new Set([...wrongQuestionsIds.value, q.id])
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
        if (wrongQuestionsIds.value.size > 0) {
          alert(`本轮结束！还有 ${wrongQuestionsIds.value.size} 道错题未完全掌握，开启下一轮复习！💪`)
          switchMode('wrong', true)
        } else {
          alert('太棒了！你已经消灭了所有的错题！🎉')
          switchMode('all', true)
        }
      } else if (mode.value === 'fav') {
        alert('本轮收藏题集浏览完毕！')
        switchMode('all', true)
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
      examId: examConfig.examId,
      wrongIds: [...wrongQuestionsIds.value],
      favIds: [...favQuestionsIds.value],
      answeredStatus: { ...answeredStatus.value },
      lastIndex: lastAllIndex.value,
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
      examConfig.examId,
      [...wrongQuestionsIds.value],
      [...favQuestionsIds.value],
      answeredStatus.value,
      lastAllIndex.value,
    )

    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `quiz-progress-${examConfig.examId}-${Date.now()}.json`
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

    wrongQuestionsIds.value = new Set()
    favQuestionsIds.value = new Set()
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
    const examId = examConfig.examId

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
    const paper = generateExam()
    if (paper.length === 0) {
      alert('题库为空，无法组卷！')
      return
    }

    examQuestions.value = paper
    examAnswers.value = {}
    currentQuestions.value = paper
    currentIndex.value = 0
    currentSelection.value = new Set()
    showExamResult.value = false
    startTimer()
  }

  /** 启动考试计时器 */
  function startTimer(): void {
    timeRemaining.value = EXAM_DURATION
    if (examTimerInterval) clearInterval(examTimerInterval)

    examTimerInterval = setInterval(() => {
      timeRemaining.value--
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
    let score = 0
    const wrongIds: string[] = []

    examQuestions.value.forEach((q) => {
      const selected = examAnswers.value[q.id] || ''
      if (selected === q.answer) {
        score++
        if (wrongQuestionsIds.value.has(q.id)) {
          const next = new Set(wrongQuestionsIds.value)
          next.delete(q.id)
          wrongQuestionsIds.value = next
        }
      } else if (!wrongQuestionsIds.value.has(q.id)) {
        wrongIds.push(q.id)
      }
    })

    examWrongIds.value = wrongIds
    saveStorage()

    const usedTime = EXAM_DURATION - timeRemaining.value
    const um = Math.floor(usedTime / 60).toString().padStart(2, '0')
    const us = (usedTime % 60).toString().padStart(2, '0')

    examResultDesc.value = `得分：<b>${score} / ${examQuestions.value.length}</b><br>用时：${um}:${us}<br>本次新增错题：${wrongIds.length}道`
    showReviewAllBtn.value = true
    showAddWrongBtn.value = wrongIds.length > 0
    addWrongBtnText.value = '一键加入错题集'
    addWrongBtnDisabled.value = false
    showExamResult.value = true
    currentQuestions.value = []
  }

  /** 一键加入错题集 */
  function addAllExamWrongToBank(): void {
    examWrongIds.value.forEach((id) => wrongQuestionsIds.value.add(id))
    wrongQuestionsIds.value = new Set(wrongQuestionsIds.value)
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
  }

  /** 回顾整卷 */
  function reviewExamAll(): void {
    mode.value = 'exam-review'
    currentQuestions.value = examQuestions.value
    currentIndex.value = 0
    currentSelection.value = new Set()
    showExamResult.value = false
  }

  /** 结束试卷回顾 */
  function exitExamReview(): void {
    showExamResult.value = true
    mode.value = 'exam'
    currentQuestions.value = []
  }

  /** 初始化加载题库 */
  async function init(): Promise<void> {
    try {
      const response = await fetch('/api/questions')
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`)
      allQuestions.value = (await response.json()) as Question[]
      migrateOldData()
      loadStorage()
      switchMode('all', false)
    } catch (error) {
      console.error('Failed to load questions:', error)
      loadError.value = '加载题目失败，请检查后端服务是否已启动。'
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
  })

  return {
    examConfig,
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
    timeRemaining,
    examWrongIds,
    loadError,
    showAnswerSheet,
    resetConfirmPending,
    modeTitle,
    wrongCount,
    favCount,
    currentQuestion,
    showQuizCard,
    showEmptyState,
    showExamStart,
    showExamResult,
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
    reviewExamAll,
    exitExamReview,
  }
}
