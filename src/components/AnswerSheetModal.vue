<template>
  <Teleport to="body">
    <div
      v-if="visible"
      class="modal answer-sheet-modal"
      :class="{ 'answer-sheet-modal--mobile': isMobile }"
      @click.self="emit('close')"
    >
      <div class="modal-overlay" @click="emit('close')" />
      <div class="modal-content answer-sheet-modal-content">
        <div class="modal-header">
          <h3>答题卡</h3>
          <button type="button" class="close-btn" aria-label="关闭" @click="emit('close')">×</button>
        </div>
        <div class="modal-body answer-sheet-modal-body">
          <AnswerSheetPanel
            :exam-questions="examQuestions"
            :exam-answers="examAnswers"
            :exam-marked-ids="examMarkedIds"
            :current-index="currentIndex"
            :mode="mode"
            variant="modal"
            @jump="handleJump"
            @toggle-mark="emit('toggleMark', $event)"
            @jump-next-unanswered="emit('jumpNextUnanswered')"
            @jump-next-marked="emit('jumpNextMarked')"
          />
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import type { Question, QuizMode } from '../types/question'
import AnswerSheetPanel from './AnswerSheetPanel.vue'

defineProps<{
  visible: boolean
  examQuestions: Question[]
  examAnswers: Record<string, string>
  examMarkedIds?: Set<string>
  currentIndex: number
  mode: QuizMode
  isMobile?: boolean
}>()

const emit = defineEmits<{
  close: []
  jump: [index: number]
  toggleMark: [questionId: string]
  jumpNextUnanswered: []
  jumpNextMarked: []
}>()

/** 跳转题目并关闭弹窗 */
function handleJump(index: number): void {
  emit('jump', index)
  emit('close')
}
</script>

<style scoped>
.answer-sheet-modal-content {
  display: flex;
  flex-direction: column;
  width: min(640px, 92vw);
  max-height: min(85vh, 900px);
  min-height: min(520px, 80vh);
  overflow: hidden;
}

.answer-sheet-modal-body {
  flex: 1 1 auto;
  min-height: 0;
  padding: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.answer-sheet-modal-body :deep(.answer-sheet-panel) {
  flex: 1 1 0;
  min-height: 0;
  height: 100%;
  overflow: hidden;
}

.answer-sheet-modal-body :deep(.panel-header) {
  display: none;
}

.answer-sheet-modal-body :deep(.panel-body) {
  padding-top: 12px;
}

.answer-sheet-modal--mobile {
  align-items: flex-end;
  padding: 0;
}

.answer-sheet-modal--mobile .answer-sheet-modal-content {
  width: 100%;
  max-width: none;
  min-height: 72dvh;
  max-height: 92dvh;
  height: 92dvh;
  border-radius: 16px 16px 0 0;
}

.answer-sheet-modal--mobile .answer-sheet-modal-body :deep(.panel-body) {
  padding-top: 8px;
}
</style>
