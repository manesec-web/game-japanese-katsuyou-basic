// Rough.js whiteboard DOM player. Renders 400x300 step sequences onto an SVG
// element using CSS-variable palette tokens so light/dark theme switches apply
// automatically without redrawing.
import rough from 'roughjs'
import { computeArrowHead, mapBoardColor } from '../study/whiteboard.js'

const SVG_NS = 'http://www.w3.org/2000/svg'
const STEP_DELAY_MS = 380
const STROKE_DURATION_MS = 420

export function createWhiteboardPlayer(svgEl) {
  const rc = rough.svg(svgEl)
  let timers = []

  function clear() {
    timers.forEach((id) => clearTimeout(id))
    timers = []
    while (svgEl.firstChild) {
      svgEl.removeChild(svgEl.firstChild)
    }
  }

  function animateNode(node, strokeDurationMs = STROKE_DURATION_MS) {
    const paths = node.querySelectorAll ? node.querySelectorAll('path') : []
    paths.forEach((p) => {
      if (typeof p.getTotalLength !== 'function') return
      const len = p.getTotalLength()
      p.style.strokeDasharray = String(len)
      p.style.strokeDashoffset = String(len)
      p.getBoundingClientRect()
      p.style.transition = `stroke-dashoffset ${strokeDurationMs}ms ease-out`
      p.style.strokeDashoffset = '0'
    })
  }

  function renderStep(step, animate, strokeDurationMs = STROKE_DURATION_MS) {
    const opts = {
      stroke: mapBoardColor(step.color, 'var(--wb-ink)'),
      strokeWidth: step.strokeWidth || 2.2,
      roughness: 1.4,
      bowing: 1.2,
      ...(step.fill
        ? {
            fill: mapBoardColor(step.fill, 'none'),
            fillStyle: 'hachure',
            fillWeight: 1.2,
            hachureGap: 5,
          }
        : {}),
    }

    let node = null

    switch (step.type) {
      case 'line':
        node = rc.line(step.x1, step.y1, step.x2, step.y2, opts)
        break

      case 'rect':
        node = rc.rectangle(step.x, step.y, step.w, step.h, opts)
        break

      case 'circle':
        node = rc.circle(step.cx, step.cy, step.d, opts)
        break

      case 'curve':
        if (Array.isArray(step.points) && step.points.length >= 2) {
          node = rc.curve(step.points, opts)
        }
        break

      case 'arrow': {
        const g = document.createElementNS(SVG_NS, 'g')
        g.appendChild(rc.line(step.x1, step.y1, step.x2, step.y2, opts))
        for (const seg of computeArrowHead(step.x1, step.y1, step.x2, step.y2)) {
          g.appendChild(rc.line(seg.x1, seg.y1, seg.x2, seg.y2, opts))
        }
        node = g
        break
      }

      case 'text': {
        const textEl = document.createElementNS(SVG_NS, 'text')
        textEl.setAttribute('x', String(step.x))
        textEl.setAttribute('y', String(step.y))
        textEl.setAttribute('text-anchor', 'middle')
        textEl.setAttribute('dominant-baseline', 'middle')
        textEl.setAttribute('fill', mapBoardColor(step.color, 'var(--wb-ink)'))
        textEl.setAttribute('font-size', String(step.size || 16))
        textEl.classList.add('wb-text')
        textEl.textContent = step.text
        svgEl.appendChild(textEl)
        if (animate) {
          requestAnimationFrame(() => textEl.classList.add('wb-text--visible'))
        } else {
          textEl.classList.add('wb-text--visible')
        }
        return
      }
    }

    if (node) {
      svgEl.appendChild(node)
      if (animate) animateNode(node, strokeDurationMs)
    }
  }

  function play(drawing, { animate = true } = {}) {
    clear()
    if (!drawing || !Array.isArray(drawing.steps)) return
    if (!animate) {
      for (const step of drawing.steps) {
        renderStep(step, false)
      }
      return
    }
    const delayMs =
      Number.isFinite(drawing.stepDelayMs) && drawing.stepDelayMs > 0
        ? drawing.stepDelayMs
        : STEP_DELAY_MS
    const strokeDurationMs =
      Number.isFinite(drawing.strokeDurationMs) && drawing.strokeDurationMs > 0
        ? drawing.strokeDurationMs
        : STROKE_DURATION_MS
    drawing.steps.forEach((step, idx) => {
      const slot = Number.isFinite(step?.at) && step.at >= 0 ? step.at : idx
      const id = setTimeout(() => renderStep(step, true, strokeDurationMs), slot * delayMs)
      timers.push(id)
    })
  }

  return { play, clear }
}
