// Viewport visibility observer adapter for lazy-starting Rough.js animations
// when a whiteboard sits further down a scrollable page (e.g. 變形說明 → 例如).

export function observeElementVisible(el, onChange, { threshold = 0.15 } = {}) {
  if (!el || typeof onChange !== 'function') return () => {}
  if (typeof IntersectionObserver !== 'function') {
    onChange(true)
    return () => {}
  }
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        onChange(Boolean(entry.isIntersecting))
      }
    },
    { threshold },
  )
  observer.observe(el)
  return () => observer.disconnect()
}
