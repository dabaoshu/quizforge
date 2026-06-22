<template>
  <div class="quiz-card" :class="{ 'quiz-card--mobile': isMobile }">
    <div class="card-header">
      <div class="card-header-meta">
        <span class="q-type">{{ question.type || '单选题' }}</span>
        <span class="q-difficulty">难度：{{ question.difficulty || '一般' }}</span>
        <span v-if="mode === 'special-train' && specialTrainPassed" class="train-passed-badge">✅ 已通过</span>
        <span v-else-if="mode === 'special-train'" class="train-progress-badge">
          专训 {{ specialTrainCorrectCount }}/{{ specialTrainThreshold }}
        </span>
      </div>
      <button
        v-if="mode !== 'exam'"
        class="fav-btn"
        :class="{ active: isFav }"
        title="收藏题目"
        @click="emit('toggleFav')"
      >
        <span class="star-icon">{{ isFav ? '★' : '☆' }}</span>
        {{ isFav ? '已收藏' : '收藏' }}
      </button>
      <div v-else-if="mode === 'exam' && !showExamResult" class="exam-header-actions">
        <button
          class="exam-mark-btn"
          :class="{ active: isExamMarked }"
          type="button"
          @click="emit('toggleExamMark')"
        >
          {{ isExamMarked ? '🚩 已标记' : '🏳 标记' }}
        </button>
        <button
          v-if="isMobile"
          class="exam-sheet-btn"
          type="button"
          @click="emit('openAnswerSheet')"
        >
          答题卡
        </button>
      </div>
    </div>

    <div class="q-content">
      <p class="q-text">{{ question.question }}</p>
    </div>

    <div class="options-list">
      <div
        v-for="(text, key) in question.options"
        :key="key"
        class="option-item"
        :class="getOptionClass(key)"
        :style="getOptionStyle(key)"
        @click="handleOptionClick(key)"
      >
        <span class="opt-prefix">{{ key }}.</span>
        <span class="opt-text">{{ text }}</span>
      </div>
    </div>

    <div v-if="showFeedback" class="feedback-area">
      <div class="answer-row">
        <span class="ans-label">正确答案：</span>
        <span class="ans-value">{{ question.answer }}</span>
      </div>
      <div class="analysis-box">
        <h4>解析：</h4>
        <p>{{ question.analysis || '暂无详细解析。' }}</p>
      </div>
    </div>

    <div class="card-footer" :class="{ 'card-footer--fixed': isMobile }">
      <div v-if="hasSecondaryActions" class="card-footer-secondary">
        <button v-if="showSubmitMulti" class="btn primary btn-compact" @click="emit('submitMulti')">
          提交答案
        </button>
        <button v-if="showShowAnswer" class="btn outline btn-compact" @click="emit('showAnswer')">
          查看答案
        </button>
        <button
          v-if="mode === 'exam' && !showExamResult"
          class="btn warning btn-compact"
          @click="emit('submitExam')"
        >
          交卷
        </button>
        <button
          v-if="mode === 'exam-review'"
          class="btn warning btn-compact"
          @click="emit('exitReview')"
        >
          结束回顾
        </button>
      </div>
      <div class="card-footer-primary">
        <button class="btn secondary" :disabled="currentIndex === 0" @click="emit('prev')">
          上一题
        </button>
        <button class="btn primary" :disabled="nextDisabled" @click="emit('next')">
          {{ nextLabel }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { SPECIAL_TRAIN_GRADUATE_THRESHOLD } from '../config/specialTrain'
import type { AnswerStatus, Question, QuizMode } from '../types/question'

const props = defineProps<{
  question: Question
  mode: QuizMode
  currentIndex: number
  totalCount: number
  status: AnswerStatus | null
  examSelected: string
  currentSelection: Set<string>
  isFav: boolean
  isExamMarked?: boolean
  showExamResult: boolean
  isMobile?: boolean
  specialTrainCorrectCount?: number
  specialTrainPassed?: boolean
}>()

const specialTrainThreshold = SPECIAL_TRAIN_GRADUATE_THRESHOLD

const emit = defineEmits<{
  toggleFav: []
  selectOption: [key: string, type?: string]
  submitMulti: []
  showAnswer: []
  prev: []
  next: []
  submitExam: []
  exitReview: []
  toggleExamMark: []
  openAnswerSheet: []
}>()

/** 是否显示反馈区域 */
const showFeedback = computed(() => {
  if (props.mode === 'exam') return false
  if (props.mode === 'exam-review') return true
  return !!props.status
})

/** 是否显示提交多选按钮 */
const showSubmitMulti = computed(
  () =>
    props.mode !== 'exam' &&
    props.mode !== 'exam-review' &&
    !props.status &&
    props.question.type === '多选题',
)

/** 是否显示查看答案按钮 */
const showShowAnswer = computed(
  () => props.mode !== 'exam' && props.mode !== 'exam-review' && !props.status,
)

/** 下一题按钮文案 */
const nextLabel = computed(() =>
  props.currentIndex === props.totalCount - 1 ? '完成' : '下一题',
)

/** 下一题是否禁用 */
const nextDisabled = computed(() => props.mode === 'all' && !props.status)

/** 是否有次要操作按钮 */
const hasSecondaryActions = computed(
  () =>
    showSubmitMulti.value ||
    showShowAnswer.value ||
    (props.mode === 'exam' && !props.showExamResult) ||
    props.mode === 'exam-review',
)

/**
 * 选项是否可点击
 */
function isOptionClickable(_key: string): boolean {
  if (props.mode === 'exam') return true
  if (props.mode === 'exam-review') return false
  if (props.status) return false
  return true
}

/**
 * 获取选项 CSS 类
 */
function getOptionClass(key: string): string[] {
  const classes: string[] = []
  const q = props.question

  if (props.mode === 'exam') {
    const selected = props.examSelected || ''
    if (q.type === '多选题' ? props.currentSelection.has(key) : selected === key) {
      classes.push('selected')
    }
    return classes
  }

  if (props.mode === 'exam-review') {
    classes.push('disabled')
    return applyAnswerClasses(classes, key)
  }

  if (props.status) {
    classes.push('disabled')
    return applyAnswerClasses(classes, key)
  }

  if (q.type === '多选题' && props.currentSelection.has(key)) {
    classes.push('selected')
  }

  return classes
}

/**
 * 获取选项样式
 */
function getOptionStyle(key: string): Record<string, string> {
  const style: Record<string, string> = {}
  if (props.mode === 'exam-review' || props.status) {
    const q = props.question
    const selected =
      props.mode === 'exam-review' ? props.examSelected : props.status?.selected
    const isSelected = selected ? String(selected).includes(key) : false
    const isAns = q.answer.includes(key)
    if (q.type === '多选题' && isAns && !isSelected) {
      style.opacity = '0.7'
    }
  }
  if (!isOptionClickable(key)) {
    style.cursor = 'default'
  }
  return style
}

/**
 * 根据作答结果附加样式类
 */
function applyAnswerClasses(classes: string[], key: string): string[] {
  const q = props.question
  const selected =
    props.mode === 'exam-review' ? props.examSelected : props.status?.selected

  if (q.type === '多选题') {
    const isSelected = selected ? String(selected).includes(key) : false
    const isAns = q.answer.includes(key)
    if (isAns && isSelected) classes.push('correct')
    else if (isAns && !isSelected) classes.push('correct')
    else if (!isAns && isSelected) classes.push('wrong')
  } else {
    if (key === q.answer) classes.push('correct')
    else if (key === selected) classes.push('wrong')
  }

  return classes
}

/**
 * 处理选项点击
 */
function handleOptionClick(key: string): void {
  if (!isOptionClickable(key)) return
  emit('selectOption', key, props.question.type)
}
</script>

<style scoped>
.exam-header-actions {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
}

.exam-mark-btn,
.exam-sheet-btn {
  border: 1px solid var(--border);
  background: white;
  border-radius: 999px;
  padding: 6px 12px;
  font-size: 0.8125rem;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}

.exam-mark-btn.active {
  border-color: #f59e0b;
  background: #fff7ed;
  color: #92400e;
}

.exam-sheet-btn:hover,
.exam-mark-btn:hover {
  border-color: var(--primary);
  color: var(--primary);
}

.train-passed-badge,
.train-progress-badge {
  font-size: 0.75rem;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 999px;
  white-space: nowrap;
}

.train-passed-badge {
  background: #dcfce7;
  color: #166534;
}

.train-progress-badge {
  background: #ede9fe;
  color: #5b21b6;
}
</style>
