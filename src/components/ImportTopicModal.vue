<template>
  <Teleport to="body">
    <div
      v-if="visible"
      class="import-modal"
      :class="{ 'import-modal--mobile': isMobile }"
      @click.self="emit('close')"
    >
      <div class="import-modal-panel">
        <div class="import-modal-header">
          <h3>导入专题题库</h3>
          <button type="button" class="close-btn" aria-label="关闭" @click="emit('close')">×</button>
        </div>

        <div class="import-modal-body">
          <p class="import-tip">
            上传或粘贴 JSON 题库文件。格式为题目数组，每题需包含 id、question、options、answer 字段。
          </p>

          <label class="field-label">
            专题名称
            <input
              v-model="topicTitle"
              type="text"
              class="text-input"
              placeholder="例如：AI训练师_四级"
              @input="clearStatus"
            />
          </label>

          <label class="field-label">
            选择 JSON 文件
            <input
              ref="fileInputRef"
              type="file"
              accept=".json,application/json"
              class="file-input"
              @change="handleFileChange"
            />
          </label>

          <label class="field-label">
            或粘贴 JSON 内容
            <textarea
              v-model="inputText"
              class="import-textarea"
              rows="8"
              placeholder='[{"id":"1","question":"...","options":{"A":"...","B":"..."},"answer":"A","type":"单选题"}]'
              @input="clearStatus"
            />
          </label>

          <div v-if="previewCount !== null" class="preview-box">
            <p><strong>预览</strong></p>
            <ul>
              <li>识别到 {{ previewCount }} 道有效题目</li>
            </ul>
          </div>

          <p v-if="errorMessage" class="error-text">{{ errorMessage }}</p>
        </div>

        <div class="import-modal-footer">
          <button type="button" class="footer-btn secondary" @click="emit('close')">取消</button>
          <button type="button" class="footer-btn secondary" @click="handlePreview">预览</button>
          <button
            type="button"
            class="footer-btn primary"
            :disabled="!canConfirm || importing"
            @click="handleConfirm"
          >
            {{ importing ? '导入中...' : '确认导入' }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { Question } from '../types/question'

const props = defineProps<{
  visible: boolean
  isMobile?: boolean
  importing?: boolean
}>()

const emit = defineEmits<{
  close: []
  import: [title: string, questions: Question[]]
}>()

const topicTitle = ref('')
const inputText = ref('')
const previewCount = ref<number | null>(null)
const errorMessage = ref('')
const fileInputRef = ref<HTMLInputElement | null>(null)

const canConfirm = computed(
  () => topicTitle.value.trim().length > 0 && inputText.value.trim().length > 0 && previewCount.value !== null,
)

/**
 * 校验题目结构
 */
function isValidQuestion(value: unknown): value is Question {
  if (!value || typeof value !== 'object') return false
  const item = value as Record<string, unknown>
  return (
    typeof item.id === 'string' &&
    typeof item.question === 'string' &&
    typeof item.answer === 'string' &&
    item.options !== null &&
    typeof item.options === 'object' &&
    !Array.isArray(item.options)
  )
}

/**
 * 解析 JSON 文本为题目数组
 */
function parseQuestionsInput(raw: string): Question[] {
  const parsed = JSON.parse(raw.trim()) as unknown
  const list = Array.isArray(parsed) ? parsed : (parsed as { questions?: unknown[] })?.questions

  if (!Array.isArray(list)) {
    throw new Error('JSON 应为题目数组，或包含 questions 字段的对象')
  }

  const questions = list.filter(isValidQuestion)
  if (questions.length === 0) {
    throw new Error('未识别到有效题目，请检查 JSON 格式')
  }

  return questions
}

/** 清空预览与错误状态 */
function clearStatus(): void {
  previewCount.value = null
  errorMessage.value = ''
}

/** 读取上传文件 */
async function handleFileChange(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  try {
    inputText.value = await file.text()
    if (!topicTitle.value.trim()) {
      topicTitle.value = file.name.replace(/\.json$/i, '')
    }
    clearStatus()
  } catch {
    errorMessage.value = '读取文件失败，请重试'
  } finally {
    input.value = ''
  }
}

/** 预览导入内容 */
function handlePreview(): void {
  clearStatus()
  try {
    previewCount.value = parseQuestionsInput(inputText.value).length
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '解析失败'
  }
}

/** 确认导入专题 */
function handleConfirm(): void {
  if (!canConfirm.value || props.importing) return

  try {
    const questions = parseQuestionsInput(inputText.value)
    emit('import', topicTitle.value.trim(), questions)
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '导入失败'
  }
}

watch(
  () => props.visible,
  (visible) => {
    if (!visible) {
      topicTitle.value = ''
      inputText.value = ''
      previewCount.value = null
      errorMessage.value = ''
      if (fileInputRef.value) fileInputRef.value.value = ''
    }
  },
)
</script>

<style scoped>
.import-modal {
  position: fixed;
  inset: 0;
  z-index: 600;
  background: rgba(15, 23, 42, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}

.import-modal--mobile {
  align-items: flex-end;
  padding: 0;
}

.import-modal-panel {
  width: min(640px, 100%);
  max-height: min(90vh, 900px);
  background: white;
  border-radius: 16px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: var(--shadow);
}

.import-modal--mobile .import-modal-panel {
  width: 100%;
  max-height: 92vh;
  border-radius: 16px 16px 0 0;
}

.import-modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid var(--border);
}

.import-modal-header h3 {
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

.import-modal-body {
  padding: 16px 20px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.import-tip {
  font-size: 0.875rem;
  color: var(--text-muted);
  line-height: 1.5;
}

.field-label {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 0.875rem;
  font-weight: 600;
}

.text-input {
  width: 100%;
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 10px 12px;
  font-size: 0.875rem;
}

.file-input {
  font-size: 0.875rem;
}

.import-textarea {
  width: 100%;
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 12px;
  font-size: 0.8125rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  resize: vertical;
}

.preview-box {
  border: 1px solid #bbf7d0;
  background: #f0fdf4;
  border-radius: 12px;
  padding: 12px 14px;
  font-size: 0.875rem;
}

.preview-box ul {
  margin-top: 8px;
  padding-left: 18px;
}

.error-text {
  color: var(--danger);
  font-size: 0.875rem;
}

.import-modal-footer {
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
  color: var(--text-main);
}

.footer-btn.primary {
  border: 1px solid var(--primary);
  background: var(--primary);
  color: white;
}

.footer-btn.primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
