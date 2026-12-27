<script setup lang="ts">
/** a titled section. Nothing folds in Pocket: a page is short enough to scroll (`fold` is still accepted from the ported add-ons and ignored) */
defineProps<{ title?: string, sub?: string, id?: string, fold?: string }>()
</script>

<template>
  <section :id="id" class="panel">
    <header v-if="title">
      <h2>{{ title }}</h2>
      <span v-if="sub" class="sub">{{ sub }}</span>
      <div v-if="$slots.actions" class="actions"><slot name="actions" /></div>
    </header>
    <slot />
  </section>
</template>

<style scoped>
.panel { background: var(--panel); border: 1px solid var(--line); border-radius: var(--radius); padding: 16px 18px 18px; min-width: 0; scroll-margin-top: 16px; }
header { display: flex; align-items: center; gap: 8px; margin-bottom: 14px; min-height: 26px; flex-wrap: wrap; }
h2 { font-size: 15px; font-weight: 650; margin: 0; color: var(--text); }
.sub { margin: 0; font-size: 12px; color: var(--faint); min-width: 0; }
.actions { margin-left: auto; display: flex; gap: 6px; flex-wrap: wrap; }
@media (max-width: 640px) { .panel { padding: 14px 14px 16px; } }
</style>
