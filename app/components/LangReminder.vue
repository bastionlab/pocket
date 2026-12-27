<script setup lang="ts">
import { getLangRemind, notifyLang, setLangRemind } from '../local/langRemind'
/** the daily reminder: a settings panel, or (nudge) the one-time offer on Today until it is answered */
const props = defineProps<{ nudge?: boolean }>()
const on = ref(false), time = ref('19:00'), asked = ref(true), msg = ref('')
const can = () => typeof Notification !== 'undefined'
onMounted(async () => {
  const r = await getLangRemind()
  time.value = r.time; asked.value = r.asked
  on.value = r.on && can() && Notification.permission === 'granted'
})
async function save() { asked.value = true; await setLangRemind({ on: on.value, time: time.value }) }
async function set(v: boolean) {
  msg.value = ''
  if (v) {
    if (!can()) { msg.value = langT('lang.remind.unsupported'); return }
    const p = Notification.permission === 'default' ? await Notification.requestPermission().catch(() => 'denied') : Notification.permission
    if (p !== 'granted') { msg.value = langT('lang.remind.blocked'); return }
  }
  on.value = v
  await save()
}
async function test() { msg.value = ''; try { await notifyLang(true) } catch { msg.value = langT('lang.remind.failed') } }
</script>

<template>
  <section v-if="props.nudge && !asked" class="ask">
    <Icon name="bell" :size="22" />
    <p>{{ langT('lang.remind.nudge') }}</p>
    <div class="two">
      <button type="button" class="btn" @click="set(false)">{{ langT('lang.remind.later') }}</button>
      <button type="button" class="btn primary" @click="set(true)">{{ langT('lang.remind.enable') }}</button>
    </div>
    <p v-if="msg" class="msg">{{ msg }}</p>
  </section>
  <Panel v-else-if="!props.nudge" :title="langT('lang.remind.title')">
    <div class="row">
      <span>{{ langT('lang.remind.on') }}</span>
      <div class="seg">
        <button type="button" :class="{ on }" @click="set(true)">{{ langT('lang.on') }}</button>
        <button type="button" :class="{ on: !on }" @click="set(false)">{{ langT('lang.off') }}</button>
      </div>
    </div>
    <label v-if="on" class="row"><span>{{ langT('lang.remind.time') }}</span><input v-model="time" type="time" required @change="time && save()"></label>
    <button v-if="on" type="button" class="btn" @click="test">{{ langT('lang.remind.test') }}</button>
    <p v-if="msg" class="msg">{{ msg }}</p>
    <p v-if="on" class="faint small">{{ langT('lang.remind.note') }}</p>
  </Panel>
</template>

<style scoped>
.ask { display: grid; grid-template-columns: auto 1fr; gap: 10px 12px; align-items: center; padding: 14px 16px; margin-bottom: 14px; border-radius: 16px; background: var(--warn-soft); }
.ask > :deep(svg) { color: var(--warn); }
p { margin: 0; }
.two, .msg { grid-column: 1 / -1; }
.two { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.btn { min-height: 44px; white-space: normal; }
.row { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 48px; }
.row input { padding: 8px 10px; }
.seg > button { min-height: 40px; min-width: 56px; }
.msg { color: var(--bad); font-size: 13px; margin: 8px 0; }
.small { margin-top: 10px; }
</style>
