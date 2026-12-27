<script setup lang="ts">
/** four answers to tap; once answered the right one is green and a wrong pick red */
defineProps<{ opts: { label: string, ok: boolean }[], picked: number, shown: boolean, ask?: string }>()
const emit = defineEmits<{ pick: [number] }>()
</script>

<template>
  <div class="opts" @click.stop>
    <p v-if="ask">{{ ask }}</p>
    <button v-for="(o, i) in opts" :key="i" type="button" :class="{ good: shown && o.ok, bad: shown && picked === i && !o.ok, dim: shown && !o.ok && picked !== i }" :disabled="shown" @click="emit('pick', i)">
      <span>{{ o.label }}</span><Icon v-if="shown && (o.ok || picked === i)" :name="o.ok ? 'circle-check' : 'circle-x'" :size="20" />
    </button>
  </div>
</template>

<style scoped>
.opts { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; }
span { min-width: 0; }
p { margin: 0; text-align: center; color: var(--muted); font-weight: 600; }
button { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 54px; padding: 10px 16px; font: inherit; font-size: 16px; font-weight: 600; text-align: left; color: var(--text); background: var(--panel); border: 2px solid var(--line-2); border-bottom-width: 4px; border-radius: 14px; cursor: pointer; overflow-wrap: anywhere; }
button:active:not(:disabled) { transform: translateY(2px); border-bottom-width: 2px; margin-bottom: 2px; }
button:disabled { cursor: default; }
.good { color: var(--ok); border-color: var(--ok); background: var(--ok-soft); }
.bad { color: var(--bad); border-color: var(--bad); background: var(--bad-soft); }
.dim { opacity: .45; }
</style>
