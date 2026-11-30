<script setup>
import { computed, inject, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RotateCcw } from 'lucide-vue-next'
import { normalizeCanvas } from '../study/whiteboard.js'
import { createWhiteboardPlayer } from '../ui/whiteboard-player.js'
import { observeElementVisible } from '../ui/whiteboard-visibility.js'
import { prefersReducedMotion } from '../ui/motion.js'

const props = defineProps({
  drawing: { type: Object, required: true },
  active: { type: Boolean, default: false },
  replaySeq: { type: Number, default: 0 },
  replayCommand: { type: String, default: 'drawing.replay' },
  ariaLabel: { type: String, default: '' },
  playOnVisible: { type: Boolean, default: false },
  frameless: { type: Boolean, default: false },
  showReplay: { type: Boolean, default: true },
})

const store = inject('store')
const rootEl = ref(null)
const svgEl = ref(null)
let player = null
let isVisible = !props.playOnVisible
let pendingPlay = false
let disconnectVisibility = null

const canvas = computed(() => normalizeCanvas(props.drawing))
const viewBox = computed(() => `0 0 ${canvas.value.width} ${canvas.value.height}`)
const boardLabel = computed(() => {
  if (props.ariaLabel) return props.ariaLabel
  if (props.drawing?.label) return props.drawing.label
  const word = props.drawing?.word ?? ''
  const meaning = props.drawing?.meaning ?? ''
  return meaning ? `${word} 記憶圖解：${meaning}` : `${word} 記憶圖解`
})

function draw({ force = false } = {}) {
  if (!player || !props.drawing) return
  if (prefersReducedMotion()) {
    pendingPlay = false
    player.play(props.drawing, { animate: false })
    return
  }
  if (!props.active) {
    pendingPlay = false
    player.play(props.drawing, { animate: false })
    return
  }
  if (!force && props.playOnVisible && !isVisible) {
    player.clear()
    pendingPlay = true
    return
  }
  pendingPlay = false
  player.play(props.drawing, { animate: true })
}

function replay() {
  store.send(props.replayCommand, {})
}

onMounted(() => {
  if (!svgEl.value) return
  player = createWhiteboardPlayer(svgEl.value)
  if (props.playOnVisible && rootEl.value) {
    disconnectVisibility = observeElementVisible(rootEl.value, (visible) => {
      isVisible = visible
      if (visible && pendingPlay) draw({ force: true })
    })
  }
  draw()
})

watch(
  () => [props.drawing, props.active],
  () => draw(),
)

watch(
  () => props.replaySeq,
  () => draw({ force: true }),
)

onBeforeUnmount(() => {
  disconnectVisibility?.()
  disconnectVisibility = null
  player?.clear()
  player = null
})
</script>

<template>
  <div ref="rootEl" class="whiteboard" :class="{ 'whiteboard--frameless': frameless }">
    <svg
      ref="svgEl"
      class="whiteboard-svg"
      :viewBox="viewBox"
      role="img"
      :aria-label="boardLabel"
    ></svg>
    <button
      v-if="active && showReplay"
      class="whiteboard-replay"
      type="button"
      aria-label="重播"
      @pointerdown.stop
      @click.stop="replay"
    >
      <RotateCcw :size="16" aria-hidden="true" />
    </button>
  </div>
</template>

<style scoped>
.whiteboard {
  position: relative;
  width: 100%;
  aspect-ratio: 4 / 3;
  margin: 4px 0 12px;
  border-radius: 16px;
  border: 1.5px solid var(--wb-border);
  background-color: var(--wb-bg);
  background-image: radial-gradient(var(--wb-dot) 1px, transparent 1px);
  background-size: 20px 20px;
  box-shadow: var(--wb-shadow);
  overflow: hidden;
}

.whiteboard--frameless {
  border: 0;
  border-radius: 0;
  background: transparent;
  background-image: none;
  box-shadow: none;
  margin: 0;
}

.whiteboard-svg {
  display: block;
  width: 100%;
  height: 100%;
}

.whiteboard-replay {
  position: absolute;
  right: 10px;
  bottom: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 1px solid var(--wb-btn-border);
  border-radius: 999px;
  background: var(--wb-btn-bg);
  color: var(--wb-btn-ink);
  cursor: pointer;
  transition: background-color 160ms ease, transform 140ms ease;
}

@media (hover: hover) and (pointer: fine) {
  .whiteboard-replay:hover {
    background: var(--wb-btn-hover);
  }
}

.whiteboard-replay:active {
  transform: scale(0.95);
}

:deep(.wb-text) {
  font-weight: 600;
  opacity: 0;
  transition: opacity 350ms ease;
  user-select: none;
}

:deep(.wb-text.wb-text--visible) {
  opacity: 1;
}

@media (prefers-reduced-motion: reduce) {
  .whiteboard-replay,
  :deep(.wb-text) {
    transition: none;
  }
}
</style>
