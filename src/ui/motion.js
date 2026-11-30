// Motion preference helper. Behaviour (not just CSS) uses this: under reduce,
// swipes change the item without following the gesture.
export function prefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

// One paging settle as a single decelerating move of the whole row: from the
// given offset (where the finger left the row, or one item width away for a
// footer press) to rest. The Web Animations API runs it imperatively, so a
// press during a running settle drops that move and starts the next one with
// no class to restart and no frame to wait.
export const SETTLE_MS = 190
export const SETTLE_EASE = 'cubic-bezier(0.4, 0.3, 0.5, 1)'

export function slideRow(row, fromPx, onfinish) {
  const animation = row.animate(
    [
      { transform: `translateX(${fromPx}px)` },
      { transform: 'translateX(0px)' },
    ],
    { duration: SETTLE_MS, easing: SETTLE_EASE },
  )
  animation.onfinish = () => {
    animation.onfinish = null
    onfinish?.()
  }
  return animation
}

// Post-transition scroll glide used when jumping from the dictionary reader's
// 變形原理 into 變形說明 → 例如: waits past the 220ms screen fade-in, then
// smoothly scrolls to the target so the motion and whiteboard reveal are seen.
export const SCROLL_JUMP_DELAY_MS = 240
export const SCROLL_JUMP_DURATION_MS = 600

export function easeInOutCubic(t) {
  const x = Math.max(0, Math.min(1, t))
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2
}

export function smoothScrollTo(
  getTarget,
  {
    delayMs = 0,
    durationMs = SCROLL_JUMP_DURATION_MS,
    reducedMotion = prefersReducedMotion(),
    win = typeof window !== 'undefined' ? window : null,
    raf = typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function'
      ? window.requestAnimationFrame.bind(window)
      : null,
    caf = typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function'
      ? window.cancelAnimationFrame.bind(window)
      : null,
    setTimer = (fn, ms) => setTimeout(fn, ms),
    clearTimer = (id) => clearTimeout(id),
    onDone = null,
  } = {},
) {
  if (!win) return () => {}

  const resolveTarget = () => (typeof getTarget === 'function' ? getTarget() : getTarget)

  if (reducedMotion || !raf || durationMs <= 0) {
    const target = resolveTarget()
    if (Number.isFinite(target)) {
      win.scrollTo({ top: target, behavior: 'auto' })
    }
    onDone?.()
    return () => {}
  }

  let cancelled = false
  let timerId = null
  let rafId = null
  const interruptEvents = ['wheel', 'touchstart', 'pointerdown', 'keydown']

  function detachInterrupts() {
    if (typeof win.removeEventListener !== 'function') return
    for (const name of interruptEvents) {
      win.removeEventListener(name, onInterrupt)
    }
  }

  function cancel() {
    if (cancelled) return
    cancelled = true
    if (timerId !== null) {
      clearTimer(timerId)
      timerId = null
    }
    if (rafId !== null) {
      caf?.(rafId)
      rafId = null
    }
    detachInterrupts()
  }

  function onInterrupt() {
    cancel()
  }

  if (typeof win.addEventListener === 'function') {
    for (const name of interruptEvents) {
      win.addEventListener(name, onInterrupt, { passive: true })
    }
  }

  function beginGlide() {
    if (cancelled) return
    const target = resolveTarget()
    if (!Number.isFinite(target)) {
      cancel()
      onDone?.()
      return
    }
    const startY = win.scrollY ?? 0
    const delta = target - startY
    if (Math.abs(delta) < 1) {
      win.scrollTo({ top: target, behavior: 'auto' })
      detachInterrupts()
      cancelled = true
      onDone?.()
      return
    }

    let startedAt = null
    function step(timestamp) {
      if (cancelled) return
      if (startedAt === null) startedAt = timestamp
      const elapsed = Math.max(0, timestamp - startedAt)
      const progress = Math.min(1, elapsed / durationMs)
      const y = progress >= 1 ? target : startY + delta * easeInOutCubic(progress)
      win.scrollTo({ top: y, behavior: 'auto' })
      if (progress >= 1) {
        rafId = null
        detachInterrupts()
        cancelled = true
        onDone?.()
        return
      }
      rafId = raf(step)
    }

    rafId = raf(step)
  }

  if (delayMs > 0) {
    timerId = setTimer(() => {
      timerId = null
      beginGlide()
    }, delayMs)
  } else {
    beginGlide()
  }

  return cancel
}
