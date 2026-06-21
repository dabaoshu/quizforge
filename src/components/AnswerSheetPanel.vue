<template>
  <div class="answer-sheet-panel" :class="{ 'answer-sheet-panel--sidebar': variant === 'sidebar' }">
    <div class="panel-header">
      <h3>答题卡</h3>
    </div>

    <div class="panel-body">
      <div v-if="showExamStats" class="sheet-stats">
        <span>已答 {{ answeredCount }}</span>
        <span class="stat-unanswered">未答 {{ unansweredCount }}</span>
        <span class="stat-marked">标记 {{ markedCount }}</span>
      </div>

      <div v-if="showLegend" class="sheet-legend">
        <span class="legend-item"><i class="dot dot-unanswered" />未答</span>
        <span class="legend-item"><i class="dot dot-answered" />已答</span>
        <span class="legend-item"><i class="dot dot-marked" />标记</span>
        <span class="legend-item"><i class="dot dot-current" />当前</span>
      </div>

      <p v-if="showLegend && variant === 'modal'" class="sheet-tip">
        点击题号可回看并继续作答；点击 🚩 可标记/取消标记
      </p>

      <div class="answer-sheet-content">
        <div v-for="section in sections" :key="section.type" class="type-section">
          <h4>{{ section.type }}</h4>
          <div class="grid-container">
            <div v-for="item in section.items" :key="item.index" class="grid-item-wrap">
              <div class="grid-item" :class="item.classes" @click="emit('jump', item.index)">
                {{ item.number }}
              </div>
              <button
                v-if="showMarkToggle"
                type="button"
                class="grid-mark-btn"
                :class="{ active: item.marked }"
                :title="item.marked ? '取消标记' : '标记此题'"
                @click.stop="emit('toggleMark', item.questionId)"
              >
                🚩
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div v-if="showQuickNav" class="sheet-footer">
      <button type="button" class="sheet-nav-btn" @click="emit('jumpNextUnanswered')">
        下一未答题
      </button>
      <button type="button" class="sheet-nav-btn" @click="emit('jumpNextMarked')">
        下一标记题
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { Question, QuizMode } from '../types/question'

interface SheetItem {
  index: number
  number: number
  questionId: string
  marked: boolean
  classes: string[]
}

interface SheetSection {
  type: string
  items: SheetItem[]
}

const props = withDefaults(
  defineProps<{
    examQuestions: Question[]
    examAnswers: Record<string, string>
    examMarkedIds?: Set<string>
    currentIndex: number
    mode: QuizMode
    variant?: 'modal' | 'sidebar'
  }>(),
  { variant: 'modal' },
)

const emit = defineEmits<{
  jump: [index: number]
  toggleMark: [questionId: string]
  jumpNextUnanswered: []
  jumpNextMarked: []
}>()

const showExamStats = computed(() => props.mode === 'exam')
const showLegend = computed(() => props.mode === 'exam' || props.mode === 'exam-review')
const showMarkToggle = computed(() => props.mode === 'exam')
const showQuickNav = computed(() => props.mode === 'exam')

const answeredCount = computed(
  () => props.examQuestions.filter((q) => !!props.examAnswers[q.id]).length,
)

const unansweredCount = computed(() => props.examQuestions.length - answeredCount.value)

const markedCount = computed(() => props.examMarkedIds?.size ?? 0)

/** 按题型分组的答题卡数据 */
const sections = computed<SheetSection[]>(() => {
  const result: SheetSection[] = []
  let currentType: string | null = null
  let currentSection: SheetSection | null = null

  props.examQuestions.forEach((q, index) => {
    if (q.type !== currentType) {
      currentType = q.type ?? '未知题型'
      currentSection = { type: currentType, items: [] }
      result.push(currentSection)
    }

    const isAnswered = !!props.examAnswers[q.id]
    const isMarked = props.examMarkedIds?.has(q.id) ?? false
    const classes: string[] = []

    if (props.mode === 'exam-review') {
      const isCorrect = (props.examAnswers[q.id] || '') === q.answer
      if (isAnswered) classes.push('answered')
      else classes.push('unanswered')
      classes.push(isCorrect ? 'correct' : 'wrong')
    } else if (props.mode === 'exam') {
      if (isAnswered) classes.push('answered')
      else classes.push('unanswered')
      if (isMarked) classes.push('marked')
    }

    if (index === props.currentIndex) classes.push('current')

    currentSection!.items.push({
      index,
      number: index + 1,
      questionId: q.id,
      marked: isMarked,
      classes,
    })
  })

  return result
})
</script>

<style scoped>
.answer-sheet-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

.answer-sheet-panel--sidebar {
  background: var(--bg-card);
  flex: 1 1 0;
  min-height: 0;
  height: 100%;
  max-height: 100%;
  overflow: hidden;
}

.panel-header {
  flex-shrink: 0;
  padding: 16px 18px 10px;
  border-bottom: 1px solid var(--border);
}

.panel-header h3 {
  font-size: 1rem;
  font-weight: 700;
}

.panel-body {
  flex: 1 1 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 14px 18px;
}

.answer-sheet-panel--sidebar .sheet-stats,
.answer-sheet-panel--sidebar .sheet-legend {
  flex-shrink: 0;
}

.answer-sheet-panel--sidebar .answer-sheet-content {
  flex: 1 1 0;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  padding-right: 4px;
}

.answer-sheet-panel:not(.answer-sheet-panel--sidebar) {
  flex: 1 1 0;
  min-height: 0;
  height: 100%;
  overflow: hidden;
}

.answer-sheet-panel:not(.answer-sheet-panel--sidebar) .panel-body {
  flex: 1 1 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.answer-sheet-panel:not(.answer-sheet-panel--sidebar) .sheet-stats,
.answer-sheet-panel:not(.answer-sheet-panel--sidebar) .sheet-legend,
.answer-sheet-panel:not(.answer-sheet-panel--sidebar) .sheet-tip {
  flex-shrink: 0;
}

.answer-sheet-panel:not(.answer-sheet-panel--sidebar) .answer-sheet-content {
  flex: 1 1 0;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  padding-right: 4px;
}

.sheet-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 12px;
  font-size: 0.8125rem;
  font-weight: 600;
}

.stat-unanswered {
  color: #64748b;
}

.stat-marked {
  color: #d97706;
}

.sheet-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
  font-size: 0.75rem;
  color: var(--text-muted);
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.dot {
  width: 10px;
  height: 10px;
  border-radius: 3px;
  display: inline-block;
  border: 1px solid var(--border);
}

.dot-unanswered {
  background: #f8fafc;
  border-style: dashed;
}

.dot-answered {
  background: var(--primary);
  border-color: var(--primary);
}

.dot-marked {
  background: #fff7ed;
  border-color: #f59e0b;
}

.dot-current {
  box-shadow: 0 0 0 2px rgba(76, 175, 80, 0.35);
  border-color: var(--primary);
}

.sheet-tip {
  font-size: 0.8125rem;
  color: var(--text-muted);
  margin-bottom: 14px;
  line-height: 1.5;
}

.answer-sheet-content {
  min-height: 0;
}

.type-section {
  margin-bottom: 1.25rem;
}

.type-section:last-child {
  margin-bottom: 0;
}

.type-section h4 {
  margin-bottom: 10px;
  font-size: 0.875rem;
  color: var(--text-muted);
  font-weight: 700;
  border-bottom: 1px solid var(--border);
  padding-bottom: 6px;
}

.grid-container {
  display: grid;
  grid-template-columns: repeat(10, 1fr);
  gap: 8px;
}

.answer-sheet-panel--sidebar .grid-container {
  grid-template-columns: repeat(5, 1fr);
  gap: 6px;
}

.grid-item-wrap {
  position: relative;
}

.grid-item {
  aspect-ratio: 1;
  display: flex;
  justify-content: center;
  align-items: center;
  border: 1px solid var(--border);
  border-radius: 4px;
  cursor: pointer;
  font-weight: 600;
  font-size: 0.85rem;
  transition: all 0.2s;
  background: white;
  color: var(--text-main);
}

.answer-sheet-panel--sidebar .grid-item {
  font-size: 0.75rem;
}

.grid-item:hover {
  border-color: var(--primary);
  background: #eef2ff;
}

.grid-item.unanswered {
  background: #f8fafc;
  color: var(--text-muted);
  border-style: dashed;
  border-color: #cbd5e1;
}

.grid-item.marked {
  box-shadow: inset 0 0 0 2px #f59e0b;
}

.grid-item.marked.unanswered {
  background: #fffbeb;
  color: #92400e;
  border-color: #f59e0b;
}

.grid-item.answered {
  background: var(--primary);
  color: white;
  border-color: var(--primary);
}

.grid-item.current {
  box-shadow: 0 0 0 2px rgba(99, 102, 241, 0.4);
  border-color: var(--primary);
}

.grid-item.correct {
  background: #f0fdf4;
  color: var(--success);
  border-color: var(--success);
}

.grid-item.wrong {
  background: #fef2f2;
  color: var(--danger);
  border-color: var(--danger);
}

.grid-mark-btn {
  position: absolute;
  top: -6px;
  right: -4px;
  width: 18px;
  height: 18px;
  border: none;
  border-radius: 50%;
  background: white;
  font-size: 0.6rem;
  line-height: 1;
  cursor: pointer;
  opacity: 0.85;
  padding: 0;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12);
}

.grid-mark-btn.active {
  background: #fff7ed;
  opacity: 1;
}

.sheet-footer {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 18px 16px;
  border-top: 1px solid var(--border);
  background: var(--bg-card);
}

.answer-sheet-panel--sidebar .sheet-footer {
  flex-direction: column;
}

.sheet-nav-btn {
  width: 100%;
  min-height: 38px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: white;
  font-size: 0.8125rem;
  font-weight: 600;
  cursor: pointer;
}

.sheet-nav-btn:hover {
  border-color: var(--primary);
  color: var(--primary);
}
</style>
