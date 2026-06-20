<template>
  <div class="empty-state">
    <div class="empty-icon">🏆</div>
    <h3>考试成绩</h3>
    <p class="exam-desc" v-html="resultDesc" />
    <div class="exam-actions">
      <button v-if="showReviewAll" class="btn outline" @click="emit('reviewAll')">
        回顾整卷
      </button>
      <button
        v-if="showAddWrong"
        class="btn outline"
        :disabled="addWrongDisabled"
        @click="emit('addWrong')"
      >
        {{ addWrongText }}
      </button>
      <button class="btn primary" @click="emit('exit')">退出考试</button>
    </div>
  </div>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    resultDesc: string
    showReviewAll?: boolean
    showAddWrong?: boolean
    addWrongText?: string
    addWrongDisabled?: boolean
  }>(),
  {
    showReviewAll: false,
    showAddWrong: false,
    addWrongText: '一键加入错题集',
    addWrongDisabled: false,
  },
)

const emit = defineEmits<{
  reviewAll: []
  addWrong: []
  exit: []
}>()
</script>

<style scoped>
.exam-actions {
  margin-top: 20px;
  display: flex;
  gap: 10px;
  justify-content: center;
  flex-wrap: wrap;
}
</style>
