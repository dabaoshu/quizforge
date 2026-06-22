<template>
  <div class="app-container" :class="{ 'layout-mobile': isMobile }">
    <AppSidebar
      v-if="!isMobile"
      :exam-config="examConfig"
      :topics="topics"
      :current-topic-id="currentTopicId"
      :topics-loading="topicsLoading"
      :mode="mode"
      :wrong-count="wrongCount"
      :fav-count="favCount"
      :special-train-pool-count="specialTrainPoolCount"
      :reset-confirm-pending="resetConfirmPending"
      :is-logged-in="isLoggedIn"
      :username="user?.username"
      :syncing="syncing"
      @switch-mode="handleSwitchMode"
      @jump-to-current-progress="jumpToCurrentProgress"
      @reset-progress="resetProgress"
      @open-import="showImportModal = true"
      @export-progress="exportProgress"
      @open-login="showLoginModal = true"
      @logout="handleLogout"
      @sync-upload="handleSyncUpload"
      @sync-download="handleSyncDownload"
      @switch-topic="handleSwitchTopic"
      @open-import-topic="showImportTopicModal = true"
    />

    <MobileHeader
      v-if="isMobile"
      :exam-config="examConfig"
      :topics="topics"
      :current-topic-id="currentTopicId"
      :topics-loading="topicsLoading"
      :mode-title="modeTitle"
      :show-timer="showTimer"
      :timer-urgent="timerUrgent"
      :timer-display="timerDisplay"
      :show-progress="showProgress"
      :progress-display="progressDisplay"
      @progress-click="handleProgressClick"
      @open-settings="showMobileSettings = true"
      @switch-topic="handleSwitchTopic"
      @open-import-topic="showImportTopicModal = true"
    />

    <div class="content-area">
      <main
        class="main-content"
        :class="{
          'main-content--with-sheet': showDesktopAnswerSheet,
          'has-quiz-actions': isMobile && showQuizCard && !!currentQuestion,
        }"
      >
        <div class="main-content-primary">
      <header v-if="!isMobile" class="top-bar">
        <h2>{{ modeTitle }}</h2>
        <div class="user-actions">
          <span
            v-if="showTimer"
            class="timer"
            :class="{ urgent: timerUrgent }"
            title="考试剩余时间"
          >
            {{ timerDisplay }}
          </span>
          <span
            v-if="showProgress"
            id="current-index-display"
            :title="showDesktopAnswerSheet ? '当前答题进度' : '点击查看进度/答题卡'"
            :class="{ 'progress-static': showDesktopAnswerSheet }"
            @click="handleDesktopProgressClick"
          >
            {{ progressDisplay }}
          </span>
        </div>
      </header>

      <div v-if="loadError" class="empty-state">
        <div class="empty-icon">⚠️</div>
        <h3>加载失败</h3>
        <p>{{ loadError }}</p>
      </div>

      <SpecialTrainViewBar
        v-else-if="showSpecialTrainViewBar"
        :model-value="specialTrainView"
        :pending-count="specialTrainPoolCount"
        :passed-count="specialTrainPassedCount"
        @update:model-value="switchSpecialTrainView"
      />

      <QuizCard
        v-if="!loadError && showQuizCard && currentQuestion"
        :question="currentQuestion"
        :mode="mode"
        :current-index="currentIndex"
        :total-count="currentQuestions.length"
        :status="currentStatus"
        :exam-selected="currentExamSelected"
        :current-selection="currentSelection"
        :is-fav="isCurrentFav"
        :is-exam-marked="isCurrentExamMarked"
        :show-exam-result="showExamResult"
        :is-mobile="isMobile"
        :special-train-correct-count="currentSpecialTrainCorrectCount"
        :special-train-passed="isCurrentSpecialTrainPassed"
        @toggle-fav="toggleFav"
        @select-option="selectOption"
        @submit-multi="submitMultiAnswer"
        @show-answer="showAnswer"
        @prev="prevQuestion"
        @next="nextQuestion"
        @submit-exam="submitExam"
        @exit-review="exitExamReview"
        @toggle-exam-mark="toggleExamMark"
        @open-answer-sheet="openAnswerSheet"
      />

      <EmptyState
        v-else-if="!loadError && showEmptyState"
        :title="emptyStateTitle"
        :description="emptyStateDesc"
        @back="switchMode('all')"
      />

      <ExamStartState
        v-else-if="showExamStart"
        :has-saved-session="hasSavedExamSession"
        :saved-session-summary="savedExamSessionSummary"
        :exam-history-records="examHistoryRecords"
        :questions="allQuestions"
        @start="startExam"
        @continue="continueExam"
        @review-history="reviewHistoryExam"
        @add-history-wrong="addHistoryWrongToBank"
        @delete-history="removeExamHistoryRecord"
        @clear-history="clearExamHistory"
      />

      <ExamResultState
        v-else-if="showExamResult"
        :result-desc="examResultDesc"
        :show-review-all="showReviewAllBtn"
        :show-add-wrong="showAddWrongBtn"
        :add-wrong-text="addWrongBtnText"
        :add-wrong-disabled="addWrongBtnDisabled"
        @review-all="reviewExamAll"
        @add-wrong="addAllExamWrongToBank"
        @exit="switchMode('all')"
      />
        </div>

        <aside v-if="showDesktopAnswerSheet" class="answer-sheet-sidebar">
          <AnswerSheetPanel
            :exam-questions="examQuestions"
            :exam-answers="examAnswers"
            :exam-marked-ids="examMarkedIds"
            :current-index="currentIndex"
            :mode="mode"
            variant="sidebar"
            @jump="jumpToExamQuestion"
            @toggle-mark="toggleExamMarkByQuestionId"
            @jump-next-unanswered="jumpToNextUnanswered"
            @jump-next-marked="jumpToNextMarked"
          />
        </aside>
      </main>
    </div>

    <MobileTabBar
      v-if="isMobile"
      :mode="mode"
      :wrong-count="wrongCount"
      :fav-count="favCount"
      :special-train-pool-count="specialTrainPoolCount"
      @switch-mode="handleSwitchMode"
    />

    <MobileSettingsSheet
      :visible="showMobileSettings"
      :reset-confirm-pending="resetConfirmPending"
      :is-logged-in="isLoggedIn"
      :username="user?.username"
      :syncing="syncing"
      :topics="topics"
      :current-topic-id="currentTopicId"
      :topics-loading="topicsLoading"
      @close="showMobileSettings = false"
      @jump-to-current-progress="jumpToCurrentProgress"
      @reset-progress="resetProgress"
      @open-import="showImportModal = true"
      @export-progress="exportProgress"
      @open-login="showLoginModal = true"
      @logout="handleLogout"
      @sync-upload="handleSyncUpload"
      @sync-download="handleSyncDownload"
      @open-import-topic="showImportTopicModal = true"
      @switch-topic="handleSwitchTopic"
    />

    <LoginModal
      :visible="showLoginModal"
      :is-mobile="isMobile"
      :loading="authLoading"
      :error-message="authError"
      @close="showLoginModal = false"
      @login="handleLogin"
      @register="handleRegister"
    />

    <ImportTopicModal
      :visible="showImportTopicModal"
      :is-mobile="isMobile"
      :importing="importingTopic"
      @close="showImportTopicModal = false"
      @import="handleImportTopic"
    />

    <ImportProgressModal
      ref="importModalRef"
      :visible="showImportModal"
      :is-mobile="isMobile"
      @close="showImportModal = false"
      @preview="handleImportPreview"
      @confirm="handleImportConfirm"
    />

    <AnswerSheetModal
      v-if="isMobile"
      :visible="showAnswerSheet"
      :exam-questions="examQuestions"
      :exam-answers="examAnswers"
      :exam-marked-ids="examMarkedIds"
      :current-index="currentIndex"
      :mode="mode"
      :is-mobile="isMobile"
      @close="showAnswerSheet = false"
      @jump="jumpToExamQuestion"
      @toggle-mark="toggleExamMarkByQuestionId"
      @jump-next-unanswered="jumpToNextUnanswered"
      @jump-next-marked="jumpToNextMarked"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import AppSidebar from './components/AppSidebar.vue'
import MobileHeader from './components/MobileHeader.vue'
import MobileTabBar from './components/MobileTabBar.vue'
import MobileSettingsSheet from './components/MobileSettingsSheet.vue'
import QuizCard from './components/QuizCard.vue'
import SpecialTrainViewBar from './components/SpecialTrainViewBar.vue'
import EmptyState from './components/EmptyState.vue'
import ExamStartState from './components/ExamStartState.vue'
import ExamResultState from './components/ExamResultState.vue'
import AnswerSheetModal from './components/AnswerSheetModal.vue'
import AnswerSheetPanel from './components/AnswerSheetPanel.vue'
import ImportProgressModal from './components/ImportProgressModal.vue'
import ImportTopicModal from './components/ImportTopicModal.vue'
import LoginModal from './components/LoginModal.vue'
import { useQuiz } from './composables/useQuiz'
import { useAuth } from './composables/useAuth'
import { useProgressSync } from './composables/useProgressSync'
import { useIsMobile } from './composables/useMediaQuery'
import type { QuizMode, Question } from './types/question'

const isMobile = useIsMobile()
const showMobileSettings = ref(false)
const showImportModal = ref(false)
const showImportTopicModal = ref(false)
const showLoginModal = ref(false)
const importModalRef = ref<InstanceType<typeof ImportProgressModal> | null>(null)

const auth = useAuth()
const { user, loading: authLoading, error: authError, isLoggedIn, login, register, logout } = auth

const progressSync = useProgressSync()
const { syncing, syncMessage, uploadAll, downloadAll } = progressSync

const quiz = useQuiz()

const {
  examConfig,
  topics,
  currentTopicId,
  topicsLoading,
  importingTopic,
  mode,
  wrongCount,
  favCount,
  specialTrainPoolCount,
  specialTrainPassedCount,
  specialTrainView,
  showSpecialTrainViewBar,
  specialTrainPassedIds,
  wrongCorrectCounts,
  resetConfirmPending,
  modeTitle,
  showTimer,
  timerUrgent,
  timerDisplay,
  showProgress,
  progressDisplay,
  loadError,
  showQuizCard,
  currentQuestion,
  currentQuestions,
  currentIndex,
  currentSelection,
  showEmptyState,
  emptyStateTitle,
  emptyStateDesc,
  showExamStart,
  showExamResult,
  showExamAnswerSheet,
  examResultDesc,
  showReviewAllBtn,
  showAddWrongBtn,
  addWrongBtnText,
  addWrongBtnDisabled,
  showAnswerSheet,
  examQuestions,
  examAnswers,
  examMarkedIds,
  examHistoryRecords,
  allQuestions,
  hasSavedExamSession,
  savedExamSessionSummary,
  favQuestionsIds,
  getQuestionStatus,
  switchMode,
  switchSpecialTrainView,
  selectOption,
  submitMultiAnswer,
  showAnswer,
  prevQuestion,
  nextQuestion,
  toggleFav,
  resetProgress,
  previewImportProgress,
  importProgress,
  exportProgress,
  getProgressSnapshot,
  applyProgressData,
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
  reviewHistoryExam,
  addHistoryWrongToBank,
  removeExamHistoryRecord,
  clearExamHistory,
  applyExamHistoryFromCloud,
  reviewExamAll,
  exitExamReview,
  switchTopic,
  importTopic,
} = quiz

/** PC 端考试进行中是否在右侧常驻答题卡 */
const showDesktopAnswerSheet = computed(
  () => !isMobile.value && showExamAnswerSheet.value,
)

/** PC 端进度点击：右侧已有答题卡时不弹窗 */
function handleDesktopProgressClick(): void {
  if (showDesktopAnswerSheet.value) return
  handleProgressClick()
}

/** 预览导入数据 */
function handleImportPreview(input: string): void {
  const { preview, error } = previewImportProgress(input)
  importModalRef.value?.setPreviewResult(preview, error)
}

/** 确认导入历史数据 */
function handleImportConfirm(input: string, merge: boolean): void {
  const result = importProgress(input, merge)
  if (!result.success) {
    importModalRef.value?.setPreviewResult(null, result.message)
    return
  }

  alert(result.message)
  showImportModal.value = false
}

/** 用户登录 */
async function handleLogin(username: string, password: string): Promise<void> {
  const ok = await login(username, password)
  if (!ok) return
  showLoginModal.value = false
  alert(`欢迎回来，${user.value?.username}！`)
}

/** 用户注册 */
async function handleRegister(username: string, password: string): Promise<void> {
  const ok = await register(username, password)
  if (!ok) return
  showLoginModal.value = false
  alert(`注册成功，${user.value?.username}！你可以立即同步本地刷题进度到云端。`)
}

/** 退出登录 */
function handleLogout(): void {
  logout()
}

/** 上传本地进度与考试历史到云端 */
async function handleSyncUpload(): Promise<void> {
  if (!isLoggedIn.value) {
    showLoginModal.value = true
    return
  }

  const snapshot = getProgressSnapshot()
  const ok = await uploadAll(examConfig.value.examId, snapshot, examHistoryRecords.value)
  alert(syncMessage.value || (ok ? '同步成功' : '同步失败'))
}

/** 从云端恢复进度与考试历史 */
async function handleSyncDownload(): Promise<void> {
  if (!isLoggedIn.value) {
    showLoginModal.value = true
    return
  }

  const { progress: cloudProgress, examHistory: cloudExamHistory } = await downloadAll(
    examConfig.value.examId,
  )

  if (!cloudProgress && !cloudExamHistory) {
    alert(syncMessage.value || '云端暂无刷题记录或考试历史')
    return
  }

  const merge = confirm(
    '是否合并云端数据到本地？\n\n确定 = 合并保留本地已有记录\n取消 = 用云端数据覆盖本地',
  )

  const messages: string[] = []

  if (cloudProgress) {
    const result = applyProgressData(cloudProgress, merge)
    messages.push(
      `刷题进度：错题 ${result.stats.wrongCount} 道，收藏 ${result.stats.favCount} 道，已作答 ${result.stats.answeredCount} 道`,
    )
  }

  if (cloudExamHistory) {
    const count = applyExamHistoryFromCloud(cloudExamHistory, merge)
    messages.push(`考试历史：${count} 条记录`)
  }

  alert(`已从云端恢复：${messages.join('；')}`)
}

/** 切换专题 */
async function handleSwitchTopic(topicId: string): Promise<void> {
  if (topicId === currentTopicId.value) return

  const inExam = mode.value === 'exam' && !showExamResult.value
  if (inExam && !confirm('切换专题将退出当前考试，确定继续吗？')) return

  showMobileSettings.value = false
  await switchTopic(topicId)
}

/** 导入专题题库 */
async function handleImportTopic(title: string, questions: Question[]): Promise<void> {
  const result = await importTopic(title, questions)
  alert(result.message)
  if (result.success) showImportTopicModal.value = false
}

/** 切换模式并关闭移动端设置面板 */
function handleSwitchMode(newMode: QuizMode): void {
  showMobileSettings.value = false
  switchMode(newMode)
}

/** 当前题目作答状态 */
const currentStatus = computed(() => {
  if (!currentQuestion.value) return null
  return getQuestionStatus(currentQuestion.value.id)
})

/** 当前考试选中答案 */
const currentExamSelected = computed(() => {
  if (!currentQuestion.value) return ''
  if (mode.value !== 'exam' && mode.value !== 'exam-review') return ''
  return examAnswers.value[currentQuestion.value.id] || ''
})

/** 当前题目是否已收藏 */
const isCurrentFav = computed(() => {
  if (!currentQuestion.value) return false
  return favQuestionsIds.value.has(currentQuestion.value.id)
})

/** 当前考试题目是否已标记 */
const isCurrentExamMarked = computed(() => {
  if (!currentQuestion.value) return false
  return examMarkedIds.value.has(currentQuestion.value.id)
})

/** 当前题目专训累计答对次数 */
const currentSpecialTrainCorrectCount = computed(() => {
  if (!currentQuestion.value) return 0
  return wrongCorrectCounts.value[currentQuestion.value.id] ?? 0
})

/** 当前题目是否已在专训中通过 */
const isCurrentSpecialTrainPassed = computed(() => {
  if (!currentQuestion.value) return false
  return specialTrainPassedIds.value.has(currentQuestion.value.id)
})
</script>
