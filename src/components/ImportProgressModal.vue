<template>
  <Teleport to="body">
    <div v-if="visible" class="import-modal" :class="{ 'import-modal--mobile': isMobile }" @click.self="emit('close')">
      <div class="import-modal-panel">
        <div class="import-modal-header">
          <h3>导入历史刷题数据</h3>
          <button type="button" class="close-btn" aria-label="关闭" @click="emit('close')">×</button>
        </div>

        <div class="import-modal-body">
          <p class="import-tip">
            兼容旧版刷题工具的 localStorage 数据。在旧项目页面控制台运行下方脚本，复制输出后粘贴到此处。
          </p>

          <details class="legacy-script-box">
            <summary>旧项目导出脚本</summary>
            <pre>{{ legacyScript }}</pre>
            <button type="button" class="copy-btn" @click="copyLegacyScript">复制脚本</button>
          </details>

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
              placeholder='支持格式：{"ai_quiz_wrong_ids_AI训练师_三级":"[...]", ...} 或 {"wrongIds":[],"favIds":[],...}'
              @input="clearPreview"
            />
          </label>

          <div class="import-mode">
            <label class="mode-option">
              <input v-model="mergeMode" type="radio" value="merge" />
              <span>合并到现有进度（保留当前数据，补充导入内容）</span>
            </label>
            <label class="mode-option">
              <input v-model="mergeMode" type="radio" value="replace" />
              <span>覆盖现有进度（清空后导入）</span>
            </label>
          </div>

          <div v-if="preview" class="preview-box">
            <p><strong>预览</strong></p>
            <ul>
              <li>错题：{{ preview.stats.wrongCount }} 道</li>
              <li>收藏：{{ preview.stats.favCount }} 道</li>
              <li>已作答：{{ preview.stats.answeredCount }} 道</li>
              <li>刷题进度：第 {{ preview.stats.lastIndex + 1 }} 题</li>
              <li v-if="preview.sourceExamId">来源考试：{{ preview.sourceExamId }}</li>
              <li v-if="preview.stats.unknownCount > 0" class="preview-warn">
                有 {{ preview.stats.unknownCount }} 条记录无法匹配当前题库，已自动忽略
              </li>
            </ul>
          </div>

          <p v-if="errorMessage" class="error-text">{{ errorMessage }}</p>
        </div>

        <div class="import-modal-footer">
          <button type="button" class="footer-btn secondary" @click="emit('close')">取消</button>
          <button type="button" class="footer-btn secondary" @click="handlePreview">预览</button>
          <button type="button" class="footer-btn primary" :disabled="!canConfirm" @click="handleConfirm">
            确认导入
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { ImportPreview } from '../utils/quizStorage'
import { LEGACY_EXPORT_SCRIPT } from '../utils/quizStorage'

const props = defineProps<{
  visible: boolean
  isMobile?: boolean
}>()

const emit = defineEmits<{
  close: []
  preview: [input: string]
  confirm: [input: string, merge: boolean]
}>()

const inputText = ref('')
const mergeMode = ref<'merge' | 'replace'>('merge')
const preview = ref<ImportPreview | null>(null)
const errorMessage = ref('')
const fileInputRef = ref<HTMLInputElement | null>(null)
const legacyScript = LEGACY_EXPORT_SCRIPT

const canConfirm = computed(() => inputText.value.trim().length > 0 && !!preview.value)

/** 清空预览状态 */
function clearPreview(): void {
  preview.value = null
  errorMessage.value = ''
}

/** 读取上传文件 */
async function handleFileChange(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  try {
    inputText.value = await file.text()
    clearPreview()
  } catch {
    errorMessage.value = '读取文件失败，请重试'
  } finally {
    input.value = ''
  }
}

/** 复制旧版导出脚本 */
async function copyLegacyScript(): Promise<void> {
  try {
    await navigator.clipboard.writeText(legacyScript)
    alert('脚本已复制，请在旧版刷题页面控制台粘贴运行')
  } catch {
    alert('复制失败，请手动复制脚本内容')
  }
}

/** 触发预览解析 */
function handlePreview(): void {
  errorMessage.value = ''
  preview.value = null
  emit('preview', inputText.value)
}

/** 确认导入 */
function handleConfirm(): void {
  if (!canConfirm.value) return
  emit('confirm', inputText.value, mergeMode.value === 'merge')
}

/** 接收父组件回传的预览结果 */
function setPreviewResult(result: ImportPreview | null, error?: string): void {
  preview.value = result
  errorMessage.value = error ?? ''
}

watch(
  () => props.visible,
  (visible) => {
    if (!visible) {
      inputText.value = ''
      mergeMode.value = 'merge'
      preview.value = null
      errorMessage.value = ''
      if (fileInputRef.value) fileInputRef.value.value = ''
    }
  },
)

defineExpose({ setPreviewResult })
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

.legacy-script-box {
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 10px 12px;
  background: #f8fafc;
}

.legacy-script-box summary {
  cursor: pointer;
  font-size: 0.875rem;
  font-weight: 600;
}

.legacy-script-box pre {
  margin-top: 10px;
  padding: 10px;
  background: #0f172a;
  color: #e2e8f0;
  border-radius: 8px;
  font-size: 0.75rem;
  overflow-x: auto;
  white-space: pre-wrap;
  word-break: break-all;
}

.copy-btn {
  margin-top: 8px;
  border: 1px solid var(--border);
  background: white;
  border-radius: 8px;
  padding: 6px 12px;
  font-size: 0.8125rem;
  cursor: pointer;
}

.field-label {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 0.875rem;
  font-weight: 600;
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

.import-mode {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.mode-option {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 0.875rem;
  color: var(--text-main);
  cursor: pointer;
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
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.preview-warn {
  color: #b45309;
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
