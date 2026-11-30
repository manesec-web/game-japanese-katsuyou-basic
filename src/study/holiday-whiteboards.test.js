import { describe, expect, it } from 'vitest'
import { HOLIDAY_IDS } from './holiday-dates.js'
import { HOLIDAY_WHITEBOARDS, getHolidayWhiteboard } from './holiday-whiteboards.js'
import { PALETTE_COLOR_MAP } from './whiteboard.js'

const VALID_TYPES = new Set(['line', 'rect', 'circle', 'arrow', 'curve'])
const VALID_COLORS = new Set(Object.keys(PALETTE_COLOR_MAP))

function inBounds(x, y) {
  return (
    typeof x === 'number' &&
    Number.isFinite(x) &&
    x >= 16 &&
    x <= 384 &&
    typeof y === 'number' &&
    Number.isFinite(y) &&
    y >= 16 &&
    y <= 284
  )
}

describe('HOLIDAY_WHITEBOARDS', () => {
  it('provides an artwork for every one of the 18 holidays', () => {
    expect(Object.keys(HOLIDAY_WHITEBOARDS).sort()).toEqual([...HOLIDAY_IDS].sort())
    for (const id of HOLIDAY_IDS) {
      expect(getHolidayWhiteboard(id)).toBeTruthy()
    }
    expect(getHolidayWhiteboard('missing-id')).toBeNull()
    expect(getHolidayWhiteboard(null)).toBeNull()
  })

  it('uses 400x300 canvas, slow pacing, no text steps, valid palette colors, and safe bounds', () => {
    for (const id of HOLIDAY_IDS) {
      const board = getHolidayWhiteboard(id)
      expect(board.canvas).toEqual({ width: 400, height: 300 })
      expect(board.stepDelayMs).toBeGreaterThanOrEqual(800)
      expect(board.strokeDurationMs).toBeGreaterThanOrEqual(1000)
      expect(typeof board.label).toBe('string')
      expect(board.steps.length).toBeGreaterThanOrEqual(16)

      const beats = new Set(board.steps.map((step) => step.at))
      expect(beats.size).toBeGreaterThanOrEqual(12)

      for (const step of board.steps) {
        expect(VALID_TYPES.has(step.type)).toBe(true)
        if (step.color !== undefined) {
          expect(VALID_COLORS.has(step.color.toLowerCase())).toBe(true)
        }
        if (step.fill !== undefined) {
          expect(VALID_COLORS.has(step.fill.toLowerCase())).toBe(true)
        }

        if (step.type === 'line' || step.type === 'arrow') {
          expect(inBounds(step.x1, step.y1)).toBe(true)
          expect(inBounds(step.x2, step.y2)).toBe(true)
        } else if (step.type === 'rect') {
          expect(step.w).toBeGreaterThan(0)
          expect(step.h).toBeGreaterThan(0)
          expect(inBounds(step.x, step.y)).toBe(true)
          expect(inBounds(step.x + step.w, step.y + step.h)).toBe(true)
        } else if (step.type === 'circle') {
          expect(step.d).toBeGreaterThan(0)
          const r = step.d / 2
          expect(inBounds(step.cx - r, step.cy - r)).toBe(true)
          expect(inBounds(step.cx + r, step.cy + r)).toBe(true)
        } else if (step.type === 'curve') {
          expect(step.points.length).toBeGreaterThanOrEqual(3)
          for (const [px, py] of step.points) {
            expect(inBounds(px, py)).toBe(true)
          }
        }
      }
    }
  })
})
