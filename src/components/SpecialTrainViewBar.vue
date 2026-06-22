<template>
  <div class="special-train-view-bar" role="tablist" aria-label="专训分类">
    <button
      v-for="tab in tabs"
      :key="tab.id"
      type="button"
      class="view-tab"
      :class="{ active: modelValue === tab.id }"
      role="tab"
      :aria-selected="modelValue === tab.id"
      @click="emit('update:modelValue', tab.id)"
    >
      <span class="view-tab-label">{{ tab.label }}</span>
      <span class="view-tab-count">{{ tab.count }}</span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { SpecialTrainView } from '../types/question'

const props = defineProps<{
  modelValue: SpecialTrainView
  pendingCount: number
  passedCount: number
}>()

const emit = defineEmits<{
  'update:modelValue': [view: SpecialTrainView]
}>()

/** 专训分类标签配置 */
const tabs = computed(() => [
  { id: 'practice' as const, label: '随机练习', count: props.pendingCount },
  { id: 'pending' as const, label: '未通过', count: props.pendingCount },
  { id: 'passed' as const, label: '已通过', count: props.passedCount },
])
</script>

<style scoped>
.special-train-view-bar {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
  padding: 4px;
  background: #f8fafc;
  border: 1px solid var(--border);
  border-radius: var(--radius);
}

.view-tab {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 8px 6px;
  border: none;
  border-radius: calc(var(--radius) - 2px);
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}

.view-tab:hover {
  background: #fff;
  color: var(--text-main);
}

.view-tab.active {
  background: #fff;
  color: #7c3aed;
  box-shadow: 0 1px 4px rgba(15, 23, 42, 0.08);
}

.view-tab-label {
  font-size: 0.8125rem;
  font-weight: 600;
  white-space: nowrap;
}

.view-tab-count {
  font-size: 0.75rem;
  font-weight: 700;
  padding: 1px 8px;
  border-radius: 999px;
  background: #ede9fe;
  color: #5b21b6;
}

.view-tab.active .view-tab-count {
  background: #7c3aed;
  color: #fff;
}

@media (max-width: 640px) {
  .view-tab-label {
    font-size: 0.75rem;
  }
}
</style>
