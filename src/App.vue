<template>
  <div class="app-container" :class="{ 'layout-mobile': isMobile }">
    <AppSidebar
      v-if="!isMobile"
      :exam-config="examConfig"
      :mode="mode"
      :wrong-count="wrongCount"
      :fav-count="favCount"
      :reset-confirm-pending="resetConfirmPending"
      @switch-mode="handleSwitchMode"
      @jump-to-current-progress="jumpToCurrentProgress"
      @reset-progress="resetProgress"
      @open-import="showImportModal = true"
      @export-progress="exportProgress"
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
      @close="showMobileSettings = false"
      @jump-to-current-progress="jumpToCurrentProgress"
      @reset-progress="resetProgress"
      @open-import="showImportModal = true"
      @export-progress="exportProgress"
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
import { useQuiz } from './composables/useQuiz'
import { useIsMobile } from './composables/useMediaQuery'
import type { QuizMode } from './types/question'

const isMobile = useIsMobile()
const showMobileSettings = ref(false)
const showImportModal = ref(false)
const importModalRef = ref<InstanceType<typeof ImportProgressModal> | null>(null)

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
