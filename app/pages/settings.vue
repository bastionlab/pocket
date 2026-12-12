<script setup lang="ts">
import { st } from '~/utils/shellText'
const prefs = usePrefs()
const optional = [
  { to: '/habits', label: () => st('habits'), icon: 'check' },
  { to: '/puzzles', label: () => st('puzzles'), icon: 'gamepad' },
  { to: '/languages', label: () => st('languages'), icon: 'languages' },
  { to: '/notes', label: () => st('notes'), icon: 'note' },
]
const shown = (to: string) => !prefs.hidden.includes(to)
function toggle(to: string) {
  prefs.hidden = shown(to) ? [...prefs.hidden, to] : prefs.hidden.filter(x => x !== to)
}
</script>

<template>
  <div class="stack">
    <Panel :title="st('appearance')" id="set-appearance" fold="">
      <div class="seg wide" role="group" :aria-label="st('appearance')">
        <button type="button" :class="{ on: prefs.theme === 'dark' }" :aria-pressed="prefs.theme === 'dark'" @click="prefs.theme = 'dark'">{{ st('dark') }}</button>
        <button type="button" :class="{ on: prefs.theme === 'light' }" :aria-pressed="prefs.theme === 'light'" @click="prefs.theme = 'light'">{{ st('light') }}</button>
      </div>
    </Panel>

    <Panel :title="st('language')" id="set-language" fold="">
      <div class="seg wide" role="group" :aria-label="st('language')">
        <button type="button" :class="{ on: prefs.locale === 'en' }" :aria-pressed="prefs.locale === 'en'" @click="prefs.locale = 'en'">English</button>
        <button type="button" :class="{ on: prefs.locale === 'de' }" :aria-pressed="prefs.locale === 'de'" @click="prefs.locale = 'de'">Deutsch</button>
      </div>
    </Panel>

    <Panel :title="st('tabs')" :sub="st('tabsSub')" id="set-tabs" fold="">
      <div class="row">
        <span class="lbl"><Icon name="home" :size="20" />{{ st('home') }}</span>
        <button type="button" class="sw on" role="switch" aria-checked="true" disabled :aria-label="st('home')"><i /></button>
      </div>
      <div v-for="t in optional" :key="t.to" class="row">
        <span class="lbl"><Icon :name="t.icon" :size="20" />{{ t.label() }}</span>
        <button type="button" class="sw" :class="{ on: shown(t.to) }" role="switch" :aria-checked="shown(t.to)" :aria-label="t.label()" @click="toggle(t.to)"><i /></button>
      </div>
    </Panel>

    <Panel :title="st('backup')" id="set-backup" fold="">
      <NuxtLink to="/backup" class="row link">
        <span class="lbl"><Icon name="download" :size="20" />{{ st('backupRowSub') }}</span>
        <Icon name="chevron-right" :size="18" />
      </NuxtLink>
    </Panel>

    <p class="note">{{ st('deviceNote') }}</p>
  </div>
</template>

<style scoped>
.stack { display: flex; flex-direction: column; gap: 12px; }
.seg.wide { display: flex; width: 100%; }
.seg.wide > button { flex: 1; min-height: 44px; font-size: 14px; }
.row { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 48px; border-top: 1px solid var(--line); color: var(--text); text-decoration: none; }
.row:first-of-type { border-top: 0; }
.lbl { display: inline-flex; align-items: center; gap: 12px; min-width: 0; }
.lbl :deep(.icon) { color: var(--muted); }
.link:hover { text-decoration: none; }
.sw { position: relative; flex: none; width: 52px; height: 44px; padding: 0; border: 0; background: transparent; cursor: pointer; }
.sw::before { content: ''; position: absolute; left: 0; top: 10px; width: 52px; height: 24px; border-radius: 12px; background: var(--track); border: 1px solid var(--line-2); box-sizing: border-box; transition: background-color var(--dur) var(--ease-out); }
.sw i { position: absolute; left: 4px; top: 14px; width: 16px; height: 16px; border-radius: 50%; background: var(--muted); transition: transform var(--dur) var(--ease-out), background-color var(--dur) var(--ease-out); }
.sw.on::before { background: var(--accent-soft); border-color: var(--accent); }
.sw.on i { transform: translateX(28px); background: var(--accent); }
.sw:disabled { cursor: default; opacity: .6; }
.note { margin: 4px 2px 0; font-size: 12px; color: var(--faint); }
</style>
