// Pure rules, palette mapping, geometry helpers, and schema validator for
// 400x300 Rough.js vocabulary memory whiteboards.

export const PALETTE_STROKES = [
  '#1e293b',
  '#94a3b8',
  '#dc2626',
  '#2563eb',
  '#16a34a',
  '#d97706',
]

export const PALETTE_FILLS = ['#fef3c7', '#dbeafe', '#fee2e2', '#dcfce7']

export const PALETTE_COLOR_MAP = {
  '#1e293b': 'var(--wb-ink)',
  '#94a3b8': 'var(--wb-muted)',
  '#dc2626': 'var(--wb-red)',
  '#2563eb': 'var(--wb-blue)',
  '#16a34a': 'var(--wb-green)',
  '#d97706': 'var(--wb-amber)',
  '#7c3aed': 'var(--wb-purple)',
  '#fef3c7': 'var(--wb-fill-yellow)',
  '#dbeafe': 'var(--wb-fill-blue)',
  '#fee2e2': 'var(--wb-fill-red)',
  '#dcfce7': 'var(--wb-fill-green)',
  '#ede9fe': 'var(--wb-fill-purple)',
}

export const ALLOWED_PRIMITIVES = ['line', 'rect', 'circle', 'arrow', 'curve', 'text']

const STROKE_SET = new Set(PALETTE_STROKES)
const FILL_SET = new Set(PALETTE_FILLS)
const PRIMITIVE_SET = new Set(ALLOWED_PRIMITIVES)
const SMALL_COMBINING_KANA = /^[ゃゅょャュョぁぃぅぇぉァィゥェォ]$/

const SAFE_MIN_X = 35
const SAFE_MAX_X = 365
const SAFE_MIN_Y = 35
const SAFE_MAX_Y = 265

export function mapBoardColor(hex, fallback = 'var(--wb-ink)') {
  if (typeof hex !== 'string') return fallback
  const normalized = hex.trim().toLowerCase()
  return PALETTE_COLOR_MAP[normalized] ?? fallback
}

export function resolveDrawing(verb) {
  const candidate = Array.isArray(verb?.drawing) ? verb.drawing[0] : verb?.drawing
  if (!candidate || typeof candidate !== 'object') return null
  if (!Array.isArray(candidate.steps) || candidate.steps.length === 0) return null
  return candidate
}

export function normalizeCanvas(drawing) {
  const width = drawing?.canvas?.width
  const height = drawing?.canvas?.height
  if (Number.isFinite(width) && width > 0 && Number.isFinite(height) && height > 0) {
    return { width, height }
  }
  return { width: 400, height: 300 }
}

export function computeArrowHead(x1, y1, x2, y2, headLen = 12) {
  const angle = Math.atan2(y2 - y1, x2 - x1)
  const a1 = angle - Math.PI / 6
  const a2 = angle + Math.PI / 6
  return [
    {
      x1: x2,
      y1: y2,
      x2: x2 - headLen * Math.cos(a1),
      y2: y2 - headLen * Math.sin(a1),
    },
    {
      x1: x2,
      y1: y2,
      x2: x2 - headLen * Math.cos(a2),
      y2: y2 - headLen * Math.sin(a2),
    },
  ]
}

export function countMora(reading) {
  if (typeof reading !== 'string' || reading.length === 0) return 0
  let count = 0
  for (const ch of reading) {
    if (SMALL_COMBINING_KANA.test(ch)) continue
    count += 1
  }
  return count
}

function inRange(value, min, max) {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
}

function estimateTextBox(step) {
  const size = step.size ?? 16
  const lines = String(step.text).split('\n')
  let maxWidth = 0
  for (const line of lines) {
    let w = 0
    for (const ch of line) {
      w += ch.charCodeAt(0) <= 0x7f ? 0.58 * size : 1.0 * size
    }
    if (w > maxWidth) maxWidth = w
  }
  return {
    x: step.x,
    y: step.y,
    w: maxWidth,
    h: lines.length * size * 1.15,
    lines,
    size,
  }
}

export function validateDrawingEntry(entry, expected = null) {
  const errors = []
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
    return ['entry must be a plain object']
  }

  if (typeof entry.id !== 'string' || !/^v_\d{3}$/.test(entry.id)) {
    errors.push(`invalid id: ${String(entry.id)}`)
  }
  if (typeof entry.word !== 'string' || entry.word.trim().length === 0) {
    errors.push('word must be a non-empty string')
  }
  if (typeof entry.reading !== 'string' || entry.reading.trim().length === 0) {
    errors.push('reading must be a non-empty string')
  }

  if (expected) {
    if (expected.id !== undefined && entry.id !== expected.id) {
      errors.push(`expected id ${expected.id}, got ${entry.id}`)
    }
    if (expected.word !== undefined && entry.word !== expected.word) {
      errors.push(`expected word ${expected.word}, got ${entry.word}`)
    }
    if (expected.reading !== undefined && entry.reading !== expected.reading) {
      errors.push(`expected reading ${expected.reading}, got ${entry.reading}`)
    }
  }

  const moraCount = countMora(entry.reading)
  if (!Array.isArray(entry.pitch) || entry.pitch.some((bit) => bit !== 0 && bit !== 1)) {
    errors.push('pitch must be an array of 0 and 1')
  } else if (entry.pitch.length !== moraCount) {
    errors.push(`pitch length ${entry.pitch.length} does not match mora count ${moraCount} for "${entry.reading}"`)
  }

  if (typeof entry.meaning !== 'string' || entry.meaning.trim().length === 0 || [...entry.meaning].length > 20) {
    errors.push(`meaning must be 1..20 chars (got ${typeof entry.meaning === 'string' ? [...entry.meaning].length : 'invalid'})`)
  }
  if (typeof entry.mnemonic !== 'string' || entry.mnemonic.trim().length === 0 || [...entry.mnemonic].length > 30) {
    errors.push(`mnemonic must be 1..30 chars (got ${typeof entry.mnemonic === 'string' ? [...entry.mnemonic].length : 'invalid'})`)
  }

  if (!entry.example || typeof entry.example !== 'object') {
    errors.push('example object is required')
  } else {
    if (
      typeof entry.example.jp !== 'string' ||
      entry.example.jp.trim().length === 0 ||
      [...entry.example.jp].length > 15
    ) {
      errors.push(
        `example.jp must be 1..15 chars (got ${typeof entry.example.jp === 'string' ? [...entry.example.jp].length : 'invalid'})`,
      )
    }
    if (typeof entry.example.zh !== 'string' || entry.example.zh.trim().length === 0) {
      errors.push('example.zh must be a non-empty string')
    }
  }

  if (!entry.canvas || entry.canvas.width !== 400 || entry.canvas.height !== 300) {
    errors.push('canvas must be { width: 400, height: 300 }')
  }

  if (!Array.isArray(entry.steps)) {
    errors.push('steps must be an array')
    return errors
  }
  if (entry.steps.length < 6 || entry.steps.length > 12) {
    errors.push(`steps length must be 6..12 (got ${entry.steps.length})`)
  }

  let geometryCount = 0
  const textBoxes = []

  entry.steps.forEach((step, idx) => {
    const prefix = `step[${idx}]`
    if (!step || typeof step !== 'object' || Array.isArray(step)) {
      errors.push(`${prefix} must be an object`)
      return
    }
    if (!PRIMITIVE_SET.has(step.type)) {
      errors.push(`${prefix} invalid type: ${String(step.type)}`)
      return
    }

    if (step.color !== undefined) {
      if (typeof step.color !== 'string' || !STROKE_SET.has(step.color.toLowerCase())) {
        errors.push(`${prefix} invalid stroke/text color: ${String(step.color)}`)
      }
    }

    if (step.fill !== undefined) {
      if (step.type !== 'rect' && step.type !== 'circle') {
        errors.push(`${prefix} fill is only allowed on rect or circle`)
      } else if (typeof step.fill !== 'string' || !FILL_SET.has(step.fill.toLowerCase())) {
        errors.push(`${prefix} invalid fill color: ${String(step.fill)}`)
      }
    }

    switch (step.type) {
      case 'line':
      case 'arrow': {
        geometryCount += 1
        if (!inRange(step.x1, SAFE_MIN_X, SAFE_MAX_X) || !inRange(step.x2, SAFE_MIN_X, SAFE_MAX_X)) {
          errors.push(`${prefix} (${step.type}) x1/x2 out of safe bounds [${SAFE_MIN_X}, ${SAFE_MAX_X}]`)
        }
        if (!inRange(step.y1, SAFE_MIN_Y, SAFE_MAX_Y) || !inRange(step.y2, SAFE_MIN_Y, SAFE_MAX_Y)) {
          errors.push(`${prefix} (${step.type}) y1/y2 out of safe bounds [${SAFE_MIN_Y}, ${SAFE_MAX_Y}]`)
        }
        break
      }

      case 'rect': {
        geometryCount += 1
        if (typeof step.w !== 'number' || !Number.isFinite(step.w) || step.w <= 0) {
          errors.push(`${prefix} (rect) w must be > 0`)
        }
        if (typeof step.h !== 'number' || !Number.isFinite(step.h) || step.h <= 0) {
          errors.push(`${prefix} (rect) h must be > 0`)
        }
        if (!inRange(step.x, SAFE_MIN_X, SAFE_MAX_X) || !inRange(step.x + step.w, SAFE_MIN_X, SAFE_MAX_X)) {
          errors.push(`${prefix} (rect) horizontal extent out of safe bounds [${SAFE_MIN_X}, ${SAFE_MAX_X}]`)
        }
        if (!inRange(step.y, SAFE_MIN_Y, SAFE_MAX_Y) || !inRange(step.y + step.h, SAFE_MIN_Y, SAFE_MAX_Y)) {
          errors.push(`${prefix} (rect) vertical extent out of safe bounds [${SAFE_MIN_Y}, ${SAFE_MAX_Y}]`)
        }
        break
      }

      case 'circle': {
        geometryCount += 1
        if (typeof step.d !== 'number' || !Number.isFinite(step.d) || step.d <= 0) {
          errors.push(`${prefix} (circle) d must be > 0`)
          break
        }
        const r = step.d / 2
        if (!inRange(step.cx - r, SAFE_MIN_X, SAFE_MAX_X) || !inRange(step.cx + r, SAFE_MIN_X, SAFE_MAX_X)) {
          errors.push(`${prefix} (circle) horizontal extent out of safe bounds [${SAFE_MIN_X}, ${SAFE_MAX_X}]`)
        }
        if (!inRange(step.cy - r, SAFE_MIN_Y, SAFE_MAX_Y) || !inRange(step.cy + r, SAFE_MIN_Y, SAFE_MAX_Y)) {
          errors.push(`${prefix} (circle) vertical extent out of safe bounds [${SAFE_MIN_Y}, ${SAFE_MAX_Y}]`)
        }
        break
      }

      case 'curve': {
        geometryCount += 1
        if (!Array.isArray(step.points) || step.points.length < 3) {
          errors.push(`${prefix} (curve) points must have at least 3 control points`)
        } else {
          step.points.forEach((pt, ptIdx) => {
            if (
              !Array.isArray(pt) ||
              pt.length < 2 ||
              !inRange(pt[0], SAFE_MIN_X, SAFE_MAX_X) ||
              !inRange(pt[1], SAFE_MIN_Y, SAFE_MAX_Y)
            ) {
              errors.push(`${prefix} (curve) point[${ptIdx}] out of safe bounds`)
            }
          })
        }
        break
      }

      case 'text': {
        if (typeof step.text !== 'string' || step.text.trim().length === 0) {
          errors.push(`${prefix} (text) must be non-empty`)
          break
        }
        if (!inRange(step.x, SAFE_MIN_X, SAFE_MAX_X) || !inRange(step.y, SAFE_MIN_Y, SAFE_MAX_Y)) {
          errors.push(`${prefix} (text) center out of safe bounds [${SAFE_MIN_X}, ${SAFE_MAX_X}] x [${SAFE_MIN_Y}, ${SAFE_MAX_Y}]`)
        }
        const size = step.size ?? 16
        if (!inRange(size, 14, 20)) {
          errors.push(`${prefix} (text) size must be 14..20 (got ${String(size)})`)
        }
        const box = estimateTextBox(step)
        for (const line of box.lines) {
          if ([...line].length > 10) {
            errors.push(`${prefix} (text) line exceeds 10 chars: "${line}"`)
          }
        }
        if (box.x - box.w / 2 < 8 || box.x + box.w / 2 > 392) {
          errors.push(`${prefix} (text) "${step.text}" clips horizontally outside [8, 392]`)
        }
        textBoxes.push({ idx, text: step.text, ...box })
        break
      }
    }
  })

  if (geometryCount < 3) {
    errors.push(`must include at least 3 geometric steps (got ${geometryCount})`)
  }
  if (textBoxes.length < 1) {
    errors.push('must include at least 1 text step')
  }

  for (let i = 0; i < textBoxes.length; i += 1) {
    for (let j = i + 1; j < textBoxes.length; j += 1) {
      const a = textBoxes[i]
      const b = textBoxes[j]
      if (Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2) {
        errors.push(`text step[${a.idx}] ("${a.text}") overlaps step[${b.idx}] ("${b.text}")`)
      }
    }
  }

  return errors
}
