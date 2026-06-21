<template>
  <Teleport to="body">
    <div v-if="visible" class="mobile-sheet" @click.self="emit('close')">
      <div class="mobile-sheet-panel">
        <div class="mobile-sheet-header">
          <h3>更多操作</h3>
          <button type="button" class="close-btn" aria-label="关闭" @click="emit('close')">
            ×
          </button>
        </div>
        <div class="mobile-sheet-body">
          <TopicSelector
            :topics="topics"
            :current-topic-id="currentTopicId"
            :loading="topicsLoading"
            @switch-topic="handleSwitchTopic"
            @open-import="handleImportTopic"
          />
          <div v-if="isLoggedIn" class="user-badge">👤 {{ username }}</div>
          <button v-if="!isLoggedIn" type="button" class="sheet-action primary" @click="handleLogin">
            🔐 登录 / 注册
          </button>
          <template v-else>
            <button type="button" class="sheet-action" :disabled="syncing" @click="handleSyncUpload">
              {{ syncing ? '同步中...' : '☁️ 同步到云端' }}
            </button>
            <button type="button" class="sheet-action" :disabled="syncing" @click="handleSyncDownload">
              {{ syncing ? '获取中...' : '⬇️ 从云端恢复' }}
            </button>
            <button type="button" class="sheet-action" @click="handleLogout">退出登录</button>
          </template>
          <button type="button" class="sheet-action primary" @click="handleJump">
            🚀 回到当前进度
          </button>
          <button type="button" class="sheet-action" @click="handleImport">
            📥 导入历史数据
          </button>
          <button type="button" class="sheet-action" @click="handleExport">
            📤 导出进度备份
          </button>
          <button
            type="button"
            class="sheet-action danger"
            :class="{ confirm: resetConfirmPending }"
            @click="handleReset"
          >
            {{ resetConfirmPending ? '⚠️ 再次点击确认重置' : '重置学习进度' }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import type { TopicMeta } from '../types/topic'
import TopicSelector from './TopicSelector.vue'

const props = defineProps<{
  visible: boolean
  resetConfirmPending?: boolean
  isLoggedIn?: boolean
  username?: string
  syncing?: boolean
  topics: TopicMeta[]
  currentTopicId: string
  topicsLoading?: boolean
}>()

const emit = defineEmits<{
  close: []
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

/** 切换专题并关闭面板 */
function handleSwitchTopic(topicId: string): void {
  emit('switchTopic', topicId)
  emit('close')
}

/** 打开导入专题弹窗 */
function handleImportTopic(): void {
  emit('openImportTopic')
  emit('close')
}

/** 打开登录弹窗 */
function handleLogin(): void {
  emit('openLogin')
  emit('close')
}

/** 上传进度到云端 */
function handleSyncUpload(): void {
  emit('syncUpload')
  emit('close')
}

/** 从云端恢复进度 */
function handleSyncDownload(): void {
  emit('syncDownload')
  emit('close')
}

/** 退出登录 */
function handleLogout(): void {
  emit('logout')
  emit('close')
}

/** 跳转进度并关闭面板 */
function handleJump(): void {
  emit('jumpToCurrentProgress')
  emit('close')
}

/** 打开导入弹窗 */
function handleImport(): void {
  emit('openImport')
  emit('close')
}

/** 导出进度备份 */
function handleExport(): void {
  emit('exportProgress')
  emit('close')
}

/** 触发重置进度 */
function handleReset(): void {
  emit('resetProgress')
  if (props.resetConfirmPending) emit('close')
}
</script>

<style scoped>
.mobile-sheet {
  position: fixed;
  inset: 0;
  z-index: 500;
  background: rgba(15, 23, 42, 0.45);
  display: flex;
  align-items: flex-end;
  animation: fadeIn 0.2s ease;
}

.mobile-sheet-panel {
  width: 100%;
  background: white;
  border-radius: 16px 16px 0 0;
  padding-bottom: calc(16px + env(safe-area-inset-bottom, 0px));
  animation: slideUp 0.25s ease;
}

.mobile-sheet-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px 8px;
  border-bottom: 1px solid var(--border);
}

.mobile-sheet-header h3 {
  font-size: 1rem;
  font-weight: 700;
}

.close-btn {
  width: 36px;
  height: 36px;
  border: none;
  background: #f1f5f9;
  border-radius: 50%;
  font-size: 1.25rem;
  color: var(--text-muted);
  cursor: pointer;
}

.mobile-sheet-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px 20px;
}

.sheet-action {
  width: 100%;
  min-height: 48px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: white;
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.sheet-action.primary {
  background: var(--primary);
  border-color: var(--primary);
  color: white;
}

.sheet-action:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.user-badge {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--text-main);
  padding: 10px 12px;
  background: #f8fafc;
  border-radius: 12px;
  text-align: center;
}

.sheet-action.danger {
  color: var(--danger);
  border-color: #fecaca;
  background: #fff5f5;
}

.sheet-action.danger.confirm {
  background: var(--danger);
  border-color: var(--danger);
  color: white;
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes slideUp {
  from { transform: translateY(100%); }
  to { transform: translateY(0); }
}
</style>
