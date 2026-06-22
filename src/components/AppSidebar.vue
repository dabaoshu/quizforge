<template>
  <aside class="sidebar">
    <div class="logo">
      <span class="logo-icon">🤖</span>
      <h1>QuizForge</h1>
    </div>
    <TopicSelector
      :topics="topics"
      :current-topic-id="currentTopicId"
      :loading="topicsLoading"
      @switch-topic="emit('switchTopic', $event)"
      @open-import="emit('openImportTopic')"
    />
    <nav class="menu">
      <button
        id="nav-all"
        class="menu-item"
        :class="{ active: mode === 'all' }"
        @click="switchMode('all')"
      >
        <span class="icon">📚</span>
        <span class="nav-text">全部<span class="hide-mobile">题库</span></span>
      </button>
      <button
        id="nav-wrong"
        class="menu-item"
        :class="{ active: mode === 'wrong' }"
        @click="switchMode('wrong')"
      >
        <span class="icon">❌</span>
        <span class="nav-text">错题<span class="hide-mobile">集</span></span>
        <span id="wrong-count" class="badge">{{ wrongCount }}</span>
      </button>
      <button
        id="nav-fav"
        class="menu-item"
        :class="{ active: mode === 'fav' }"
        @click="switchMode('fav')"
      >
        <span class="icon">⭐</span>
        <span class="nav-text">收藏<span class="hide-mobile">题集</span></span>
        <span id="fav-count" class="badge badge-fav">{{ favCount }}</span>
      </button>
      <button
        id="nav-special-train"
        class="menu-item"
        :class="{ active: mode === 'special-train' }"
        @click="switchMode('special-train')"
      >
        <span class="icon">🎯</span>
        <span class="nav-text">专训<span class="hide-mobile">模式</span></span>
        <span id="special-train-count" class="badge badge-train">{{ specialTrainPoolCount }}</span>
      </button>
      <button
        id="nav-exam"
        class="menu-item"
        :class="{ active: mode === 'exam' || mode === 'exam-review' }"
        @click="switchMode('exam')"
      >
        <span class="icon">⏱️</span>
        <span class="nav-text">模拟<span class="hide-mobile">考试</span></span>
      </button>
    </nav>
    <div class="footer-info">
      <div v-if="isLoggedIn" class="user-badge">👤 {{ username }}</div>
      <button v-if="!isLoggedIn" class="login-btn" @click="emit('openLogin')">🔐 登录 / 注册</button>
      <template v-else>
        <button class="sync-btn" :disabled="syncing" @click="emit('syncUpload')">
          {{ syncing ? '同步中...' : '☁️ 同步到云端' }}
        </button>
        <button class="sync-btn" :disabled="syncing" @click="emit('syncDownload')">
          {{ syncing ? '获取中...' : '⬇️ 从云端恢复' }}
        </button>
        <button class="logout-btn" @click="emit('logout')">退出登录</button>
      </template>
      <button class="jump-progress-btn" @click="jumpToCurrentProgress">🚀 回到当前进度</button>
      <button class="import-btn" @click="emit('openImport')">📥 导入历史数据</button>
      <button class="export-btn" @click="emit('exportProgress')">📤 导出进度备份</button>
      <button
        class="reset-btn"
        :class="{ danger: resetConfirmPending }"
        @click="resetProgress"
      >
        {{ resetConfirmPending ? '⚠️ 再次点击确认重置' : '重置学习进度' }}
      </button>
    </div>
  </aside>
</template>

<script setup lang="ts">
import type { ExamConfig, QuizMode } from '../types/question'
import type { TopicMeta } from '../types/topic'
import TopicSelector from './TopicSelector.vue'

defineProps<{
  examConfig: ExamConfig
  topics: TopicMeta[]
  currentTopicId: string
  topicsLoading?: boolean
  mode: QuizMode
  wrongCount: number
  favCount: number
  specialTrainPoolCount: number
  resetConfirmPending?: boolean
  isLoggedIn?: boolean
  username?: string
  syncing?: boolean
}>()

const emit = defineEmits<{
  switchMode: [mode: QuizMode]
  switchTopic: [topicId: string]
  openImportTopic: []
  jumpToCurrentProgress: []
  resetProgress: []
  openImport: []
  exportProgress: []
  openLogin: []
  logout: []
  syncUpload: []
  syncDownload: []
}>()

const switchMode = (mode: QuizMode) => emit('switchMode', mode)
const jumpToCurrentProgress = () => emit('jumpToCurrentProgress')
const resetProgress = () => emit('resetProgress')
</script>

<style scoped>
.user-badge {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--text-main);
  margin-bottom: 12px;
  padding: 8px 10px;
  background: #f8fafc;
  border-radius: var(--radius);
  text-align: center;
}

.reset-btn.danger {
  color: #ef4444;
  border-color: #ef4444;
}

.badge-train {
  background: #8b5cf6;
}
</style>
