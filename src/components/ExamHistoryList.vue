<template>
  <section v-if="records.length > 0" class="exam-history">
    <div class="exam-history-header">
      <h4>考试记录</h4>
      <button type="button" class="clear-btn" @click="handleClear">清空</button>
    </div>

    <div class="history-list">
      <article v-for="record in records" :key="record.id" class="history-item">
        <div class="history-main">
          <div class="history-score">
            <strong>{{ record.score }}</strong>
            <span>/ {{ record.totalCount }}</span>
            <em>{{ scoreRate(record) }}%</em>
          </div>
          <div class="history-meta">
            <p>{{ formatSubmittedAt(record.submittedAt) }}</p>
            <p>
              用时 {{ formatDuration(record.usedTimeSeconds) }} · 未答 {{ record.unansweredCount }} · 错题
              {{ record.wrongIds.length }}
            </p>
          </div>
        </div>

        <div class="history-actions">
          <button type="button" class="action-btn" @click="emit('review', record.id)">回顾试卷</button>
          <button
            type="button"
            class="action-btn"
            :class="{ active: expandedId === record.id }"
            @click="toggleWrongList(record.id)"
          >
            {{ expandedId === record.id ? '收起错题' : '查看错题' }}
          </button>
          <button
            v-if="record.wrongIds.length > 0"
            type="button"
            class="action-btn"
            @click="emit('addWrong', record.id)"
          >
            加入错题集
          </button>
          <button type="button" class="action-btn danger" @click="emit('delete', record.id)">删除</button>
        </div>

        <ul v-if="expandedId === record.id" class="wrong-list">
          <li v-if="wrongQuestions(record).length === 0">本次考试没有错题</li>
          <li v-for="item in wrongQuestions(record)" :key="item.id">
            <span class="wrong-index">{{ item.index + 1 }}.</span>
            <span class="wrong-text">{{ item.question }}</span>
            <span class="wrong-answer">你的答案：{{ item.selected || '未作答' }} · 正确：{{ item.answer }}</span>
          </li>
        </ul>
      </article>
    </div>
  </section>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import type { ExamHistoryRecord, Question } from '../types/question'
import {
  calcExamScoreRate,
  formatExamDuration,
  formatExamSubmittedAt,
} from '../utils/examHistoryStorage'

const props = defineProps<{
  records: ExamHistoryRecord[]
  questions: Question[]
}>()

const emit = defineEmits<{
  review: [recordId: string]
  addWrong: [recordId: string]
  delete: [recordId: string]
  clear: []
}>()

const expandedId = ref<string | null>(null)

interface WrongQuestionPreview {
  id: string
  index: number
  question: string
  selected: string
  answer: string
}

/**
 * 切换错题列表展开状态
 */
function toggleWrongList(recordId: string): void {
  expandedId.value = expandedId.value === recordId ? null : recordId
}

/**
 * 获取历史记录中的错题预览
 */
function wrongQuestions(record: ExamHistoryRecord): WrongQuestionPreview[] {
  const questionMap = new Map(props.questions.map((q) => [q.id, q]))
  return record.questionIds
    .map((id, index) => {
      const question = questionMap.get(id)
      if (!question || !record.wrongIds.includes(id)) return null
      return {
        id,
        index,
        question: question.question,
        selected: record.answers[id] ?? '',
        answer: question.answer,
      }
    })
    .filter((item): item is WrongQuestionPreview => item !== null)
}

/** 格式化提交时间 */
function formatSubmittedAt(iso: string): string {
  return formatExamSubmittedAt(iso)
}

/** 格式化用时 */
function formatDuration(seconds: number): string {
  return formatExamDuration(seconds)
}

/** 计算得分率 */
function scoreRate(record: ExamHistoryRecord): number {
  return calcExamScoreRate(record.score, record.totalCount)
}

/** 清空全部考试历史 */
function handleClear(): void {
  if (!confirm('确定清空全部考试记录吗？')) return
  expandedId.value = null
  emit('clear')
}
</script>

<style scoped>
.exam-history {
  width: 100%;
  max-width: 640px;
  margin: 24px auto 0;
  text-align: left;
}

.exam-history-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.exam-history-header h4 {
  font-size: 1rem;
  font-weight: 700;
}

.clear-btn {
  border: none;
  background: transparent;
  color: var(--text-muted);
  font-size: 0.8125rem;
  cursor: pointer;
}

.clear-btn:hover {
  color: var(--danger);
}

.history-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-height: 360px;
  overflow-y: auto;
  padding-right: 4px;
}

.history-item {
  border: 1px solid var(--border);
  border-radius: 12px;
  background: white;
  padding: 14px;
}

.history-main {
  display: flex;
  gap: 16px;
  align-items: center;
  margin-bottom: 12px;
}

.history-score {
  min-width: 92px;
  text-align: center;
}

.history-score strong {
  font-size: 1.5rem;
  color: var(--primary);
}

.history-score span {
  font-size: 0.875rem;
  color: var(--text-muted);
}

.history-score em {
  display: block;
  margin-top: 2px;
  font-style: normal;
  font-size: 0.75rem;
  color: var(--text-muted);
}

.history-meta p {
  font-size: 0.8125rem;
  color: var(--text-muted);
  line-height: 1.5;
}

.history-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.action-btn {
  border: 1px solid var(--border);
  background: #f8fafc;
  border-radius: 999px;
  padding: 6px 12px;
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;
}

.action-btn:hover {
  border-color: var(--primary);
  color: var(--primary);
}

.action-btn.active {
  border-color: var(--primary);
  background: rgba(76, 175, 80, 0.1);
  color: var(--primary);
}

.action-btn.danger:hover {
  border-color: var(--danger);
  color: var(--danger);
}

.wrong-list {
  margin-top: 12px;
  padding: 12px;
  border-radius: 10px;
  background: #fff5f5;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.wrong-list li {
  font-size: 0.8125rem;
  line-height: 1.5;
}

.wrong-index {
  font-weight: 700;
  margin-right: 4px;
}

.wrong-text {
  color: var(--text-main);
}

.wrong-answer {
  display: block;
  margin-top: 4px;
  color: #b45309;
}
</style>
