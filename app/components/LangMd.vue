<script setup lang="ts">
/** markdown from the deck data; md() shows any raw HTML as text */
const props = defineProps<{ md: string }>()
const html = computed(() => md(props.md))
</script>

<template>
  <!-- eslint-disable-next-line vue/no-v-html -->
  <div class="lmd" v-html="html" />
</template>

<style scoped>
.lmd { font-size: 14.5px; line-height: 1.6; overflow-wrap: anywhere; }
.lmd :deep(p) { margin: 0 0 .7em; }
.lmd :deep(ul), .lmd :deep(ol) { margin: 0 0 .7em; padding-left: 1.3em; }
.lmd :deep(li) { margin-bottom: .25em; }
.lmd :deep(table) { border-collapse: separate; border-spacing: 0; display: block; overflow-x: auto; width: fit-content; max-width: 100%; margin: 0 0 .9em; border: 1px solid var(--line-2); border-radius: 12px; }
.lmd :deep(th), .lmd :deep(td) { padding: 8px 12px; text-align: left; vertical-align: top; border: 0; }
.lmd :deep(th) { background: var(--panel-2); color: var(--muted); font-weight: 650; }
.lmd :deep(tbody td) { border-top: 1px solid var(--line); }
.lmd :deep(td + td), .lmd :deep(th + th) { border-left: 1px solid var(--line); }
.lmd :deep(code) { font-family: inherit; background: var(--panel-2); border-radius: 4px; padding: 0 4px; }
.lmd :deep(blockquote) { margin: 0 0 .7em; padding-left: 12px; border-left: 3px solid var(--line-2); color: var(--muted); }
.lmd :deep(h1), .lmd :deep(h2), .lmd :deep(h3), .lmd :deep(h4) { font-size: 1.08em; font-weight: 700; margin: 1.2em 0 .5em; }
</style>
