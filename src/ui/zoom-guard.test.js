import { describe, expect, it, vi } from 'vitest'
import {
  MOBILE_MEDIA_QUERY,
  createZoomGuard,
  detectMobile,
  isMobileDevice,
} from './zoom-guard.js'

function createMockDom() {
  const listeners = new Map()
  const doc = {
    addEventListener: vi.fn((type, listener, options) => {
      if (!listeners.has(type)) listeners.set(type, new Set())
      listeners.get(type).add({ listener, options })
    }),
    removeEventListener: vi.fn((type, listener) => {
      const entries = listeners.get(type)
      if (!entries) return
      for (const entry of entries) {
        if (entry.listener === listener) {
          entries.delete(entry)
        }
      }
    }),
  }
  const dispatch = (type, event) => {
    for (const entry of listeners.get(type) ?? []) {
      entry.listener(event)
    }
  }
  return { doc, listeners, dispatch }
}

describe('isMobileDevice & detectMobile', () => {
  it('identifies mobile devices via UA, userAgentData, or coarse hover:none', () => {
    expect(
      isMobileDevice({
        userAgent:
          'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15',
      }),
    ).toBe(true)
    expect(
      isMobileDevice({
        userAgent:
          'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Mobile Safari/537.36',
      }),
    ).toBe(true)
    expect(isMobileDevice({ userAgentDataMobile: true })).toBe(true)
    expect(isMobileDevice({ coarseHoverNone: true })).toBe(true)
    expect(
      isMobileDevice({
        coarseHoverNone: false,
        userAgentDataMobile: false,
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
      }),
    ).toBe(false)
    expect(detectMobile(undefined)).toBe(false)
  })

  it('reads MOBILE_MEDIA_QUERY from window.matchMedia', () => {
    const view = {
      matchMedia: vi.fn((query) => {
        expect(query).toBe(MOBILE_MEDIA_QUERY)
        return { matches: true }
      }),
      navigator: { userAgent: 'Mozilla/5.0' },
    }
    expect(detectMobile(view)).toBe(true)
  })
})

describe('createZoomGuard', () => {
  it('attaches non-passive listeners idempotently and detaches cleanly', () => {
    const { doc, listeners } = createMockDom()
    const guard = createZoomGuard({
      document: doc,
      view: { matchMedia: () => ({ matches: true }), navigator: { userAgent: 'iPhone' } },
    })

    guard.attach()
    guard.attach()
    expect(doc.addEventListener).toHaveBeenCalledTimes(3)
    for (const type of ['gesturestart', 'gesturechange', 'touchmove']) {
      const entries = [...listeners.get(type)]
      expect(entries).toHaveLength(1)
      expect(entries[0].options).toEqual({ passive: false })
    }

    guard.detach()
    guard.detach()
    expect(doc.removeEventListener).toHaveBeenCalledTimes(3)
    for (const type of ['gesturestart', 'gesturechange', 'touchmove']) {
      expect(listeners.get(type).size).toBe(0)
    }
  })

  it('blocks WebKit gestures and multi-touch moves on mobile while allowing 1-finger and non-cancelable moves', () => {
    const { doc, dispatch } = createMockDom()
    const guard = createZoomGuard({
      document: doc,
      view: { matchMedia: () => ({ matches: true }), navigator: { userAgent: 'iPhone' } },
    })
    guard.attach()

    const gestureStart = { cancelable: true, preventDefault: vi.fn() }
    dispatch('gesturestart', gestureStart)
    expect(gestureStart.preventDefault).toHaveBeenCalledOnce()

    const gestureChange = { cancelable: true, preventDefault: vi.fn() }
    dispatch('gesturechange', gestureChange)
    expect(gestureChange.preventDefault).toHaveBeenCalledOnce()

    const twoFinger = { cancelable: true, touches: { length: 2 }, preventDefault: vi.fn() }
    dispatch('touchmove', twoFinger)
    expect(twoFinger.preventDefault).toHaveBeenCalledOnce()

    const oneFinger = { cancelable: true, touches: { length: 1 }, preventDefault: vi.fn() }
    dispatch('touchmove', oneFinger)
    expect(oneFinger.preventDefault).not.toHaveBeenCalled()

    const nonCancelable = { cancelable: false, touches: { length: 2 }, preventDefault: vi.fn() }
    dispatch('touchmove', nonCancelable)
    expect(nonCancelable.preventDefault).not.toHaveBeenCalled()

    guard.detach()
  })

  it('does not prevent gesture or multi-touch events on desktop', () => {
    const { doc, dispatch } = createMockDom()
    const guard = createZoomGuard({
      document: doc,
      view: {
        matchMedia: () => ({ matches: false }),
        navigator: { userAgent: 'Mozilla/5.0 (X11; Linux x86_64)' },
      },
    })
    guard.attach()

    const gestureStart = { cancelable: true, preventDefault: vi.fn() }
    dispatch('gesturestart', gestureStart)
    expect(gestureStart.preventDefault).not.toHaveBeenCalled()

    const twoFinger = { cancelable: true, touches: { length: 2 }, preventDefault: vi.fn() }
    dispatch('touchmove', twoFinger)
    expect(twoFinger.preventDefault).not.toHaveBeenCalled()

    guard.detach()
  })
})
