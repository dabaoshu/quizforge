<template>
  <nav class="mobile-tab-bar" aria-label="主导航">
    <button
      type="button"
      class="tab-item"
      :class="{ active: mode === 'all' }"
      @click="emit('switchMode', 'all')"
    >
      <span class="tab-icon">📚</span>
      <span class="tab-label">全部</span>
    </button>
    <button
      type="button"
      class="tab-item"
      :class="{ active: mode === 'wrong' }"
      @click="emit('switchMode', 'wrong')"
    >
      <span class="tab-icon">❌</span>
      <span class="tab-label">错题</span>
      <span v-if="wrongCount > 0" class="tab-badge">{{ wrongCount }}</span>
    </button>
    <button
      type="button"
      class="tab-item"
      :class="{ active: mode === 'fav' }"
      @click="emit('switchMode', 'fav')"
    >
      <span class="tab-icon">⭐</span>
      <span class="tab-label">收藏</span>
      <span v-if="favCount > 0" class="tab-badge tab-badge-fav">{{ favCount }}</span>
    </button>
    <button
      type="button"
      class="tab-item"
      :class="{ active: mode === 'special-train' }"
      @click="emit('switchMode', 'special-train')"
    >
      <span class="tab-icon">🎯</span>
      <span class="tab-label">专训</span>
      <span v-if="specialTrainPoolCount > 0" class="tab-badge tab-badge-train">{{ specialTrainPoolCount }}</span>
    </button>
    <button
      type="button"
      class="tab-item"
      :class="{ active: mode === 'exam' || mode === 'exam-review' }"
      @click="emit('switchMode', 'exam')"
    >
      <span class="tab-icon">⏱️</span>
      <span class="tab-label">考试</span>
    </button>
  </nav>
</template>

<script setup lang="ts">
import type { QuizMode } from '../types/question'

defineProps<{
  mode: QuizMode
  wrongCount: number
  favCount: number
  specialTrainPoolCount: number
}>()

const emit = defineEmits<{
  switchMode: [mode: QuizMode]
}>()
</script>

<style scoped>
.mobile-tab-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 200;
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  min-height: var(--mobile-tab-bar-height);
  padding-bottom: env(safe-area-inset-bottom, 0px);
  background: rgba(255, 255, 255, 0.98);
  border-top: 1px solid var(--border);
  box-shadow: 0 -4px 16px rgba(15, 23, 42, 0.06);
}

.tab-item {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  padding: 6px 4px;
  -webkit-tap-highlight-color: transparent;
}

.tab-item.active {
  color: var(--primary);
}

.tab-icon {
  font-size: 1.25rem;
  line-height: 1;
}

.tab-label {
  font-size: 0.7rem;
  font-weight: 600;
}

.tab-badge {
  position: absolute;
  top: 4px;
  right: calc(50% - 24px);
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 999px;
  background: var(--danger);
  color: white;
  font-size: 0.65rem;
  font-weight: 700;
  line-height: 16px;
  text-align: center;
}

.tab-badge-fav {
  background: #f59e0b;
}

.tab-badge-train {
  background: #8b5cf6;
}
</style>
