import { describe, expect, it, vi } from 'vitest'
import { easeInOutCubic, smoothScrollTo } from './motion.js'

function createFakeWin(initialScrollY = 0) {
  const listeners = new Map()
  const scrollCalls = []
  return {
    scrollY: initialScrollY,
    scrollCalls,
    listeners,
    scrollTo({ top, behavior }) {
      this.scrollY = top
      scrollCalls.push({ top, behavior })
    },
    addEventListener(name, fn) {
      if (!listeners.has(name)) listeners.set(name, new Set())
      listeners.get(name).add(fn)
    },
    removeEventListener(name, fn) {
      listeners.get(name)?.delete(fn)
    },
    emit(name) {
      for (const fn of [...(listeners.get(name) ?? [])]) fn({ type: name })
    },
    listenerCount() {
      let count = 0
      for (const set of listeners.values()) count += set.size
      return count
    },
  }
}

describe('easeInOutCubic', () => {
  it('hits boundary values and clamps outside [0, 1]', () => {
    expect(easeInOutCubic(-0.5)).toBe(0)
    expect(easeInOutCubic(0)).toBe(0)
    expect(easeInOutCubic(0.5)).toBe(0.5)
    expect(easeInOutCubic(1)).toBe(1)
    expect(easeInOutCubic(1.5)).toBe(1)
  })

  it('increases strictly monotonically across [0, 1]', () => {
    let prev = -1
    for (let i = 0; i <= 20; i += 1) {
      const value = easeInOutCubic(i / 20)
      expect(value).toBeGreaterThan(prev)
      prev = value
    }
  })
})

describe('smoothScrollTo', () => {
  it('waits delayMs, steps across raf frames, reaches target, calls onDone, and detaches listeners', () => {
    const win = createFakeWin(0)
    const timers = new Map()
    let nextTimerId = 1
    const rafCallbacks = new Map()
    let nextRafId = 1
    const onDone = vi.fn()

    smoothScrollTo(() => 600, {
      delayMs: 240,
      durationMs: 600,
      reducedMotion: false,
      win,
      setTimer(fn, ms) {
        const id = nextTimerId++
        timers.set(id, { fn, ms })
        return id
      },
      clearTimer(id) {
        timers.delete(id)
      },
      raf(fn) {
        const id = nextRafId++
        rafCallbacks.set(id, fn)
        return id
      },
      caf(id) {
        rafCallbacks.delete(id)
      },
      onDone,
    })

    // Before the delay timer fires, nothing has scrolled and no rAF is scheduled.
    expect(win.scrollCalls).toEqual([])
    expect(rafCallbacks.size).toBe(0)
    expect(timers.size).toBe(1)
    expect(win.listenerCount()).toBe(4)

    // Fire the delay timer.
    const [timerEntry] = [...timers.values()]
    expect(timerEntry.ms).toBe(240)
    timers.clear()
    timerEntry.fn()

    expect(rafCallbacks.size).toBe(1)

    const flushFrame = (timestamp) => {
      const entries = [...rafCallbacks.entries()]
      rafCallbacks.clear()
      for (const [, cb] of entries) cb(timestamp)
    }

    flushFrame(1000)
    expect(win.scrollY).toBe(0)

    flushFrame(1300)
    expect(win.scrollY).toBeCloseTo(300, 5)

    flushFrame(1600)
    expect(win.scrollY).toBe(600)
    expect(win.scrollCalls.every((c) => c.behavior === 'auto')).toBe(true)
    expect(rafCallbacks.size).toBe(0)
    expect(onDone).toHaveBeenCalledTimes(1)
    expect(win.listenerCount()).toBe(0)
  })

  it('jumps immediately under reducedMotion without waiting or scheduling raf', () => {
    const win = createFakeWin(0)
    const setTimer = vi.fn()
    const raf = vi.fn()
    const onDone = vi.fn()

    smoothScrollTo(480, {
      delayMs: 240,
      durationMs: 600,
      reducedMotion: true,
      win,
      setTimer,
      raf,
      onDone,
    })

    expect(setTimer).not.toHaveBeenCalled()
    expect(raf).not.toHaveBeenCalled()
    expect(win.scrollCalls).toEqual([{ top: 480, behavior: 'auto' }])
    expect(win.scrollY).toBe(480)
    expect(onDone).toHaveBeenCalledTimes(1)
    expect(win.listenerCount()).toBe(0)
  })

  it('cancel() stops a pending delay timer before glide begins', () => {
    const win = createFakeWin(0)
    const cleared = []
    const raf = vi.fn()
    const onDone = vi.fn()

    const cancel = smoothScrollTo(500, {
      delayMs: 240,
      durationMs: 600,
      reducedMotion: false,
      win,
      setTimer: () => 42,
      clearTimer: (id) => cleared.push(id),
      raf,
      onDone,
    })

    cancel()

    expect(cleared).toEqual([42])
    expect(raf).not.toHaveBeenCalled()
    expect(win.scrollCalls).toEqual([])
    expect(onDone).not.toHaveBeenCalled()
    expect(win.listenerCount()).toBe(0)
  })

  it('cancel() stops an in-flight raf loop mid-scroll and detaches listeners', () => {
    const win = createFakeWin(0)
    const rafCallbacks = new Map()
    let nextRafId = 1
    const cancelledRafs = []
    const onDone = vi.fn()

    const cancel = smoothScrollTo(800, {
      delayMs: 0,
      durationMs: 600,
      reducedMotion: false,
      win,
      raf(fn) {
        const id = nextRafId++
        rafCallbacks.set(id, fn)
        return id
      },
      caf(id) {
        cancelledRafs.push(id)
        rafCallbacks.delete(id)
      },
      onDone,
    })

    const [firstId, firstCb] = [...rafCallbacks.entries()][0]
    rafCallbacks.delete(firstId)
    firstCb(100)

    const [secondId, secondCb] = [...rafCallbacks.entries()][0]
    rafCallbacks.delete(secondId)
    secondCb(400)
    expect(win.scrollY).toBeCloseTo(400, 5)

    const [thirdId] = [...rafCallbacks.keys()]
    cancel()

    expect(cancelledRafs).toEqual([thirdId])
    expect(rafCallbacks.size).toBe(0)
    expect(win.listenerCount()).toBe(0)
    expect(onDone).not.toHaveBeenCalled()
  })

  it.each(['wheel', 'touchstart', 'pointerdown', 'keydown'])(
    'cancels scroll and detaches listeners on %s interaction',
    (eventName) => {
      const win = createFakeWin(0)
      const rafCallbacks = new Map()
      let nextRafId = 1
      const cancelledRafs = []
      const onDone = vi.fn()

      smoothScrollTo(900, {
        delayMs: 0,
        durationMs: 600,
        reducedMotion: false,
        win,
        raf(fn) {
          const id = nextRafId++
          rafCallbacks.set(id, fn)
          return id
        },
        caf(id) {
          cancelledRafs.push(id)
          rafCallbacks.delete(id)
        },
        onDone,
      })

      expect(win.listenerCount()).toBe(4)
      win.emit(eventName)

      expect(cancelledRafs).toEqual([1])
      expect(rafCallbacks.size).toBe(0)
      expect(win.listenerCount()).toBe(0)
      expect(onDone).not.toHaveBeenCalled()
    },
  )
})
