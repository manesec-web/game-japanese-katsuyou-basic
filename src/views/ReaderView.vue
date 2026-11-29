<script setup>
import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ArrowLeft, ChevronLeft, ChevronRight, List, Settings as SettingsIcon } from 'lucide-vue-next'
import RubyWord from '../components/RubyWord.vue'
import { groupLabel } from '../dict/forms.js'
import { sentenceParts } from '../study/highlight.js'
import { swipeEnabled } from '../ui/swipe.js'
import { dragAxis, dragDirection, dragShift, paintRowOffset } from '../ui/drag.js'
import { prefersReducedMotion, slideRow } from '../ui/motion.js'
import { PAGING_GAP, READER_WINDOW } from '../ui/window.js'
import { usePagingWindow } from '../ui/paging-window.js'
import { readerEntries } from '../study/window-views.js'
import { audioState, sentenceAudioTarget, wordAudioTarget } from '../study/reader-audio.js'
import CopyLink from '../components/CopyLink.vue'
import WordWhiteboard from '../components/WordWhiteboard.vue'

const store = inject('store')
const session = store.session
let pointer = null

// Page turn is a finger-tracking drag: while the finger is down, the paging
// row translates with it 1:1 so the word is under the hand. On release past
// the threshold the row finishes the page as one decelerating move from where
// the finger left it; the command swaps the word under that move, so the
// window advance is never visible. A shorter drag settles back to rest.
const rowEl = ref(null)
// Pointer-held pixels bypass the Vue render queue; `held` still supplies the
// one class change that reveals the mounted neighbours.
let dragX = 0
const held = ref(false)
const sliding = ref(false)

const SETTLE_FALLBACK_MS = 600
let settleTimer = null
let rowAnimation = null

const item = computed(() => session.items[session.index] ?? null)
const defaultFormId = computed(() => session.settings.dict.defaultForm)
const showReading = computed(() => session.settings.dict.showReading)
const canPrev = computed(() => session.index > 0)
const canNext = computed(() => session.index < session.items.length - 1)
// While the row is held or settling, the neighbours peek in at the edges and
// the footer controls wait: one move at a time.
const paging = computed(() => held.value || sliding.value)

// The paging window: 5 mounted slots, the current word always in the 3rd. The
// row of positions is state that each turn shifts by one, and every slot
// carries its own word's forms.
// Named `pagingSlotRow`, never `window`: this file still calls the global
// `window.scrollTo`, and a local of that name would shadow it.
const pagingSlotRow = usePagingWindow(session, READER_WINDOW)
const slots = computed(() =>
  readerEntries(session.items, pagingSlotRow.value, session.settings.dict).map((entry) => {
    if (!entry.item) return entry
    return {
      ...entry,
      forms: entry.forms.map((form) => ({
        ...form,
        wordAudio: wordAudioTarget(entry, form),
        sentenceAudio: (form.data?.sentence ?? []).map((sentence, index) =>
          sentenceAudioTarget(entry, form, index),
        ),
      })),
    }
  }),
)

function stateClass(target) {
  const state = audioState(session.audio.states, target)
  return state ? `audio-tap--${state}` : ''
}

// A new word opens at the top of the page: the default form is the first block.
// A return from 變形說明 instead restores the position the reader was showing
// when 變形原理 was pressed (a one-shot value from `nav.go`).
watch(
  () => [session.index, defaultFormId.value],
  () => window.scrollTo({ top: 0, behavior: 'auto' }),
)

function restoreScroll() {
  const top = session.rule?.readerRestore
  if (Number.isFinite(top)) {
    session.rule.readerRestore = null
    // Wait for the reader's long form list to mount before restoring, and
    // clamp to the document's real maximum height.
    nextTick(() => {
      const max = Math.max(0, (document.documentElement?.scrollHeight ?? 0) - window.innerHeight)
      window.scrollTo({ top: Math.min(top, max), behavior: 'auto' })
    })
    return
  }
  window.scrollTo({ top: 0, behavior: 'auto' })
}

// A word swapped before the screen mounted — a jump from 單詞目錄 — never fires
// that watch, and the page may still sit where the word list was left. The
// reader then opens on the top of its word.
onMounted(restoreScroll)

function canGo(direction) {
  return direction === 'next' ? canNext.value : canPrev.value
}

function rowWidth() {
  return rowEl.value?.clientWidth ?? 0
}

function endSlide() {
  clearTimeout(settleTimer)
  settleTimer = null
  if (rowAnimation) {
    rowAnimation.cancel()
    rowAnimation = null
  }
  sliding.value = false
}

// One settle move of the whole row: from where the finger left it (or from
// one item width away for a footer press) to rest. The command has already
// swapped the word, so the row carries the old word out and the new one in —
// the same pushed-in-from-the-edge slide the direct swap used to play.
function startSlide(fromPx) {
  endSlide()
  sliding.value = true
  rowAnimation = slideRow(rowEl.value, fromPx, () => {
    rowAnimation = null
    sliding.value = false
    clearTimeout(settleTimer)
    settleTimer = null
  })
  settleTimer = setTimeout(endSlide, SETTLE_FALLBACK_MS)
}

function sendMove(direction) {
  window.scrollTo({ top: 0, behavior: 'auto' })
  store.send(direction === 'next' ? 'dict.next' : 'dict.prev')
}

// One path for gestures and for the footer controls: swap the word at once
// under the settle move. A press while a move is settling drops that move
// first and runs the new one — movement is finished, never stacked.
function go(direction, releasedX = 0) {
  if (!direction || !canGo(direction) || paging.value) return
  dragX = 0
  paintRowOffset(rowEl.value, 0)
  if (prefersReducedMotion()) {
    // No motion to wait for: change the word at once.
    sendMove(direction)
    return
  }
  sendMove(direction)
  // Keep the same 24px seam throughout a turn: compensate for the width plus
  // gap restored by the direct swap, less the finger's completed travel.
  const pitch = rowWidth() + PAGING_GAP
  const from = direction === 'next' ? pitch + releasedX : releasedX - pitch
  startSlide(from)
}

// The spring back: a release below the threshold, or into a wall. Nothing
// committed, so the row simply settles to where it started.
function settleBack() {
  const from = dragX
  dragX = 0
  paintRowOffset(rowEl.value, 0)
  if (prefersReducedMotion() || from === 0) return
  startSlide(from)
}

onBeforeUnmount(() => {
  endSlide()
})

function onDown(event) {
  if (event.pointerType === 'mouse' && event.button !== 0) return
  if (paging.value) return
  // A word or sentence is tappable to play its audio. Read its target before
  // pointer capture can redirect later events: a tap plays, a drag still pages.
  // Pointer capture redirects pointerup/click to the reader body, so record
  // the tap target from pointerdown (the only event whose target is the
  // button). A rule link keeps its form id here; onUp uses it to open the
  // explanation even though the click never reaches the button.
  const targetEl = event.target instanceof Element ? event.target : null
  const audioEl = targetEl?.closest('[data-target]') ?? null
  const ruleEl = targetEl?.closest('[data-rule-form]') ?? null
  pointer = {
    x: event.clientX,
    y: event.clientY,
    axis: null,
    lastDx: 0,
    width: rowWidth(),
    ruleForm: ruleEl ? ruleEl.getAttribute('data-rule-form') : null,
    audio: audioEl
      ? {
          target: audioEl.getAttribute('data-target'),
          lesson: Number(audioEl.getAttribute('data-lesson')),
          text: audioEl.getAttribute('data-text') ?? '',
        }
      : null,
  }
  // Above 550px the page shows its background: text selection matters more than
  // swiping, so only the footer buttons page there and nothing is captured.
  if (swipeEnabled(window.innerWidth)) {
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }
}

function onMove(event) {
  if (!pointer) return
  const dx = event.clientX - pointer.x
  const dy = event.clientY - pointer.y
  if (!pointer.axis) {
    const axis = dragAxis(dx, dy)
    if (!axis) return
    pointer.axis = axis
    if (axis === 'x' && swipeEnabled(window.innerWidth)) held.value = true
  }
  if (!swipeEnabled(window.innerWidth)) return
  if (pointer.axis !== 'x') return
  pointer.lastDx = dx
  // Under reduced motion the drag stays invisible: the release still changes
  // the word directly, but nothing tracks the finger on the way there.
  if (!prefersReducedMotion()) {
    dragX = dragShift(dx, {
      canPrev: canPrev.value,
      canNext: canNext.value,
      width: pointer.width,
    })
    paintRowOffset(rowEl.value, dragX)
  }
}

function onUp() {
  if (!pointer) return
  const { axis, lastDx, audio, ruleForm } = pointer
  pointer = null
  held.value = false
  if (axis === null) {
    // A tap with no travel plays the word or sentence under the finger; a tap
    // on 變形原理 opens its rule. Pointer capture redirects the click to the
    // reader body, so the button's own @click cannot be the only path.
    if (ruleForm) openRule(ruleForm)
    else if (audio) store.send('audio.play', audio)
    return
  }
  if (!swipeEnabled(window.innerWidth)) return
  if (axis !== 'x') return
  // The finger travel names the direction. A wall — the first word backward,
  // the last word forward — names nothing at any distance.
  const direction = dragDirection(lastDx, {
    canPrev: canPrev.value,
    canNext: canNext.value,
  })
  if (direction) {
    go(direction, dragX)
    return
  }
  settleBack()
}

function onLeave() {
  pointer = null
  held.value = false
}

// A click on 變形原理 that arrives at the reader body (pointer capture moved
// it there) still has its original pointerdown record. Guard against a second
// dispatch from the button's own @click, which only fires when capture is off.
function onRuleClick(event) {
  const el = event.target instanceof Element ? event.target.closest('[data-rule-form]') : null
  if (!el || pointer?.ruleForm) return
  openRule(el.getAttribute('data-rule-form'))
}

function back() {
  store.send('nav.go', { screen: 'picker' })
}

function openSettings() {
  store.send('nav.go', { screen: 'settings' })
}

function openToc() {
  store.send('nav.go', { screen: 'toc' })
}

// 變形原理: open 變形說明 for this exact pair (從 = 預設顯示形式, 到 = the
// pressed form) with the current word preselected as 例如. The scroll position
// is passed to the command so returning lands on the same block.
function openRule(formId) {
  store.send('rule.openFromReader', { to: formId, scrollTop: window.scrollY })
}
</script>

<template>
  <section class="reader">
    <header class="bar bar--sticky">
      <button class="icon-button" type="button" aria-label="返回" @click="back"><ArrowLeft :size="22" aria-hidden="true" /></button>
      <h1 class="bar-title">字典</h1>
      <button class="icon-button" type="button" aria-label="單詞目錄" @click="openToc"><List :size="22" aria-hidden="true" /></button>
      <button class="icon-button" type="button" aria-label="設定" @click="openSettings"><SettingsIcon :size="22" aria-hidden="true" /></button>
    </header>

    <div
      v-if="item"
      class="reader-body"
      @pointerdown="onDown"
      @pointermove="onMove"
      @pointerup="onUp"
      @pointercancel="onUp"
      @pointerleave="onLeave"
      @click.capture="onRuleClick"
    >
      <div
        ref="rowEl"
        class="reader-window"
        :class="{ 'reader-window--paging': paging }"
        style="transform: translateX(0px)"
      >
        <article
          v-for="entry in slots"
          :key="entry.key"
          class="reader-page"
          :class="{ 'reader-page--current': entry.current }"
          :aria-hidden="entry.current ? undefined : 'true'"
          :data-at="entry.at"
          :style="{ transform: `translateX(calc(${entry.offset}% + ${entry.gap}px))` }"
        >
          <template v-if="entry.forms.length">
            <WordWhiteboard
              v-if="entry.drawing"
              :drawing="entry.drawing"
              :active="entry.current"
              :replay-seq="entry.current ? session.drawing.replay : 0"
            />
            <section
              v-for="form in entry.forms"
              :key="form.id"
              class="form-block"
              :class="{ 'form-block--default': form.isDefault }"
              :data-form="form.id"
              :aria-current="form.isDefault ? 'true' : undefined"
            >
              <div class="form-head">
                <h2 class="form-name">{{ form.name }}</h2>
                <button
                  v-if="form.id !== defaultFormId"
                  class="form-rule-link"
                  type="button"
                  :aria-label="`${form.name} 變形原理`"
                  :data-rule-form="form.id"
                  @click.stop="openRule(form.id)"
                >變形原理</button>
                <CopyLink v-else />
              </div>
              <button
                class="word audio-tap"
                :class="[stateClass(form.wordAudio.target), { 'word--error': form.errorUsage }]"
                type="button"
                :data-target="form.wordAudio.target"
                :data-lesson="form.wordAudio.lesson"
                :data-text="form.wordAudio.text"
              >
                <RubyWord
                  :text="form.data.vol"
                  :reading="form.data.japanese"
                  :show-reading="showReading"
                  :error="form.errorUsage"
                />
              </button>
              <p class="gloss">{{ form.data.chinese }}</p>
              <div v-if="form.isFirst" class="tags">
                <span class="tag">{{ groupLabel(form.data.group) }}</span>
                <span class="tag">第{{ entry.lesson }}課</span>
              </div>

              <!-- The form's own note sits above the example sentences, laid
                   out like a sentence but marked with its own colour. -->
              <p v-if="form.note" class="note-line">{{ form.note }}</p>

              <div v-if="form.data.sentence?.length" class="block">
                <h3 class="block-title">例句：</h3>
                <div
                  v-for="(sentence, at) in form.data.sentence"
                  :key="at"
                  class="sentence"
                >
                  <button
                    class="sentence-ja audio-tap"
                    :class="stateClass(form.sentenceAudio[at].target)"
                    type="button"
                    lang="ja"
                    :data-target="form.sentenceAudio[at].target"
                    :data-lesson="form.sentenceAudio[at].lesson"
                    :data-text="form.sentenceAudio[at].text"
                  ><span
                    v-for="(part, index) in sentenceParts(sentence, form.data.vol)"
                    :key="index"
                    :class="{ 'sentence-hit': part.highlight }"
                  >{{ part.text }}</span></button>
                  <p class="sentence-zh">{{ sentence.chinese }}</p>
                  <p v-if="sentence.note" class="note-line">{{ sentence.note }}</p>
                </div>
              </div>
            </section>
          </template>
        </article>
      </div>
    </div>

    <footer class="reader-controls">
      <button
        class="button ghost controls-button"
        type="button"
        :disabled="!canPrev || paging"
        @click="go('prev')"
      >
        <ChevronLeft :size="18" aria-hidden="true" />
        <span>上一個</span>
      </button>
      <button
        class="button ghost controls-button"
        type="button"
        :disabled="!canNext || paging"
        @click="go('next')"
      >
        <span>下一個</span>
        <ChevronRight :size="18" aria-hidden="true" />
      </button>
    </footer>

    <transition name="toast">
      <div v-if="session.audio.hint" class="toast" role="status">{{ session.audio.hint }}</div>
    </transition>
  </section>
</template>

<style scoped>
.reader {
  display: flex;
  flex-direction: column;
  min-height: 100%;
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

.reader-body {
  flex: 1;
  overflow: hidden;
  touch-action: pan-y;
  padding: 4px 0 8px;
  /* The gesture surface reaches the column's true edge while paging, so a
     word slides to the edge instead of stopping at the side padding. */
  margin-left: calc(-1 * var(--page-gutter));
  margin-right: calc(-1 * var(--page-gutter));
}

/* The paging window: one slot per mounted word, pushed sideways by the slot's
   own offset so the 3rd slot always sits where the current word belongs. The
   window is the strip the finger drags — its own transform carries the whole
   row 1:1 while held and the settle move after release. */
.reader-window {
  position: relative;
  width: calc(100% - 2 * var(--page-gutter));
  margin: 0 auto;
  min-height: 100%;
  will-change: transform;
}

/* Where gesture paging is on, a drag must page rather than select text.
   Above 550px text selection stays available (see the swipe gate in the view). */
@media (max-width: 550px) {
  .reader-body {
    user-select: none;
    -webkit-user-select: none;
  }
}

/* Only the current page contributes to document flow; neighbours are taken
   out of flow so they never add scroll height or capture taps, and the window
   clips them so nothing shows past the column edge. */
.reader-page {
  will-change: transform;
}

.reader-page:not(.reader-page--current) {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  pointer-events: none;
  visibility: hidden;
}

.reader-page--current {
  position: relative;
  pointer-events: auto;
  visibility: visible;
}

/* While the row is under the finger or settling, the neighbours peek in at
   the edges: the drag is real, so what is behind it is really there. */
.reader-window--paging .reader-page:not(.reader-page--current) {
  visibility: visible;
  /* A revealed neighbour is a real page, hit-testable like the card faces. */
  pointer-events: auto;
}

@media (prefers-reduced-motion: reduce) {
  .reader-window {
    will-change: auto;
  }
}

/* Every form block shares one format: no tinted panel, no accent border, the
   same padding and a hairline separator. The default form is simply first. */
.form-block {
  padding: 16px 0 8px;
  border-top: 1px solid var(--line);
  background: none;
}

.form-block:first-of-type {
  border-top: 0;
  padding-top: 4px;
}

/* The form name and its 變形原理 link share one row. The link uses the same
   type as the label, but is a button: hovering on a fine pointer paints the
   settings-button grey behind it. */
.form-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  margin: 0 0 6px;
}

.form-name {
  margin: 0;
  font-size: 0.82rem;
  font-weight: 600;
  letter-spacing: 0.14em;
  color: var(--ink-soft);
}

.form-rule-link {
  flex: 0 0 auto;
  padding: 2px 6px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--ink-soft);
  font: inherit;
  font-size: 0.82rem;
  font-weight: 600;
  letter-spacing: 0.14em;
  cursor: pointer;
  transition: background-color 140ms ease;
}

@media (hover: hover) and (pointer: fine) {
  .form-rule-link:hover {
    background: var(--tint);
  }
}

@media (prefers-reduced-motion: reduce) {
  .form-rule-link {
    transition: none;
  }
}

/* A word or Japanese sentence is a tap target for its audio. The tint uses the
   same grey as the settings icon-button hover. */
.audio-tap {
  font-family: inherit;
  color: inherit;
  background: transparent;
  border: 0;
  border-radius: 8px;
  cursor: pointer;
  transition: background-color 300ms ease;
}

.word {
  display: block;
  width: fit-content;
  max-width: 100%;
  margin: 2px auto 0;
  padding: 4px 12px;
  font-size: 2rem;
  font-weight: 600;
  text-align: center;
}

/* A form flagged error_usage is kept for conjugation practice only: its word
   is coloured with the error colour and struck through twice, both drawn
   inside RubyWord (the `error` prop); `.word--error` remains as the locator
   the tests and the view share. */

.gloss {
  margin: 8px 0 10px;
  font-size: 1rem;
  color: var(--ink-soft);
  text-align: center;
}

.tags {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  justify-content: center;
}

.tag {
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid var(--line);
  font-size: 0.78rem;
  color: var(--ink-soft);
  letter-spacing: 0.06em;
}

.block {
  margin-top: 14px;
}

.block-title {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--ink-soft);
  letter-spacing: 0.14em;
  margin: 0 0 8px;
}

.sentence {
  margin-bottom: 10px;
}

.sentence-ja {
  display: block;
  width: fit-content;
  max-width: 100%;
  margin: 0;
  padding: 2px 8px;
  font-size: 0.98rem;
  line-height: 1.65;
  text-align: left;
}

/* The word under study, marked where it appears in the example sentence. */
.sentence-hit {
  color: var(--highlight);
  font-weight: 600;
}

.sentence-zh {
  margin: 2px 0 0;
  padding-left: 8px;
  font-size: 0.84rem;
  color: var(--ink-soft);
}

/* Hover shows on a mouse pointer only, so a touch does not leave a stuck tint.
   Playback holds the same grey; download pulses it. The background-color
   transition fades the tint back out when the state is removed. */
@media (hover: hover) and (pointer: fine) {
  .audio-tap:hover {
    background: var(--tint);
  }
}

.audio-tap--playing {
  background: var(--tint);
}

.audio-tap--downloading {
  animation: audio-pulse 1s ease-in-out infinite;
}

@keyframes audio-pulse {
  0%,
  100% {
    background: transparent;
  }
  50% {
    background: var(--tint);
  }
}

@media (prefers-reduced-motion: reduce) {
  .audio-tap {
    transition: none;
  }
  .audio-tap--downloading {
    animation: none;
    background: var(--tint);
  }
}

/* A note is laid out like the example sentences — same reading edge, not
   centred — and marked by its own colour. */
.note-line {
  margin: 6px 0 0;
  font-size: 0.92rem;
  line-height: 1.65;
  color: var(--note);
}

.reader-controls {
/* The fade band lives entirely above the controls: solid column colour behind
   the buttons, transparency only in the top padding. No hairline underline. */

  position: sticky;
  bottom: 0;
  z-index: 2;
  display: flex;
  gap: 12px;
  margin-top: 12px;
  padding: 28px 0 max(10px, env(safe-area-inset-bottom));
  background: linear-gradient(
    to top,
    var(--column) 0,
    var(--column) calc(100% - 28px),
    transparent 100%
  );
}

/* Tall enough to stay clear of the window edge, with the footer's own 20px
   of column padding below it. */
.reader-controls .controls-button {
  min-height: 50px;
}

.controls-button {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}

.toast {
  position: fixed;
  top: 18px;
  left: 50%;
  transform: translateX(-50%);
  padding: 10px 20px;
  border-radius: 999px;
  background: var(--tooltip);
  color: var(--tooltip-ink);
  font-size: 0.95rem;
  letter-spacing: 0.08em;
  box-shadow: var(--shadow-pop);
  z-index: 30;
}

.toast-enter-active,
.toast-leave-active {
  transition: transform 220ms ease, opacity 220ms ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translate(-50%, -64px);
}
</style>
