<template>
  <Teleport to="body">
    <div v-if="visible" class="login-modal" :class="{ 'login-modal--mobile': isMobile }" @click.self="emit('close')">
      <div class="login-modal-panel">
        <div class="login-modal-header">
          <h3>{{ mode === 'login' ? '登录账号' : '注册账号' }}</h3>
          <button type="button" class="close-btn" aria-label="关闭" @click="emit('close')">×</button>
        </div>

        <div class="login-modal-body">
          <p class="login-tip">登录后可同步刷题进度到云端，换设备也能恢复历史记录。</p>

          <div class="mode-tabs">
            <button
              type="button"
              class="mode-tab"
              :class="{ active: mode === 'login' }"
              @click="mode = 'login'"
            >
              登录
            </button>
            <button
              type="button"
              class="mode-tab"
              :class="{ active: mode === 'register' }"
              @click="mode = 'register'"
            >
              注册
            </button>
          </div>

          <label class="field-label">
            用户名
            <input
              v-model="username"
              type="text"
              class="field-input"
              autocomplete="username"
              placeholder="3-32 个字符"
            />
          </label>

          <label class="field-label">
            密码
            <input
              v-model="password"
              type="password"
              class="field-input"
              autocomplete="current-password"
              placeholder="至少 6 位"
              @keyup.enter="handleSubmit"
            />
          </label>

          <p v-if="errorMessage" class="error-text">{{ errorMessage }}</p>
        </div>

        <div class="login-modal-footer">
          <button type="button" class="footer-btn secondary" @click="emit('close')">取消</button>
          <button type="button" class="footer-btn primary" :disabled="loading" @click="handleSubmit">
            {{ loading ? '处理中...' : mode === 'login' ? '登录' : '注册' }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'

const props = defineProps<{
  visible: boolean
  isMobile?: boolean
  loading?: boolean
  errorMessage?: string
}>()

const emit = defineEmits<{
  close: []
  login: [username: string, password: string]
  register: [username: string, password: string]
}>()

const mode = ref<'login' | 'register'>('login')
const username = ref('')
const password = ref('')

/** 提交登录或注册 */
function handleSubmit(): void {
  const name = username.value.trim()
  const pwd = password.value
  if (!name || !pwd) return

  if (mode.value === 'login') emit('login', name, pwd)
  else emit('register', name, pwd)
}

watch(
  () => props.visible,
  (visible) => {
    if (!visible) {
      username.value = ''
      password.value = ''
      mode.value = 'login'
    }
  },
)

watch(
  () => mode.value,
  () => {
    password.value = ''
  },
)
</script>

<style scoped>
.login-modal {
  position: fixed;
  inset: 0;
  z-index: 650;
  background: rgba(15, 23, 42, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}

.login-modal--mobile {
  align-items: flex-end;
  padding: 0;
}

.login-modal-panel {
  width: min(420px, 100%);
  background: white;
  border-radius: 16px;
  overflow: hidden;
  box-shadow: var(--shadow);
}

.login-modal--mobile .login-modal-panel {
  width: 100%;
  border-radius: 16px 16px 0 0;
}

.login-modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid var(--border);
}

.login-modal-header h3 {
  font-size: 1.05rem;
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

.login-modal-body {
  padding: 16px 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.login-tip {
  font-size: 0.875rem;
  color: var(--text-muted);
  line-height: 1.5;
}

.mode-tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.mode-tab {
  min-height: 40px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: white;
  font-weight: 600;
  cursor: pointer;
}

.mode-tab.active {
  background: var(--primary);
  border-color: var(--primary);
  color: white;
}

.field-label {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 0.875rem;
  font-weight: 600;
}

.field-input {
  width: 100%;
  min-height: 44px;
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 0 12px;
  font-size: 1rem;
}

.error-text {
  color: var(--danger);
  font-size: 0.875rem;
}

.login-modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 20px calc(14px + env(safe-area-inset-bottom, 0px));
  border-top: 1px solid var(--border);
}

.footer-btn {
  min-height: 40px;
  padding: 0 16px;
  border-radius: 10px;
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
}

.footer-btn.secondary {
  border: 1px solid var(--border);
  background: white;
}

.footer-btn.primary {
  border: 1px solid var(--primary);
  background: var(--primary);
  color: white;
}

.footer-btn.primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
</style>
