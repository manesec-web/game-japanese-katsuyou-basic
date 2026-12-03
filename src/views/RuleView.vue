<script setup>
import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ArrowLeft, ArrowRight, AlertTriangle, ChevronDown, Lightbulb } from 'lucide-vue-next'
import { FORMS, formName, groupLabel } from '../dict/forms.js'
import { RULE_CONTENT } from '../data/rule-content.js'
import { RULE_TIPS, exampleVerb, findRule, ruleTitle, targetFormIds } from '../study/rule.js'
import { VOWEL_ROWS } from '../study/rule-conjugation.js'
import { deriveChange } from '../study/rule-demo.js'
import { buildRuleWhiteboard } from '../study/rule-whiteboard.js'
import ScrollThumb from '../components/ScrollThumb.vue'
import { useElementThumb } from '../ui/element-thumb.js'
import {
  prefersReducedMotion,
  SCROLL_JUMP_DELAY_MS,
  SCROLL_JUMP_DURATION_MS,
  smoothScrollTo,
} from '../ui/motion.js'
import CopyLink from '../components/CopyLink.vue'
import WordWhiteboard from '../components/WordWhiteboard.vue'

const store = inject('store')
const session = store.session

// The two dropdowns are their own scroll containers, each with a drawn thumb.
const fromOpen = ref(false)
const toOpen = ref(false)
const headerRef = ref(null)
const exampleRef = ref(null)
const fromListRef = ref(null)
const toListRef = ref(null)
const fromThumb = useElementThumb()
const toThumb = useElementThumb()
watch(fromListRef, (el) => fromThumb.attach(el), { flush: 'post' })
watch(toListRef, (el) => toThumb.attach(el), { flush: 'post' })

const fromId = computed(() => session.rule.from)
const toId = computed(() => session.rule.to)
const toOptions = computed(() => targetFormIds(fromId.value))
const title = computed(() => ruleTitle(fromId.value, toId.value))
const content = computed(() => findRule(RULE_CONTENT, fromId.value, toId.value))

// The chosen example word and its two forms.
const example = computed(() => exampleVerb(store.deps.library, session.rule.example))
const exampleFrom = computed(() => example.value?.verb?.[fromId.value] ?? null)
const exampleTo = computed(() => example.value?.verb?.[toId.value] ?? null)

const derived = computed(() => {
  if (!exampleFrom.value || !exampleTo.value) return null
  // `ending` is the dictionary form's last kana (う…る); the pure derivation
  // needs it together with the form ids to pick the exact 段 / 音便 ending
  // from the shared conjugation tables.
  const dictReading = example.value?.verb?.['dictionary-form']?.japanese ?? ''
  return deriveChange({
    from: {
      vol: exampleFrom.value.vol,
      japanese: exampleFrom.value.japanese,
      group: exampleFrom.value.group,
    },
    to: {
      vol: exampleTo.value.vol,
      japanese: exampleTo.value.japanese,
      group: exampleTo.value.group,
    },
    fromId: fromId.value,
    toId: toId.value,
    ending: Array.from(dictReading).slice(-1)[0] ?? '',
  })
})

const demoDrawing = computed(() => {
  if (!example.value || !exampleFrom.value || !exampleTo.value || !derived.value) return null
  return buildRuleWhiteboard({
    derived: derived.value,
    fromVol: exampleFrom.value.vol,
    toVol: exampleTo.value.vol,
    fromName: formName(fromId.value),
    toName: formName(toId.value),
    group: exampleFrom.value.group,
  })
})

// 變形說明 can be opened from 學習目錄 or from the dictionary reader's
// 變形原理 link; back walks the same chain in reverse.
function back() {
  store.send('nav.go', { screen: session.rule.returnTo })
}

function openFrom() {
  fromOpen.value = !fromOpen.value
  toOpen.value = false
}

function openTo() {
  toOpen.value = !toOpen.value
  fromOpen.value = false
}

function setFrom(formId) {
  store.send('rule.setFrom', { form: formId })
  fromOpen.value = false
}

function setTo(formId) {
  store.send('rule.setTo', { form: formId })
  toOpen.value = false
}

function pickExample() {
  // Record where the reader was looking before the screen swap. The command
  // keeps it in session state, so 選字 → 變形說明 can land on the same spot.
  store.send('rule.rememberScroll', { scrollTop: window.scrollY })
  store.send('nav.go', { screen: 'example' })
}

let cancelScroll = null

function exampleScrollTarget() {
  if (!exampleRef.value) return null
  const max = Math.max(0, (document.documentElement?.scrollHeight ?? 0) - window.innerHeight)
  const headerHeight = headerRef.value?.getBoundingClientRect().height ?? 48
  const rawTop = exampleRef.value.getBoundingClientRect().top + window.scrollY - headerHeight - 8
  return Math.max(0, Math.min(rawTop, max))
}

// One-shot scroll restore. On a fresh entry from 學習目錄 `ruleScrollTop` is
// null and `scrollToExample` is false, so the page starts at the top. After
// 選字, `ruleScrollTop` restores the previous scroll position; when opened from
// the dictionary reader's 變形原理 (`rule.openFromReader`), `scrollToExample`
// starts at the top while the screen fades in, then smoothly glides down to
// 例如 clear of the sticky top bar.
function restoreRuleScroll() {
  cancelScroll?.()
  cancelScroll = null
  const top = session.rule.ruleScrollTop
  const jumpToExample = Boolean(session.rule.scrollToExample)
  session.rule.ruleScrollTop = null
  session.rule.scrollToExample = false
  if (Number.isFinite(top)) {
    // The rule page is long; wait for the tables to mount before scrolling, and
    // clamp to the document's real maximum. nextTick covers the fade-in swap.
    nextTick(() => {
      const max = Math.max(0, (document.documentElement?.scrollHeight ?? 0) - window.innerHeight)
      window.scrollTo({ top: Math.min(top, max), behavior: 'auto' })
    })
    return
  }
  if (jumpToExample) {
    if (prefersReducedMotion()) {
      nextTick(() => {
        const target = exampleScrollTarget()
        if (Number.isFinite(target)) {
          window.scrollTo({ top: target, behavior: 'auto' })
        }
      })
      return
    }
    // Reset to top synchronously before first paint / IntersectionObserver check
    // so the screen fades in at the top and WordWhiteboard waits until scrolled
    // into view, then glide smoothly down to 例如.
    window.scrollTo({ top: 0, behavior: 'auto' })
    cancelScroll = smoothScrollTo(exampleScrollTarget, {
      delayMs: SCROLL_JUMP_DELAY_MS,
      durationMs: SCROLL_JUMP_DURATION_MS,
    })
    return
  }
  nextTick(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  })
}

// The value is consumed on mount, and a fresh `rule.open` /
// `rule.openFromReader` resets it, so leaving for home cannot leave a stale
// restore behind. 選字 deliberately keeps it until this view mounts again.
onMounted(restoreRuleScroll)

onBeforeUnmount(() => {
  cancelScroll?.()
  cancelScroll = null
})

// One segment of a coloured example cell: 'change' paints purple, 'removed'
// paints red with a double underline, anything else is plain text.
function segClass(seg) {
  if (!seg || !seg.c) return ''
  return seg.c === 'change' ? 'seg--change' : 'seg--removed'
}
</script>

<template>
  <section class="rule">
    <header ref="headerRef" class="bar bar--sticky">
      <button class="icon-button" type="button" aria-label="返回" @click="back"><ArrowLeft :size="22" aria-hidden="true" /></button>
      <h1 class="bar-title">變形說明</h1>
      <span class="bar-spacer"></span>
    </header>

    <div class="rule-body">
      <div class="section-label-row">
        <p class="section-label">變形設置</p>
        <CopyLink />
      </div>

      <div class="field">
        <span class="field-label">從</span>
        <div class="field-body">
          <button class="form-select" type="button" :aria-expanded="fromOpen" @click="openFrom">
            <span>{{ formName(fromId) }}</span>
            <ChevronDown :size="16" class="chevron" :class="{ 'chevron--up': fromOpen }" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div v-if="fromOpen" class="form-list-frame">
        <div ref="fromListRef" class="form-list">
          <button
            v-for="form in FORMS"
            :key="form.id"
            class="form-option"
            :class="{ 'form-option--on': fromId === form.id }"
            type="button"
            @click="setFrom(form.id)"
          >
            {{ form.name }}
          </button>
        </div>
        <ScrollThumb
          :visible="fromThumb.visible.value"
          :dragging="fromThumb.dragging.value"
          :length="fromThumb.length.value"
          :offset="fromThumb.offset.value"
          @drag-start="fromThumb.dragStart"
          @drag-move="fromThumb.dragMove"
          @drag-end="fromThumb.dragEnd"
        />
      </div>

      <div class="field">
        <span class="field-label">到</span>
        <div class="field-body">
          <button class="form-select" type="button" :aria-expanded="toOpen" @click="openTo">
            <span>{{ formName(toId) }}</span>
            <ChevronDown :size="16" class="chevron" :class="{ 'chevron--up': toOpen }" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div v-if="toOpen" class="form-list-frame">
        <div ref="toListRef" class="form-list">
          <button
            v-for="form in toOptions"
            :key="form"
            class="form-option"
            :class="{ 'form-option--on': toId === form }"
            type="button"
            @click="setTo(form)"
          >
            {{ formName(form) }}
          </button>
        </div>
        <ScrollThumb
          :visible="toThumb.visible.value"
          :dragging="toThumb.dragging.value"
          :length="toThumb.length.value"
          :offset="toThumb.offset.value"
          @drag-start="toThumb.dragStart"
          @drag-move="toThumb.dragMove"
          @drag-end="toThumb.dragEnd"
        />
      </div>

      <!-- A drawn 1px rule, the same .hrule element the settings screen uses,
           separates the 變形設置 block from the explanation heading. -->
      <span class="hrule" aria-hidden="true"></span>
      <h2 class="rule-title">{{ title }}</h2>

      <template v-if="content">
        <div v-if="content.overview && content.overview.length" class="rule-overview" aria-label="變形速覽">
          <p class="rule-overview-title">速覽</p>
          <div class="rule-overview-rows">
            <div
              v-for="item in content.overview"
              :key="item.id"
              class="rule-overview-row"
              :class="'rule-overview-row--' + item.tone"
            >
              <span class="class-badge" :class="'class-badge--' + item.tone">{{ item.badge }}</span>
              <div v-if="item.steps" class="rule-overview-main">
                <div class="step-flow step-flow--compact">
                  <template v-for="(step, sIdx) in item.steps" :key="sIdx">
                    <ArrowRight v-if="sIdx > 0" :size="12" class="step-arrow" aria-hidden="true" />
                    <span class="step-pill step-pill--compact" :class="'step-pill--' + step.kind">
                      <span v-if="step.prefix" class="step-prefix">{{ step.prefix }}</span>
                      <span class="step-text">{{ step.text }}</span>
                    </span>
                  </template>
                </div>
                <span class="overview-sample" lang="ja">{{ item.sample }}</span>
              </div>
              <div v-else-if="item.pairs" class="overview-pairs">
                <span v-for="(pair, pIdx) in item.pairs" :key="pIdx" class="overview-pair-pill" lang="ja">
                  {{ pair.from }} → {{ pair.to }}
                </span>
              </div>
            </div>
          </div>
        </div>

        <section
          v-for="(section, sectionIndex) in content.sections"
          :key="section.id ?? sectionIndex"
          class="rule-section"
          :class="section.tone ? 'rule-section--' + section.tone : ''"
        >
          <div class="rule-section-head">
            <span v-if="section.badge" class="class-badge" :class="'class-badge--' + section.tone">{{ section.badge }}</span>
            <h3 class="rule-section-heading">{{ section.heading }}</h3>
            <span v-if="section.subtitle" class="rule-section-sub">{{ section.subtitle }}</span>
          </div>

          <div v-if="section.steps && section.steps.length" class="step-flow">
            <template v-for="(step, stepIdx) in section.steps" :key="stepIdx">
              <ArrowRight v-if="stepIdx > 0" :size="14" class="step-arrow" aria-hidden="true" />
              <span class="step-pill" :class="'step-pill--' + step.kind">
                <span v-if="step.prefix" class="step-prefix">{{ step.prefix }}</span>
                <span class="step-text">{{ step.text }}</span>
              </span>
            </template>
          </div>

          <div v-if="section.vowelShift" class="vowel-strip" role="group" aria-label="五段母音切換">
            <div
              v-for="row in VOWEL_ROWS"
              :key="row.id"
              class="vowel-slot"
              :class="{
                'vowel-slot--from': section.vowelShift.from === row.id,
                'vowel-slot--to': section.vowelShift.to === row.id,
              }"
            >
              <span v-if="section.vowelShift.from === row.id" class="vowel-tag vowel-tag--from">從</span>
              <span v-else-if="section.vowelShift.to === row.id" class="vowel-tag vowel-tag--to">到</span>
              <span v-else class="vowel-tag vowel-tag--empty" aria-hidden="true"></span>
              <span class="vowel-kana" lang="ja">{{ row.kana }}</span>
              <span class="vowel-label">{{ row.label }}</span>
            </div>
          </div>

          <!-- The 段 / 音便 mapping follows 變形設置: 字典→ます shows う→い,
               while ます→て shows い、ち、り→って. Reverse pairs flip it. -->
          <div v-if="section.map" class="rule-map">
            <p class="rule-map-label">{{ section.map.label }}</p>
            <template v-if="section.map.kind === 'row'">
              <div class="rule-kana-grid">
                <div
                  v-for="(item, itemIndex) in section.map.items"
                  :key="itemIndex"
                  class="kana-tile"
                  :class="{ 'kana-tile--warn': item.warn }"
                >
                  <span class="kana-tile-pair" lang="ja">
                    <span class="kana-tile-from">{{ item.from }}</span>
                    <span class="kana-tile-arrow" aria-hidden="true">→</span>
                    <span class="kana-tile-to">{{ item.to }}</span>
                  </span>
                  <span v-if="item.tag" class="kana-tile-tag">{{ item.tag }}</span>
                </div>
              </div>
              <p v-if="section.map.note" class="rule-map-note">{{ section.map.note }}</p>
            </template>
            <div v-else-if="section.map.kind === 'onbin'" class="onbin-list">
              <div v-for="(row, rowIndex) in section.map.rows" :key="rowIndex" class="onbin-row">
                <div class="onbin-main">
                  <span class="onbin-group">
                    <span v-for="(ch, chIdx) in row.from" :key="chIdx" class="kana-chip" lang="ja">{{ ch }}</span>
                  </span>
                  <ArrowRight :size="14" class="onbin-arrow" aria-hidden="true" />
                  <span class="onbin-group">
                    <span v-for="(ch, chIdx) in row.to" :key="chIdx" class="kana-chip kana-chip--to" lang="ja">{{ ch }}</span>
                  </span>
                </div>
                <div class="onbin-tags">
                  <span v-if="row.voiced" class="onbin-tag onbin-tag--voiced">濁音</span>
                  <span v-if="row.tag" class="onbin-tag">{{ row.tag }}</span>
                </div>
              </div>
            </div>
          </div>

          <div v-if="section.highlights && section.highlights.length" class="hero-pair-grid">
            <div v-for="(item, hIdx) in section.highlights" :key="hIdx" class="hero-pair-card">
              <span class="hero-pair-tag">{{ item.tag }}</span>
              <div class="hero-pair-word" lang="ja">{{ item.from }} → {{ item.to }}</div>
              <div
                v-if="item.fromReading !== item.from || item.toReading !== item.to"
                class="hero-pair-reading"
                lang="ja"
              >
                {{ item.fromReading }} → {{ item.toReading }}
              </div>
            </div>
          </div>

          <div class="rule-table-wrap">
            <table class="rule-table">
              <thead>
                <tr>
                  <th v-for="col in section.columns" :key="col">{{ col }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(row, rowIndex) in section.rows" :key="rowIndex">
                  <td class="rule-cell">
                    <span v-for="(seg, segIndex) in row.from" :key="segIndex" :class="segClass(seg)">{{ seg.t }}</span>
                  </td>
                  <td v-if="row.change" class="rule-cell rule-cell--change">
                    <span v-for="(seg, segIndex) in row.change" :key="segIndex" :class="segClass(seg)">{{ seg.t }}</span>
                  </td>
                  <td class="rule-cell">
                    <span v-for="(seg, segIndex) in row.to" :key="segIndex" :class="segClass(seg)">{{ seg.t }}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Special cases (う→わ, 行く, ある, する→できる, …) printed as
               compact callout cards after the table. Pure data from the builder. -->
          <ul v-if="section.notes && section.notes.length" class="rule-notes">
            <li v-for="(note, noteIndex) in section.notes" :key="noteIndex" :class="['rule-note', 'rule-note--' + note.c]">
              <AlertTriangle v-if="note.c === 'warn'" :size="15" class="rule-note-icon" aria-hidden="true" />
              <Lightbulb v-else :size="15" class="rule-note-icon" aria-hidden="true" />
              <div class="rule-note-content">
                <div class="rule-note-head">
                  <span class="rule-note-title">{{ note.title }}</span>
                  <span v-if="note.example" class="rule-note-example" lang="ja">{{ note.example }}</span>
                </div>
                <p class="rule-note-body">{{ note.body }}</p>
              </div>
            </li>
          </ul>
        </section>
      </template>
      <!-- While a pair is still being authored this line stands in; the
           completeness test fails before an unauthored pair can ship. -->
      <p v-else class="rule-missing">該變形的說明尚未完成。</p>

      <span class="hrule" aria-hidden="true"></span>
      <section ref="exampleRef" class="rule-example">
        <p class="section-label">例如</p>
        <button class="example-pick" type="button" @click="pickExample">
          <span>{{ example && exampleFrom ? exampleFrom.vol : '選擇單詞作為例子' }}</span>
          <span class="example-pick-arrow" aria-hidden="true">→</span>
        </button>

        <template v-if="example && exampleFrom && exampleTo">
          <p class="example-pair" lang="ja">{{ exampleFrom.vol }} → {{ exampleTo.vol }}</p>

          <!-- A missing derivation (including 不規則 / 例外) still shows the
               reason and the plain 從 → 到 pair; it never leaves a blank. -->
          <p v-if="derived && derived.reason" class="example-reason">
            因為 {{ exampleFrom.vol }} 是 {{ groupLabel(exampleFrom.group) }}，所以 {{ derived.reason }}。
          </p>

          <WordWhiteboard
            v-if="demoDrawing"
            class="rule-whiteboard"
            :drawing="demoDrawing"
            :active="true"
            :replay-seq="session.rule.demoReplay"
            replay-command="rule.replayDemo"
            :play-on-visible="true"
          />

        </template>
      </section>

      <span class="hrule" aria-hidden="true"></span>
      <section class="rule-tips">
        <p class="section-label">小提示</p>
        <ol class="tips-list">
          <li v-for="(tip, tipIndex) in RULE_TIPS" :key="tipIndex" class="tip-card">
            <div class="tip-card-inner">
              <p class="tip-card-title">{{ tip.title }}</p>
              <div v-if="tip.kind === 'rows'" class="tip-rows">
                <div v-for="(row, rIdx) in tip.rows" :key="rIdx" class="tip-row">
                  <span class="tip-badge" :class="'tip-badge--' + row.tone" lang="ja">{{ row.badge }}</span>
                  <span class="tip-row-text">{{ row.text }}</span>
                </div>
              </div>
              <div v-else-if="tip.kind === 'chips'" class="tip-chips-block">
                <div class="tip-chips">
                  <span v-for="chip in tip.chips" :key="chip" class="tip-chip" lang="ja">{{ chip }}</span>
                </div>
                <p v-if="tip.caption" class="tip-caption">{{ tip.caption }}</p>
              </div>
              <p v-else-if="tip.body" class="tip-body">{{ tip.body }}</p>
            </div>
          </li>
        </ol>
      </section>
    </div>
  </section>
</template>

<style scoped>
.rule {
  min-height: 100%;
  padding-bottom: max(10px, env(safe-area-inset-bottom));
}

.bar {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 48px;
}

.bar-title {
  flex: 1;
  text-align: center;
  font-size: 1rem;
  font-weight: 600;
  letter-spacing: 0.02em;
}

.bar-spacer {
  flex: 0 0 48px;
}

.icon-button {
  border: 0;
  background: transparent;
  color: var(--ink);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: 12px;
  cursor: pointer;
  flex: 0 0 48px;
}

.icon-button:hover {
  background: var(--tint);
}

.rule-body {
  padding-top: 4px;
}

.section-label {
  margin: 14px 0 10px;
  font-size: 0.82rem;
  font-weight: 600;
  letter-spacing: 0.14em;
  color: var(--ink-soft);
}

/* 變形設置 shares its label style, but carries the 分享 button on its
   right edge. The row owns the label's usual margin. */
.section-label-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  margin: 14px 0 10px;
}

.section-label-row .section-label {
  margin: 0;
}

.field {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 14px;
}

.field-label {
  font-size: 0.8rem;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--muted);
  flex: 0 0 28px;
}

.field-body {
  flex: 1;
}

.form-select {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  min-height: 36px;
  padding: 0 14px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--surface);
  color: var(--ink);
  font: inherit;
  font-size: 0.8rem;
  cursor: pointer;
}

.chevron {
  transition: transform 0.18s ease;
}

.chevron--up {
  transform: rotate(180deg);
}

.form-list-frame {
  position: relative;
  margin: 8px 0 0 38px;
}

.form-list {
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--surface);
  max-height: 320px;
  overflow-y: auto;
  overscroll-behavior-y: contain;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;
}

.form-list::-webkit-scrollbar {
  display: none;
}

.form-option {
  display: block;
  width: 100%;
  min-height: 40px;
  padding: 0 14px;
  border: 0;
  border-bottom: 1px solid var(--line);
  background: transparent;
  background-clip: padding-box;
  color: var(--ink);
  font: inherit;
  font-size: 0.8rem;
  text-align: left;
  cursor: pointer;
}

.form-option:last-child {
  border-bottom: 0;
}

.form-option:hover {
  background-color: var(--surface-strong);
}

.form-option:active {
  transform: none;
  background-color: var(--surface-strong);
}

.form-option--on {
  color: var(--accent);
  font-weight: 600;
}

/* The three section labels (變形設置 / 例如 / 小提示) share one style, with a
   drawn 1px .hrule above the heading and above each of the last two. The rule
   is its own element, so no border on a neighbour changes colour or length. */
.rule-body > .hrule {
  margin: 20px 0 0;
}

.rule-title {
  margin: 14px 0 12px;
  font-size: 1.12rem;
  font-weight: 700;
  letter-spacing: 0.02em;
}

/* At-a-glance overview card: one compact summary before the 4 full tables. */
.rule-overview {
  margin: 0 0 16px;
  padding: 12px 14px;
  border: 1px solid var(--line);
  border-radius: 16px;
  background: var(--surface);
}

.rule-overview-title {
  margin: 0 0 10px;
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: var(--ink-soft);
}

.rule-overview-rows {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.rule-overview-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-top: 8px;
  border-top: 1px solid var(--line);
}

.rule-overview-row:first-child {
  padding-top: 0;
  border-top: 0;
}

.rule-overview-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px 8px;
}

.overview-sample {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--ink-soft);
  white-space: nowrap;
}

.overview-pairs {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.overview-pair-pill {
  display: inline-flex;
  align-items: center;
  padding: 3px 9px;
  border-radius: 999px;
  border: 1px solid var(--rule-amber-border);
  background: var(--rule-amber-bg);
  color: var(--ink);
  font-size: 0.78rem;
  font-weight: 600;
}

/* Class badges shared by overview, section cards, and tips. */
.class-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 0.74rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  border: 1px solid transparent;
}

.class-badge--godan {
  color: var(--rule-purple);
  background: var(--rule-purple-bg);
  border-color: var(--rule-purple-border);
}

.class-badge--ichidan {
  color: var(--rule-blue);
  background: var(--rule-blue-bg);
  border-color: var(--rule-blue-border);
}

.class-badge--irregular {
  color: var(--rule-amber);
  background: var(--rule-amber-bg);
  border-color: var(--rule-amber-border);
}

.class-badge--exception {
  color: var(--rule-red);
  background: var(--rule-red-bg);
  border-color: var(--rule-red-border);
}

/* Verb-class card */
.rule-section {
  margin-bottom: 16px;
  padding: 14px;
  border: 1px solid var(--line);
  border-left-width: 3px;
  border-radius: 16px;
  background: var(--surface);
}

.rule-section--godan {
  border-left-color: var(--rule-purple);
}

.rule-section--ichidan {
  border-left-color: var(--rule-blue);
}

.rule-section--irregular {
  border-left-color: var(--rule-amber);
}

.rule-section--exception {
  border-left-color: var(--rule-red);
}

.rule-section-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}

.rule-section-heading {
  margin: 0;
  font-size: 0.98rem;
  font-weight: 700;
}

.rule-section-sub {
  font-size: 0.78rem;
  color: var(--muted);
}

/* Visual step formula pills */
.step-flow {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin: 0 0 12px;
}

.step-flow--compact {
  gap: 4px;
  margin: 0;
}

.step-arrow {
  color: var(--muted);
  flex: 0 0 auto;
}

.step-pill {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: var(--surface-strong);
  font-size: 0.82rem;
  font-weight: 600;
  line-height: 1.3;
  color: var(--ink);
}

.step-pill--compact {
  padding: 2px 8px;
  font-size: 0.76rem;
}

.step-pill--remove {
  color: var(--rule-red);
  background: var(--rule-red-bg);
  border-color: var(--rule-red-border);
}

.step-pill--remove .step-text {
  text-decoration: line-through;
  text-decoration-style: double;
}

.step-pill--shift {
  color: var(--rule-purple);
  background: var(--rule-purple-bg);
  border-color: var(--rule-purple-border);
}

.step-pill--add {
  color: var(--rule-blue);
  background: var(--rule-blue-bg);
  border-color: var(--rule-blue-border);
}

.step-pill--keep {
  color: var(--ink-soft);
  background: var(--surface-strong);
  border-color: var(--line);
}

.step-pill--same {
  color: var(--rule-green);
  background: var(--rule-green-bg);
  border-color: var(--rule-green-border);
}

.step-pill--memorize {
  color: var(--rule-amber);
  background: var(--rule-amber-bg);
  border-color: var(--rule-amber-border);
}

/* 5-Dan vowel strip */
.vowel-strip {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 6px;
  margin: 0 0 12px;
}

.vowel-slot {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 6px 4px 7px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--surface-strong);
  color: var(--muted);
}

.vowel-slot--from {
  border-color: var(--rule-purple-border);
  background: var(--surface);
  color: var(--ink);
}

.vowel-slot--to {
  border-color: var(--rule-purple);
  background: var(--rule-purple-bg);
  color: var(--rule-purple);
}

.vowel-tag {
  min-height: 16px;
  padding: 0 6px;
  border-radius: 999px;
  font-size: 0.66rem;
  font-weight: 700;
  line-height: 16px;
}

.vowel-tag--from {
  color: var(--ink-soft);
  background: var(--tint);
}

.vowel-tag--to {
  color: var(--accent-ink);
  background: var(--rule-purple);
}

.vowel-tag--empty {
  visibility: hidden;
}

.vowel-kana {
  font-size: 1.05rem;
  font-weight: 700;
  line-height: 1.2;
}

.vowel-label {
  font-size: 0.68rem;
}

/* The 段 / 音便 mapping: 3x3 kana grid or structured 音便 rows. */
.rule-map {
  margin: 0 0 12px;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--surface-strong);
}

.rule-map-label {
  margin: 0 0 8px;
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: var(--ink-soft);
}

.rule-kana-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}

.kana-tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  min-height: 40px;
  padding: 5px 4px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--surface);
}

.kana-tile--warn {
  border-color: var(--rule-amber-border);
  background: var(--rule-amber-bg);
}

.kana-tile-pair {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 0.96rem;
  font-weight: 700;
}

.kana-tile-from {
  color: var(--ink-soft);
}

.kana-tile-arrow {
  color: var(--muted);
  font-size: 0.8rem;
}

.kana-tile-to {
  color: var(--rule-purple);
}

.kana-tile--warn .kana-tile-to {
  color: var(--rule-amber);
}

.kana-tile-tag {
  padding: 0 6px;
  border-radius: 999px;
  background: var(--rule-red-bg);
  color: var(--rule-red);
  font-size: 0.65rem;
  font-weight: 700;
  line-height: 15px;
}

.rule-map-note {
  margin: 8px 0 0;
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--rule-amber);
  text-align: center;
}

.onbin-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.onbin-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 10px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--surface);
}

.onbin-main {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex-wrap: wrap;
}

.onbin-group {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.kana-chip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 26px;
  height: 26px;
  padding: 0 7px;
  border-radius: 8px;
  border: 1px solid var(--line);
  background: var(--surface-strong);
  font-size: 0.92rem;
  font-weight: 700;
  color: var(--ink);
}

.kana-chip--to {
  border-color: var(--rule-purple-border);
  background: var(--rule-purple-bg);
  color: var(--rule-purple);
}

.onbin-arrow {
  color: var(--muted);
  flex: 0 0 auto;
}

.onbin-tags {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: 0 0 auto;
}

.onbin-tag {
  padding: 2px 7px;
  border-radius: 999px;
  background: var(--surface-strong);
  border: 1px solid var(--line);
  color: var(--ink-soft);
  font-size: 0.7rem;
  font-weight: 600;
  white-space: nowrap;
}

.onbin-tag--voiced {
  color: var(--rule-red);
  background: var(--rule-red-bg);
  border-color: var(--rule-red-border);
}

/* Section 3 irregular hero cards */
.hero-pair-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin: 0 0 12px;
}

.hero-pair-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  padding: 10px 8px;
  border: 1px solid var(--rule-amber-border);
  border-radius: 12px;
  background: var(--rule-amber-bg);
  text-align: center;
}

.hero-pair-tag {
  font-size: 0.7rem;
  font-weight: 700;
  color: var(--rule-amber);
  letter-spacing: 0.06em;
}

.hero-pair-word {
  font-size: 1rem;
  font-weight: 700;
  color: var(--ink);
}

.hero-pair-reading {
  font-size: 0.76rem;
  color: var(--ink-soft);
}

/* Special cases: compact callout cards with icons */
.rule-notes {
  list-style: none;
  margin: 12px 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.rule-note {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 9px 11px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--surface-strong);
  font-size: 0.84rem;
  line-height: 1.5;
  color: var(--ink-soft);
}

.rule-note--warn {
  border-color: var(--rule-red-border);
  background: var(--rule-red-bg);
  color: var(--rule-red);
}

.rule-note--tip {
  border-color: var(--rule-purple-border);
  background: var(--rule-purple-bg);
  color: var(--ink);
}

.rule-note-icon {
  flex: 0 0 auto;
  margin-top: 2px;
}

.rule-note--tip .rule-note-icon {
  color: var(--rule-purple);
}

.rule-note-content {
  flex: 1;
  min-width: 0;
}

.rule-note-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.rule-note-title {
  font-weight: 700;
}

.rule-note-example {
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--surface);
  border: 1px solid var(--line);
  color: var(--ink);
  font-size: 0.76rem;
  font-weight: 600;
}

.rule-note-body {
  margin: 2px 0 0;
  font-size: 0.8rem;
  color: var(--ink-soft);
}

/* The middle 變形 column reads as a short centred annotation. */
.rule-cell--change {
  text-align: center;
}

/* The changing kana reads in purple; the removed suffix reads in red with a
   double strikethrough (紅色雙刪除線、紅色字體). */
.seg--change {
  color: var(--highlight);
  font-weight: 600;
}

.seg--removed {
  color: var(--error);
  text-decoration: line-through;
  text-decoration-style: double;
}

.rule-table-wrap {
  border: 1px solid var(--line);
  border-radius: 12px;
  overflow: hidden;
  background: var(--surface);
}

.rule-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.88rem;
}

.rule-table thead {
  background: var(--surface-strong);
}

.rule-table th,
.rule-table td {
  padding: 8px 10px;
  border-bottom: 1px solid var(--line);
  text-align: left;
  vertical-align: top;
}

.rule-table th {
  font-weight: 700;
  color: var(--ink-soft);
  font-size: 0.76rem;
  letter-spacing: 0.06em;
}

.rule-table tbody tr:last-child td {
  border-bottom: 0;
}

.rule-missing {
  margin: 0 0 22px;
  font-size: 0.92rem;
  color: var(--muted);
}

.rule-example {
  margin-top: 0;
  padding-top: 0;
  scroll-margin-top: 56px;
}

.example-pick {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  min-height: 44px;
  padding: 0 14px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--surface);
  color: var(--ink);
  font: inherit;
  font-size: 1rem;
  cursor: pointer;
}

.example-pick-arrow {
  color: var(--ink-soft);
  font-size: 1.1rem;
}

.example-pair {
  margin: 12px 0 0;
  font-size: 1.2rem;
  font-weight: 600;
  text-align: center;
}

.example-reason {
  margin: 12px 0 0;
  font-size: 0.95rem;
  line-height: 1.6;
}

.rule-whiteboard {
  margin: 14px 0 4px;
}

.rule-tips {
  margin-top: 0;
  padding-top: 0;
}

/* 小提示 is a numbered list of cheat-sheet cards: 1. … 2. … */
.tips-list {
  margin: 0;
  padding-left: 1.5em;
  font-size: 0.88rem;
  line-height: 1.55;
  color: var(--ink-soft);
}

.tip-card {
  margin: 10px 0;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--surface);
}

.tip-card::marker {
  font-weight: 700;
  color: var(--ink-soft);
}

.tip-card-inner {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.tip-card-title {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--ink);
}

.tip-rows {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.tip-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.82rem;
}

.tip-badge {
  flex: 0 0 auto;
  padding: 1px 8px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: var(--surface-strong);
  font-size: 0.74rem;
  font-weight: 700;
  color: var(--ink);
}

.tip-badge--purple {
  color: var(--rule-purple);
  background: var(--rule-purple-bg);
  border-color: var(--rule-purple-border);
}

.tip-badge--godan {
  color: var(--rule-purple);
  background: var(--rule-purple-bg);
  border-color: var(--rule-purple-border);
}

.tip-badge--ichidan {
  color: var(--rule-blue);
  background: var(--rule-blue-bg);
  border-color: var(--rule-blue-border);
}

.tip-badge--irregular {
  color: var(--rule-amber);
  background: var(--rule-amber-bg);
  border-color: var(--rule-amber-border);
}

.tip-badge--warn {
  color: var(--rule-red);
  background: var(--rule-red-bg);
  border-color: var(--rule-red-border);
}

.tip-badge--tip {
  color: var(--rule-blue);
  background: var(--rule-blue-bg);
  border-color: var(--rule-blue-border);
}

.tip-row-text {
  color: var(--ink-soft);
  min-width: 0;
}

.tip-chips-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.tip-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.tip-chip {
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid var(--rule-amber-border);
  background: var(--rule-amber-bg);
  color: var(--ink);
  font-size: 0.8rem;
  font-weight: 600;
}

.tip-caption {
  margin: 0;
  font-size: 0.78rem;
  color: var(--ink-soft);
}

.tip-body {
  margin: 0;
  font-size: 0.82rem;
  color: var(--ink-soft);
}
</style>
