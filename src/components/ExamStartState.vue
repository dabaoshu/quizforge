<template>
  <div class="empty-state">
    <div class="empty-icon">⏱️</div>
    <h3>模拟考试</h3>
    <p class="exam-desc">
      考试时长：90分钟。<br />系统将从题库随机抽取试题。准备好了吗？
    </p>

    <div v-if="hasSavedSession" class="saved-session-box">
      <p class="saved-session-title">发现未完成的考试</p>
      <p class="saved-session-desc">{{ savedSessionSummary }}</p>
      <button class="btn outline" @click="emit('continue')">继续考试</button>
    </div>

    <button class="btn primary" @click="emit('start')">
      {{ hasSavedSession ? '开始新考试' : '开始考试' }}
    </button>

    <ExamHistoryList
      :records="examHistoryRecords"
      :questions="questions"
      @review="emit('reviewHistory', $event)"
      @add-wrong="emit('addHistoryWrong', $event)"
      @delete="emit('deleteHistory', $event)"
      @clear="emit('clearHistory')"
    />
  </div>
</template>

<script setup lang="ts">
import type { ExamHistoryRecord, Question } from '../types/question'
import ExamHistoryList from './ExamHistoryList.vue'

defineProps<{
  hasSavedSession?: boolean
  savedSessionSummary?: string
  examHistoryRecords: ExamHistoryRecord[]
  questions: Question[]
}>()

const emit = defineEmits<{
  start: []
  continue: []
  reviewHistory: [recordId: string]
  addHistoryWrong: [recordId: string]
  deleteHistory: [recordId: string]
  clearHistory: []
}>()
</script>

<style scoped>
.saved-session-box {
  width: 100%;
  max-width: 420px;
  margin: 0 auto 16px;
  padding: 14px 16px;
  border: 1px solid #fde68a;
  background: #fffbeb;
  border-radius: 12px;
  text-align: left;
}

.saved-session-title {
  font-size: 0.9375rem;
  font-weight: 700;
  color: #92400e;
  margin-bottom: 6px;
}

.saved-session-desc {
  font-size: 0.8125rem;
  color: #78350f;
  margin-bottom: 12px;
  line-height: 1.5;
}

.saved-session-box .btn.outline {
  width: 100%;
}
</style>
