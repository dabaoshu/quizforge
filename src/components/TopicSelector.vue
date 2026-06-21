<template>
  <section class="topic-section">
    <div class="topic-section-header">
      <h3>专题</h3>
      <button type="button" class="topic-import-btn" @click="emit('openImport')">+ 导入</button>
    </div>

    <div v-if="loading" class="topic-loading">加载中...</div>
    <div v-else-if="topics.length === 0" class="topic-empty">暂无专题，请先导入题库</div>
    <div v-else class="topic-list">
      <button
        v-for="topic in topics"
        :key="topic.id"
        type="button"
        class="topic-item"
        :class="{ active: topic.id === currentTopicId }"
        @click="emit('switchTopic', topic.id)"
      >
        <span class="topic-title">{{ topic.title }}</span>
        <span class="topic-count">{{ topic.questionCount }} 题</span>
      </button>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { TopicMeta } from '../types/topic'

defineProps<{
  topics: TopicMeta[]
  currentTopicId: string
  loading?: boolean
}>()

const emit = defineEmits<{
  switchTopic: [topicId: string]
  openImport: []
}>()
</script>

<style scoped>
.topic-section {
  margin-bottom: 1.5rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid var(--border);
}

.topic-section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.topic-section-header h3 {
  font-size: 0.875rem;
  font-weight: 700;
  color: var(--text-muted);
}

.topic-import-btn {
  border: 1px dashed var(--border);
  background: #f8fafc;
  color: var(--primary);
  border-radius: 999px;
  padding: 4px 10px;
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;
}

.topic-import-btn:hover {
  border-color: var(--primary);
  background: rgba(76, 175, 80, 0.08);
}

.topic-loading,
.topic-empty {
  font-size: 0.8125rem;
  color: var(--text-muted);
  padding: 8px 4px;
}

.topic-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 180px;
  overflow-y: auto;
}

.topic-item {
  width: 100%;
  border: 1px solid var(--border);
  background: #f8fafc;
  border-radius: 10px;
  padding: 10px 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  cursor: pointer;
  text-align: left;
  transition: all 0.2s;
}

.topic-item:hover {
  border-color: var(--primary);
}

.topic-item.active {
  border-color: var(--primary);
  background: rgba(76, 175, 80, 0.12);
  box-shadow: inset 0 0 0 1px rgba(76, 175, 80, 0.2);
}

.topic-title {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--text-main);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.topic-count {
  flex-shrink: 0;
  font-size: 0.75rem;
  color: var(--text-muted);
}
</style>
