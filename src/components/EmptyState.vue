<template>
  <div class="empty-state">
    <div class="empty-icon">{{ icon }}</div>
    <h3>{{ title }}</h3>
    <p>{{ description }}</p>
    <button v-if="showBackBtn" class="btn primary" @click="emit('back')">返回全部题库</button>
  </div>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    icon?: string
    title: string
    description: string
    showBackBtn?: boolean
  }>(),
  {
    icon: '🎉',
    showBackBtn: true,
  },
)

const emit = defineEmits<{
  back: []
}>()
</script>
