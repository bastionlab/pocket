<script setup lang="ts">
/** the streak freeze: a snowflake */
withDefaults(defineProps<{ size?: number }>(), { size: 18 })
</script>

<template>
  <svg :width="size" :height="size" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <g v-for="a in [0, 60, 120]" :key="a" :transform="`rotate(${a} 12 12)`"><path d="M12 2v20M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5" /></g>
  </svg>
</template>
