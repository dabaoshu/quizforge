<template>
  <div class="app-container" :class="{ 'layout-mobile': isMobile }">
    <AppSidebar
      v-if="!isMobile"
      :exam-config="examConfig"
      :mode="mode"
      :wrong-count="wrongCount"
      :fav-count="favCount"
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
    />

    <MobileHeader
      v-if="isMobile"
      :exam-config="examConfig"
      :mode-title="modeTitle"
      :show-timer="showTimer"
      :timer-urgent="timerUrgent"
      :timer-display="timerDisplay"
      :show-progress="showProgress"
      :progress-display="progressDisplay"
      @progress-click="handleProgressClick"
      @open-settings="showMobileSettings = true"
    />

    <main
      class="main-content"
      :class="{ 'has-quiz-actions': isMobile && showQuizCard && !!currentQuestion }"
    >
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
            title="点击查看进度/答题卡"
            @click="handleProgressClick"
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

      <QuizCard
        v-else-if="showQuizCard && currentQuestion"
        :question="currentQuestion"
        :mode="mode"
        :current-index="currentIndex"
        :total-count="currentQuestions.length"
        :status="currentStatus"
        :exam-selected="currentExamSelected"
        :current-selection="currentSelection"
        :is-fav="isCurrentFav"
        :show-exam-result="showExamResult"
        :is-mobile="isMobile"
        @toggle-fav="toggleFav"
        @select-option="selectOption"
        @submit-multi="submitMultiAnswer"
        @show-answer="showAnswer"
        @prev="prevQuestion"
        @next="nextQuestion"
        @submit-exam="submitExam"
        @exit-review="exitExamReview"
      />

      <EmptyState
        v-else-if="showEmptyState"
        :title="emptyStateTitle"
        :description="emptyStateDesc"
        @back="switchMode('all')"
      />

      <ExamStartState v-else-if="showExamStart" @start="startExam" />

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
    </main>

    <MobileTabBar
      v-if="isMobile"
      :mode="mode"
      :wrong-count="wrongCount"
      :fav-count="favCount"
      @switch-mode="handleSwitchMode"
    />

    <MobileSettingsSheet
      :visible="showMobileSettings"
      :reset-confirm-pending="resetConfirmPending"
      :is-logged-in="isLoggedIn"
      :username="user?.username"
      :syncing="syncing"
      @close="showMobileSettings = false"
      @jump-to-current-progress="jumpToCurrentProgress"
      @reset-progress="resetProgress"
      @open-import="showImportModal = true"
      @export-progress="exportProgress"
      @open-login="showLoginModal = true"
      @logout="handleLogout"
      @sync-upload="handleSyncUpload"
      @sync-download="handleSyncDownload"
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

    <ImportProgressModal
      ref="importModalRef"
      :visible="showImportModal"
      :is-mobile="isMobile"
      @close="showImportModal = false"
      @preview="handleImportPreview"
      @confirm="handleImportConfirm"
    />

    <AnswerSheetModal
      :visible="showAnswerSheet"
      :exam-questions="examQuestions"
      :exam-answers="examAnswers"
      :current-index="currentIndex"
      :mode="mode"
      :is-mobile="isMobile"
      @close="showAnswerSheet = false"
      @jump="jumpToExamQuestion"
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
import EmptyState from './components/EmptyState.vue'
import ExamStartState from './components/ExamStartState.vue'
import ExamResultState from './components/ExamResultState.vue'
import AnswerSheetModal from './components/AnswerSheetModal.vue'
import ImportProgressModal from './components/ImportProgressModal.vue'
import LoginModal from './components/LoginModal.vue'
import { useQuiz } from './composables/useQuiz'
import { useAuth } from './composables/useAuth'
import { useProgressSync } from './composables/useProgressSync'
import { useIsMobile } from './composables/useMediaQuery'
import type { QuizMode } from './types/question'

const isMobile = useIsMobile()
const showMobileSettings = ref(false)
const showImportModal = ref(false)
const showLoginModal = ref(false)
const importModalRef = ref<InstanceType<typeof ImportProgressModal> | null>(null)

const auth = useAuth()
const { user, loading: authLoading, error: authError, isLoggedIn, login, register, logout } = auth

const progressSync = useProgressSync()
const { syncing, syncMessage, uploadProgress, downloadProgress } = progressSync

const quiz = useQuiz()

const {
  examConfig,
  mode,
  wrongCount,
  favCount,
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
  examResultDesc,
  showReviewAllBtn,
  showAddWrongBtn,
  addWrongBtnText,
  addWrongBtnDisabled,
  showAnswerSheet,
  examQuestions,
  examAnswers,
  favQuestionsIds,
  getQuestionStatus,
  switchMode,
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
  reviewExamAll,
  exitExamReview,
} = quiz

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

/** 上传本地进度到云端 */
async function handleSyncUpload(): Promise<void> {
  if (!isLoggedIn.value) {
    showLoginModal.value = true
    return
  }

  const snapshot = getProgressSnapshot()
  const ok = await uploadProgress(examConfig.examId, snapshot)
  alert(syncMessage.value || (ok ? '同步成功' : '同步失败'))
}

/** 从云端恢复进度 */
async function handleSyncDownload(): Promise<void> {
  if (!isLoggedIn.value) {
    showLoginModal.value = true
    return
  }

  const cloudData = await downloadProgress(examConfig.examId)
  if (!cloudData) {
    alert(syncMessage.value || '云端暂无刷题记录')
    return
  }

  const merge = confirm('是否合并云端进度到本地？\n\n确定 = 合并保留本地已有记录\n取消 = 用云端进度覆盖本地')
  const result = applyProgressData(cloudData, merge)
  alert(`已从云端恢复：错题 ${result.stats.wrongCount} 道，收藏 ${result.stats.favCount} 道，已作答 ${result.stats.answeredCount} 道`)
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
</script>
