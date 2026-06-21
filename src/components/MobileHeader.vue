<template>
  <header class="mobile-header">
    <div class="mobile-header-main">
      <select
        class="mobile-topic-select"
        :value="currentTopicId"
        :disabled="topicsLoading || topics.length === 0"
        @change="handleTopicChange"
      >
        <option v-if="topics.length === 0" value="">暂无专题</option>
        <option v-for="topic in topics" :key="topic.id" :value="topic.id">
          {{ topic.title }} ({{ topic.questionCount }}题)
        </option>
      </select>
      <h2 class="mobile-mode-title">{{ modeTitle }}</h2>
    </div>
    <div class="mobile-header-actions">
      <span
        v-if="showTimer"
        class="timer mobile-timer"
        :class="{ urgent: timerUrgent }"
      >
        {{ timerDisplay }}
      </span>
      <button
        v-if="showProgress"
        class="mobile-progress-btn"
        type="button"
        @click="emit('progressClick')"
      >
        {{ progressDisplay }}
      </button>
      <button
        class="mobile-settings-btn"
        type="button"
        aria-label="打开设置"
        @click="emit('openSettings')"
      >
        ⚙️
      </button>
    </div>
  </header>
</template>

<script setup lang="ts">
import type { ExamConfig } from '../types/question'
import type { TopicMeta } from '../types/topic'

defineProps<{
  examConfig: ExamConfig
  topics: TopicMeta[]
  currentTopicId: string
  topicsLoading?: boolean
  modeTitle: string
  showTimer: boolean
  timerUrgent: boolean
  timerDisplay: string
  showProgress: boolean
  progressDisplay: string
}>()

const emit = defineEmits<{
  progressClick: []
  openSettings: []
  switchTopic: [topicId: string]
  openImportTopic: []
}>()

/** 切换移动端专题 */
function handleTopicChange(event: Event): void {
  const value = (event.target as HTMLSelectElement).value
  if (value) emit('switchTopic', value)
}
</script>

<style scoped>
.mobile-header {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: var(--mobile-header-height);
  padding: 8px 12px;
  padding-top: calc(8px + env(safe-area-inset-top, 0px));
  background: rgba(255, 255, 255, 0.96);
  border-bottom: 1px solid var(--border);
  backdrop-filter: blur(8px);
}

.mobile-header-main {
  min-width: 0;
  flex: 1;
}

.mobile-topic-select {
  width: 100%;
  max-width: 100%;
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 4px 8px;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--text-main);
  background: white;
  margin-bottom: 2px;
}

.mobile-mode-title {
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.3;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.mobile-header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.mobile-timer {
  margin-right: 0;
  font-size: 0.85rem;
  padding: 4px 10px;
}

.mobile-progress-btn {
  background: white;
  border: 1px solid var(--border);
  border-radius: 20px;
  padding: 6px 12px;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--text-muted);
  cursor: pointer;
  min-height: 36px;
  -webkit-tap-highlight-color: transparent;
}

.mobile-settings-btn {
  width: 36px;
  height: 36px;
  border: 1px solid var(--border);
  border-radius: 50%;
  background: white;
  font-size: 1rem;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  -webkit-tap-highlight-color: transparent;
}
</style>
