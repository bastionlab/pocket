<script setup lang="ts">
import { st } from '~/utils/shellText'
const cards = [
  { to: '/habits', name: () => st('habits'), icon: 'check', desc: () => st('descHabits') },
  { to: '/puzzles', name: () => st('puzzles'), icon: 'gamepad', desc: () => st('descPuzzles') },
  { to: '/languages', name: () => st('languages'), icon: 'languages', desc: () => st('descLanguages') },
  { to: '/notes', name: () => st('notes'), icon: 'note', desc: () => st('descNotes') },
  { to: '/backup', name: () => st('backup'), icon: 'download', desc: () => st('descBackup') },
]

const standalone = ref(false)
const isIos = ref(false)
const deferred = ref<any>(null)

onMounted(() => {
  const nav = navigator as any
  standalone.value = window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true
  isIos.value = /iPhone|iPad|iPod/.test(navigator.userAgent)
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred.value = e
  })
  window.addEventListener('appinstalled', () => { standalone.value = true })
})

async function install() {
  if (!deferred.value) return
  deferred.value.prompt()
  await deferred.value.userChoice
  deferred.value = null
}
</script>

<template>
  <div>
    <p class="sub">{{ st('homeSub') }}</p>

    <HomeToday />

    <div class="grid">
      <NuxtLink v-for="c in cards" :key="c.to" :to="c.to" class="card tile">
        <Icon :name="c.icon" :size="22" />
        <strong>{{ c.name() }}</strong>
        <small>{{ c.desc() }}</small>
      </NuxtLink>
    </div>

    <div v-if="!standalone && (deferred || isIos)" class="card">
      <strong>{{ st('install') }}</strong>
      <button v-if="deferred" class="btn primary" type="button" @click="install">{{ st('installApp') }}</button>
      <small v-else>{{ st('installIos') }}</small>
    </div>
  </div>
</template>

<style scoped>
.grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin-bottom: 10px; }
.tile { margin-bottom: 0; gap: 4px; min-height: 96px; justify-content: flex-start; }
.tile :deep(.icon) { color: var(--accent); margin-bottom: 4px; }
@media (min-width: 761px) { .grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
</style>
