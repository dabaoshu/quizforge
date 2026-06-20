<template>
  <div class="modal" :class="{ hidden: !visible, 'modal--mobile': isMobile }">
    <div class="modal-overlay" @click="emit('close')" />
    <div class="modal-content" :class="{ 'modal-content--sheet': isMobile }">
      <div class="modal-header">
        <h3>答题卡</h3>
        <button class="close-btn" @click="emit('close')">×</button>
      </div>
      <div class="modal-body">
        <div class="answer-sheet-content">
          <div v-for="section in sections" :key="section.type" class="type-section">
            <h4>{{ section.type }}</h4>
            <div class="grid-container">
              <div
                v-for="item in section.items"
                :key="item.index"
                class="grid-item"
                :class="item.classes"
                @click="emit('jump', item.index)"
              >
                {{ item.number }}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { Question, QuizMode } from '../types/question'

interface SheetItem {
  index: number
  number: number
  classes: string[]
}

interface SheetSection {
  type: string
  items: SheetItem[]
}

const props = defineProps<{
  visible: boolean
  examQuestions: Question[]
  examAnswers: Record<string, string>
  currentIndex: number
  mode: QuizMode
  isMobile?: boolean
}>()

const emit = defineEmits<{
  close: []
  jump: [index: number]
}>()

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

    const classes: string[] = []
    if (props.examAnswers[q.id]) classes.push('answered')

    if (props.mode === 'exam-review') {
      const isCorrect = (props.examAnswers[q.id] || '') === q.answer
      classes.push(isCorrect ? 'correct' : 'wrong')
    }

    if (index === props.currentIndex) classes.push('current')

    currentSection!.items.push({
      index,
      number: index + 1,
      classes,
    })
  })

  return result
})
</script>
