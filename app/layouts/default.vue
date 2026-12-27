<script setup lang="ts">
import { st } from '~/utils/shellText'
const prefs = usePrefs()
const route = useRoute()
const router = useRouter()

const tabs = [
  { to: '/', label: () => st('home'), icon: 'home' },
  { to: '/habits', label: () => st('habits'), icon: 'check' },
  { to: '/puzzles', label: () => st('puzzles'), icon: 'gamepad' },
  { to: '/languages', label: () => st('languages'), icon: 'languages' },
  { to: '/settings', label: () => st('settings'), icon: 'cog' },
]
// hidden tabs (Settings) leave the nav only: isRoot/active keep using the full list
const shown = computed(() => tabs.filter(t => t.to === '/' || t.to === '/settings' || !prefs.hidden.includes(t.to)))
const titles: Record<string, () => string> = {
  '/': () => st('appName'), '/habits': () => st('habits'), '/puzzles': () => st('puzzles'),
  '/languages': () => st('languages'), '/notes': () => st('notes'), '/backup': () => st('backup'), '/settings': () => st('settings'),
}
const base = computed(() => '/' + (route.path.split('/')[1] || ''))
const title = computed(() => titles[base.value]?.() || st('appName'))
// pages open their sub-views through query keys (puzzle game g, note n, habit h, study/kanji/vocab/grammar ...) and push a history entry
const DETAIL = ['g', 'n', 'h', 'study', 'lesson', 'k', 'd', 'v', 'p']
const inDetail = computed(() => DETAIL.some(k => route.query[k] !== undefined))
const isRoot = computed(() => tabs.some(t => t.to === route.path) && !inDetail.value)
/** a way back for sub-views without their own close button (the review screen and the info sheets have one) */
const backable = computed(() => !isRoot.value && !['study', 'lesson', 'k', 'v'].some(k => route.query[k] !== undefined))
const active = (to: string) => to === '/' ? route.path === '/' : base.value === to || (to === '/settings' && base.value === '/backup')

useHead({ title: computed(() => base.value === '/' ? st('appName') : `${title.value} - ${st('appName')}`) })

function back() {
  if (window.history.state?.back) router.back()
  else if (inDetail.value) router.replace(route.path) // opened by link: drop the sub-view, stay on the page
  else router.push('/')
}
</script>

<template>
  <div class="shell">
    <nav class="side" aria-label="Main">
      <div class="brand">Bastion</div>
      <NuxtLink v-for="t in shown" :key="t.to" :to="t.to" class="nav" :class="{ on: active(t.to) }">
        <Icon :name="t.icon" :size="18" /><span>{{ t.label() }}</span>
      </NuxtLink>
    </nav>

    <div class="main">
      <main class="wrap">
        <h1 class="sr-only">{{ title }}</h1>
        <button v-if="backable" class="back" type="button" @click="back"><Icon name="chevron-left" :size="20" />{{ st('back') }}</button>
        <slot /></main>
    </div>

    <nav class="tabbar" aria-label="Main">
      <NuxtLink v-for="t in shown" :key="t.to" :to="t.to" class="tab" :class="{ on: active(t.to) }">
        <Icon :name="t.icon" :size="22" /><span>{{ t.label() }}</span>
      </NuxtLink>
    </nav>
  </div>
</template>

<style>
.shell { min-height: 100dvh; display: flex; }
.shell .side { display: none; }
.shell .tabbar { display: none; }
.shell .main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.shell .back { display: inline-flex; align-items: center; gap: 4px; min-height: 44px; margin: -6px 0 6px -6px; padding: 0 12px 0 6px; border: 0; background: none; color: var(--muted); font: inherit; font-size: 15px; cursor: pointer; }
.shell .wrap { width: 100%; max-width: 900px; margin: 0 auto; padding: calc(14px + env(safe-area-inset-top)) 14px calc(24px + var(--tabbar)); }

@media (max-width: 760px) {
  .shell { --tabbar: calc(58px + env(safe-area-inset-bottom)); }
  .shell .tabbar {
    display: flex; position: fixed; left: 0; right: 0; bottom: 0; z-index: 30;
    height: var(--tabbar); padding-bottom: env(safe-area-inset-bottom);
    background: var(--panel); border-top: 1px solid var(--line);
  }
  .shell .tab {
    flex: 1 1 auto; min-width: 0; min-height: 44px; display: flex; flex-direction: column; align-items: center; justify-content: center;
    gap: 2px; color: var(--muted); font-size: clamp(9px, 2.65vw, 10.5px); letter-spacing: -.01em; text-decoration: none;
  }
  .shell .tab.on { color: var(--accent); }
}
@media (min-width: 761px) {
  .shell .side {
    display: flex; flex-direction: column; gap: 4px; width: 200px; flex: none; padding: 16px 10px;
    position: sticky; top: 0; height: 100dvh; background: var(--panel); border-right: 1px solid var(--line);
  }
  .shell .brand { font-weight: 700; padding: 6px 12px 14px; }
  .shell .nav {
    display: flex; align-items: center; gap: 10px; min-height: 44px; padding: 0 12px;
    border-radius: var(--radius-sm); color: var(--muted); text-decoration: none;
  }
  .shell .nav.on { color: var(--accent); background: var(--accent-soft); }
}
@media (prefers-reduced-motion: no-preference) {
  .shell .tab, .shell .nav { transition: color var(--dur) var(--ease-out), background var(--dur) var(--ease-out); }
}

.sub { color: var(--muted); margin: 0 0 20px; }
.card { display: flex; flex-direction: column; justify-content: center; gap: 2px; min-height: 52px; padding: 14px 16px; margin-bottom: 10px; background: var(--panel); border: 1px solid var(--line); border-radius: var(--radius); color: var(--text); text-decoration: none; }
.card:hover { text-decoration: none; }
.card strong { font-size: 1.05rem; }
.card small { color: var(--muted); }
</style>
