<script setup lang="ts">
import { exportBackup, importBackup } from '~/local/backup'
import { st } from '~/utils/shellText'
const msg = ref('')
async function onPick(e: Event) {
  const f = (e.target as HTMLInputElement).files?.[0]
  if (!f) return
  try { msg.value = st('restored', { n: await importBackup(f) }) } catch (err: any) { msg.value = err.message }
}
</script>

<template>
  <div class="bk">
    <i class="ic"><Icon name="download" :size="34" /></i>
    <p>{{ st('backupSub') }}</p>
    <button class="btn primary" type="button" @click="exportBackup">{{ st('backupBtn') }}</button>
    <label class="btn">{{ st('restoreBtn') }}<input type="file" accept="application/json" hidden @change="onPick"></label>
    <p v-if="msg" role="status">{{ msg }}</p>
  </div>
</template>

<style scoped>
.bk { display: flex; flex-direction: column; align-items: center; gap: 12px; max-width: 340px; margin: 6vh auto 0; text-align: center; }
.bk p { margin: 0 0 8px; color: var(--muted); }
.ic { display: grid; place-items: center; width: 76px; height: 76px; border-radius: 22px; color: var(--accent); background: var(--accent-soft); }
.btn { width: 100%; min-height: 48px; font-size: 15px; }
</style>
