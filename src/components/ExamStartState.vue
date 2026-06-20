<template>
  <div class="empty-state">
    <div class="empty-icon">⏱️</div>
    <h3>模拟考试</h3>
    <p class="exam-desc">
      考试时长：90分钟。<br />系统将从题库随机抽取试题。准备好了吗？
    </p>
    <button class="btn primary" @click="emit('start')">开始考试</button>
  </div>
</template>

<script setup lang="ts">
const emit = defineEmits<{
  start: []
}>()
</script>
