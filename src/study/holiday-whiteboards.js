// Registry of 400x300 abstract Rough.js holiday whiteboards for the Home screen.
// Combines HOLIDAY_ART_A and HOLIDAY_ART_B with uniform slow-reveal timing so
// each hidden motif unfolds gradually.
import { HOLIDAY_ART_A } from './holiday-art-a.js'
import { HOLIDAY_ART_B } from './holiday-art-b.js'

const HOLIDAY_STEP_DELAY_MS = 850
const HOLIDAY_STROKE_DURATION_MS = 1100
const HOLIDAY_CANVAS = { width: 400, height: 300 }

const RAW_ART = {
  ...HOLIDAY_ART_A,
  ...HOLIDAY_ART_B,
}

export const HOLIDAY_WHITEBOARDS = Object.fromEntries(
  Object.entries(RAW_ART).map(([id, art]) => [
    id,
    {
      canvas: { ...HOLIDAY_CANVAS },
      stepDelayMs: HOLIDAY_STEP_DELAY_MS,
      strokeDurationMs: HOLIDAY_STROKE_DURATION_MS,
      label: art.label,
      steps: art.steps,
    },
  ]),
)

export function getHolidayWhiteboard(id) {
  if (!id || typeof id !== 'string') return null
  return HOLIDAY_WHITEBOARDS[id] ?? null
}
