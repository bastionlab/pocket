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
  <div>
    <p class="sub">{{ st('backupSub') }}</p>
    <button class="btn primary" type="button" @click="exportBackup">{{ st('backupBtn') }}</button>
    <p><label class="btn">{{ st('restoreBtn') }}<input type="file" accept="application/json" hidden @change="onPick"></label></p>
    <p v-if="msg">{{ msg }}</p>
  </div>
</template>
