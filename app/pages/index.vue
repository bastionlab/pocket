<script setup lang="ts">
import { st } from '~/utils/shellText'
const cards = [
  { to: '/habits', name: () => st('habits'), icon: 'check' },
  { to: '/puzzles', name: () => st('puzzles'), icon: 'gamepad' },
  { to: '/languages', name: () => st('languages'), icon: 'languages' },
  { to: '/backup', name: () => st('backup'), icon: 'download' },
]

const today = new Date()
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
    <header class="hi"><LangBuddy :size="76" /><b>{{ langDate(today, { weekday: 'long', day: 'numeric', month: 'long' }) }}</b></header>

    <HomeToday />

    <div class="grid">
      <NuxtLink v-for="c in cards" :key="c.to" :to="c.to" class="card tile" :class="c.icon">
        <i class="ic"><Icon :name="c.icon" :size="24" /></i>
        <strong>{{ c.name() }}</strong>
      </NuxtLink>
    </div>

    <div v-if="!standalone && (deferred || isIos)" class="card inst">
      <strong>{{ st('install') }}</strong>
      <button v-if="deferred" class="btn primary" type="button" @click="install">{{ st('installApp') }}</button>
      <small v-else>{{ st('installIos') }}</small>
    </div>
  </div>
</template>

<style scoped>
.grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin-bottom: 10px; }
.hi { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 6px 0 18px; font-size: 20px; text-align: center; }
.inst { align-items: center; gap: 8px; text-align: center; }
.tile { margin-bottom: 0; gap: 6px; min-height: 116px; align-items: center; text-align: center; }
.tile { --c: var(--accent); }
.tile.check { --c: var(--ok); } .tile.gamepad { --c: var(--claude); } .tile.languages { --c: var(--warn); }
.ic { display: grid; place-items: center; width: 46px; height: 46px; margin-bottom: 2px; border-radius: 14px; color: var(--c); background: color-mix(in srgb, var(--c) 16%, transparent); }
@media (min-width: 761px) { .grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
</style>
