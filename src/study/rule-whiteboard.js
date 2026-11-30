// Pure Rough.js storyboard generator for 學習 / 變形說明 → 例如.
//
// Converts a `deriveChange()` result and form names into 400x300 whiteboard
// steps using the same primitives and palette tokens as WordWhiteboard.vue.
// No DOM, no Vue, no static assets in vol/.

const INK = '#1e293b'
const MUTED = '#94a3b8'
const RED = '#dc2626'
const BLUE = '#2563eb'
const GREEN = '#16a34a'
const AMBER = '#d97706'
const PURPLE = '#7c3aed'

const FILL_YELLOW = '#fef3c7'
const FILL_BLUE = '#dbeafe'
const FILL_RED = '#fee2e2'
const FILL_GREEN = '#dcfce7'
const FILL_PURPLE = '#ede9fe'

const STEP_DELAY_MS = 460
const CANVAS = { width: 400, height: 300 }

export function estimateTextWidth(text, size) {
  let width = 0
  for (const ch of String(text ?? '')) {
    width += ch.charCodeAt(0) <= 0x7f ? 0.58 * size : 1.0 * size
  }
  return width
}

export function wordFontSize(text) {
  const len = Array.from(String(text ?? '')).length
  if (len <= 6) return 30
  if (len <= 8) return 26
  if (len <= 10) return 23
  if (len <= 12) return 20
  return Math.max(15, Math.floor(280 / len))
}

function layoutSegments(segments, y, size) {
  const nonEmpty = segments.filter((seg) => Boolean(seg?.text))
  const measured = nonEmpty.map((seg) => ({
    ...seg,
    width: estimateTextWidth(seg.text, size),
  }))
  const totalWidth = measured.reduce((sum, seg) => sum + seg.width, 0)
  let cursor = 200 - totalWidth / 2
  const positioned = measured.map((seg) => {
    const left = cursor
    const right = cursor + seg.width
    const cx = Math.round((left + right) / 2)
    cursor = right
    return {
      text: seg.text,
      color: seg.color,
      role: seg.role,
      left,
      right,
      cx,
      y,
      size,
    }
  })
  return { segments: positioned, totalWidth }
}

function badgeSteps({ cx, y, text, color, fill, at, maxW = 166 }) {
  const size = Array.from(String(text ?? '')).length > 6 ? 14 : 16
  const w = Math.max(112, Math.min(maxW, Math.round(estimateTextWidth(text, size) + 26)))
  const h = 38
  return [
    {
      type: 'rect',
      x: Math.round(cx - w / 2),
      y: Math.round(y - h / 2),
      w,
      h,
      color,
      fill,
      strokeWidth: 2,
      at,
    },
    {
      type: 'text',
      x: Math.round(cx),
      y: Math.round(y),
      text,
      color,
      size,
      at,
    },
  ]
}

function textStep(seg, at) {
  return {
    type: 'text',
    x: seg.cx,
    y: seg.y,
    text: seg.text,
    color: seg.color,
    size: seg.size,
    at,
  }
}

function resultBox(totalWidth, color, fill, at) {
  const w = Math.max(120, Math.min(308, Math.round(totalWidth + 32)))
  const h = 48
  return {
    type: 'rect',
    x: Math.round(200 - w / 2),
    y: 238 - h / 2,
    w,
    h,
    color,
    fill,
    strokeWidth: 2.2,
    at,
  }
}

export function buildRuleWhiteboard({ derived, fromVol, toVol, fromName = '', toName = '', group = '' } = {}) {
  if (!derived || !fromVol || !toVol) return null

  const steps = []

  // Beat 0: header + starting word (text only, so geometric strokes start at beat 1).
  if (fromName && toName) {
    steps.push({
      type: 'text',
      x: 200,
      y: 24,
      text: `${fromName} → ${toName}`,
      color: MUTED,
      size: 13,
      at: 0,
    })
  }

  const fromSize = wordFontSize(fromVol)
  const toSize = wordFontSize(toVol)
  const isRegular = derived.kind === 'godan' || derived.kind === 'ichidan'

  const fromLayout = layoutSegments(
    isRegular
      ? [
          { text: derived.base, color: INK, role: 'base' },
          { text: derived.fromChange, color: PURPLE, role: 'fromChange' },
          { text: derived.removed, color: RED, role: 'removed' },
        ]
      : [{ text: fromVol, color: INK, role: 'whole' }],
    74,
    fromSize,
  )

  for (const seg of fromLayout.segments) {
    steps.push(textStep(seg, 0))
  }

  if (derived.kind === 'same') {
    const toLayout = layoutSegments([{ text: toVol, color: INK, role: 'whole' }], 238, toSize)
    steps.push(...badgeSteps({ cx: 200, y: 148, text: '同形・不用變', color: AMBER, fill: FILL_YELLOW, at: 1 }))
    steps.push({ type: 'arrow', x1: 200, y1: 172, x2: 200, y2: 206, color: MUTED, strokeWidth: 2.2, at: 2 })
    steps.push(resultBox(toLayout.totalWidth, GREEN, FILL_GREEN, 3))
    for (const seg of toLayout.segments) steps.push(textStep(seg, 3))
  } else if (!isRegular) {
    const label = String(group) === '3'
      ? '不規則・整組記憶'
      : derived.kind === 'plain'
        ? '特殊寫法・直接記憶'
        : '例外・整組記憶'
    const toLayout = layoutSegments([{ text: toVol, color: INK, role: 'whole' }], 238, toSize)
    steps.push(...badgeSteps({ cx: 200, y: 148, text: label, color: AMBER, fill: FILL_YELLOW, at: 1, maxW: 196 }))
    steps.push({ type: 'arrow', x1: 200, y1: 172, x2: 200, y2: 206, color: AMBER, strokeWidth: 2.4, at: 2 })
    steps.push(resultBox(toLayout.totalWidth, AMBER, FILL_YELLOW, 3))
    for (const seg of toLayout.segments) steps.push(textStep(seg, 3))
  } else {
    const kanaChanged = Boolean(derived.changeFrom && derived.changeTo)
    const hasRemoved = Boolean(derived.removed)
    const hasAdded = Boolean(derived.added)
    const removedSeg = fromLayout.segments.find((seg) => seg.role === 'removed')
    const fromChangeSeg = fromLayout.segments.find((seg) => seg.role === 'fromChange')

    let beat = 1

    if (hasRemoved && removedSeg) {
      const x1 = Math.max(20, Math.round(removedSeg.left - 3))
      const x2 = Math.min(380, Math.round(removedSeg.right + 3))
      steps.push({ type: 'line', x1, y1: 71, x2, y2: 71, color: RED, strokeWidth: 2.2, at: beat })
      steps.push({ type: 'line', x1, y1: 78, x2, y2: 78, color: RED, strokeWidth: 2.2, at: beat })
      if (!kanaChanged) {
        const redBadgeCx = hasAdded ? 112 : 200
        steps.push({
          type: 'arrow',
          x1: Math.round(removedSeg.cx),
          y1: 96,
          x2: redBadgeCx,
          y2: 125,
          color: RED,
          strokeWidth: 2.2,
          at: beat,
        })
        steps.push(
          ...badgeSteps({
            cx: redBadgeCx,
            y: 148,
            text: `去「${derived.removed}」`,
            color: RED,
            fill: FILL_RED,
            at: beat,
          }),
        )
      }
      beat += 1
    }

    if (kanaChanged && fromChangeSeg) {
      const underlineY = 74 + Math.round(fromSize * 0.56)
      const purpleBadgeCx = hasAdded ? 112 : 200
      steps.push({
        type: 'line',
        x1: Math.max(20, Math.round(fromChangeSeg.left + 1)),
        y1: underlineY,
        x2: Math.min(380, Math.round(fromChangeSeg.right - 1)),
        y2: underlineY,
        color: PURPLE,
        strokeWidth: 2.6,
        at: beat,
      })
      steps.push({
        type: 'arrow',
        x1: Math.round(fromChangeSeg.cx),
        y1: 96,
        x2: purpleBadgeCx,
        y2: 125,
        color: PURPLE,
        strokeWidth: 2.2,
        at: beat,
      })
      steps.push(
        ...badgeSteps({
          cx: purpleBadgeCx,
          y: 148,
          text: `${derived.changeFrom} → ${derived.changeTo}`,
          color: PURPLE,
          fill: FILL_PURPLE,
          at: beat,
        }),
      )
      beat += 1
    }

    if (hasAdded) {
      const blueBadgeCx = kanaChanged || hasRemoved ? 288 : 200
      steps.push(
        ...badgeSteps({
          cx: blueBadgeCx,
          y: 148,
          text: `＋ ${derived.added}`,
          color: BLUE,
          fill: FILL_BLUE,
          at: beat,
        }),
      )
      beat += 1
    }

    steps.push({
      type: 'arrow',
      x1: 200,
      y1: 174,
      x2: 200,
      y2: 208,
      color: GREEN,
      strokeWidth: 2.4,
      at: beat,
    })
    beat += 1

    const toLayout = layoutSegments(
      [
        { text: derived.base, color: INK, role: 'base' },
        { text: derived.toChange, color: PURPLE, role: 'toChange' },
        { text: derived.added, color: BLUE, role: 'added' },
      ],
      238,
      toSize,
    )
    steps.push(resultBox(toLayout.totalWidth, GREEN, FILL_GREEN, beat))
    for (const seg of toLayout.segments) {
      steps.push(textStep(seg, beat))
    }
  }

  return {
    canvas: { ...CANVAS },
    stepDelayMs: STEP_DELAY_MS,
    label: `${fromVol} → ${toVol} 變形演示`,
    steps,
  }
}
