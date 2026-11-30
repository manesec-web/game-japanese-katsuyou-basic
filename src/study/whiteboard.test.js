import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  computeArrowHead,
  countMora,
  mapBoardColor,
  normalizeCanvas,
  resolveDrawing,
  validateDrawingEntry,
} from './whiteboard.js'

const rootDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..')

function validEntry(overrides = {}) {
  return {
    id: 'v_001',
    word: '見上げる',
    reading: 'みあげる',
    pitch: [0, 1, 1, 1],
    meaning: '抬頭看、仰望',
    mnemonic: '把視線「舉」起來看，就是抬頭仰望。',
    example: { jp: '夜空を見上げる。', zh: '仰望夜空。' },
    canvas: { width: 400, height: 300 },
    steps: [
      { type: 'line', x1: 40, y1: 235, x2: 360, y2: 235, color: '#94a3b8' },
      { type: 'circle', cx: 110, cy: 175, d: 26, color: '#1e293b' },
      { type: 'line', x1: 110, y1: 188, x2: 110, y2: 235, color: '#1e293b' },
      { type: 'text', x: 110, y: 260, text: '見 (看)', color: '#2563eb', size: 17 },
      { type: 'circle', cx: 295, cy: 75, d: 38, color: '#d97706', fill: '#fef3c7' },
      { type: 'text', x: 295, y: 42, text: '空・星', color: '#d97706', size: 15 },
      { type: 'arrow', x1: 132, y1: 166, x2: 265, y2: 92, color: '#dc2626', strokeWidth: 2.8 },
      { type: 'text', x: 225, y: 152, text: '上げる (向上)', color: '#dc2626', size: 17 },
    ],
    ...overrides,
  }
}

describe('whiteboard helpers', () => {
  it('maps the allowed hex palette to CSS custom properties', () => {
    expect(mapBoardColor('#1e293b')).toBe('var(--wb-ink)')
    expect(mapBoardColor('#DC2626')).toBe('var(--wb-red)')
    expect(mapBoardColor('#7c3aed')).toBe('var(--wb-purple)')
    expect(mapBoardColor('#fef3c7')).toBe('var(--wb-fill-yellow)')
    expect(mapBoardColor('#ede9fe')).toBe('var(--wb-fill-purple)')
    expect(mapBoardColor('#unknown', 'var(--wb-muted)')).toBe('var(--wb-muted)')
  })

  it('resolves drawing from either an array or a plain object', () => {
    const entry = validEntry()
    expect(resolveDrawing({ drawing: [entry] })).toBe(entry)
    expect(resolveDrawing({ drawing: entry })).toBe(entry)
    expect(resolveDrawing({ drawing: [] })).toBeNull()
    expect(resolveDrawing({})).toBeNull()
  })

  it('normalizes canvas dimensions to 400x300 when missing', () => {
    expect(normalizeCanvas(null)).toEqual({ width: 400, height: 300 })
    expect(normalizeCanvas({ canvas: { width: 400, height: 300 } })).toEqual({ width: 400, height: 300 })
  })

  it('computes two arrow head segments pointing back from the tip', () => {
    const head = computeArrowHead(100, 100, 200, 100, 12)
    expect(head).toHaveLength(2)
    expect(head[0].x1).toBe(200)
    expect(head[0].y1).toBe(100)
    expect(head[0].x2).toBeLessThan(200)
    expect(head[1].x2).toBeLessThan(200)
  })
})

describe('countMora', () => {
  it('counts standard kana, sokuon, choonpu, and hatsuon as 1 mora each', () => {
    expect(countMora('みあげる')).toBe(4)
    expect(countMora('まって')).toBe(3)
    expect(countMora('コピーする')).toBe(5)
    expect(countMora('あそぶ')).toBe(3)
    expect(countMora('あんしんする')).toBe(6)
  })

  it('combines small yoon/vowel kana with the preceding character', () => {
    expect(countMora('べんきょうする')).toBe(6)
    expect(countMora('しゅっちょうする')).toBe(6)
    expect(countMora('キャンセルする')).toBe(6)
    expect(countMora('チェックする')).toBe(5)
  })
})

describe('validateDrawingEntry', () => {
  it('accepts a compliant 400x300 entry', () => {
    expect(validateDrawingEntry(validEntry(), { id: 'v_001', word: '見上げる', reading: 'みあげる' })).toEqual([])
  })

  it('rejects bad ids, pitch length mismatches, and invalid primitives or colors', () => {
    const errs = validateDrawingEntry(
      validEntry({
        id: 'bad',
        pitch: [0, 1],
        steps: [
          { type: 'polygon', points: [[40, 40], [80, 40], [80, 80]] },
          { type: 'line', x1: 40, y1: 100, x2: 200, y2: 100, color: '#000000' },
          { type: 'text', x: 100, y: 120, text: '這行超過十個字元嗎是的', size: 12 },
        ],
      }),
    )
    expect(errs.some((e) => e.includes('invalid id'))).toBe(true)
    expect(errs.some((e) => e.includes('pitch length'))).toBe(true)
    expect(errs.some((e) => e.includes('steps length'))).toBe(true)
    expect(errs.some((e) => e.includes('invalid type'))).toBe(true)
    expect(errs.some((e) => e.includes('invalid stroke/text color'))).toBe(true)
    expect(errs.some((e) => e.includes('exceeds 10 chars'))).toBe(true)
  })

  it('rejects shapes extending past the [35,365] x [35,265] safe zone and overlapping text', () => {
    const entry = validEntry({
      steps: [
        { type: 'rect', x: 320, y: 100, w: 60, h: 40, color: '#2563eb' },
        { type: 'circle', cx: 360, cy: 150, d: 30, color: '#dc2626' },
        { type: 'curve', points: [[40, 200], [100, 150]], color: '#16a34a' },
        { type: 'line', x1: 20, y1: 100, x2: 100, y2: 100, color: '#1e293b' },
        { type: 'text', x: 200, y: 200, text: '標籤甲', size: 16 },
        { type: 'text', x: 205, y: 202, text: '標籤乙', size: 16 },
      ],
    })
    const errs = validateDrawingEntry(entry)
    expect(errs.some((e) => e.includes('(rect) horizontal extent'))).toBe(true)
    expect(errs.some((e) => e.includes('(circle) horizontal extent'))).toBe(true)
    expect(errs.some((e) => e.includes('(curve) points must have at least 3'))).toBe(true)
    expect(errs.some((e) => e.includes('(line) x1/x2 out of safe bounds'))).toBe(true)
    expect(errs.some((e) => e.includes('overlaps'))).toBe(true)
  })
})

describe('vol/ whiteboard drawings dataset', () => {
  it('validates every drawing across all 50 lessons (386 verbs)', () => {
    let seq = 0
    for (let lesson = 1; lesson <= 50; lesson += 1) {
      const raw = JSON.parse(fs.readFileSync(path.join(rootDir, 'vol', `lesson_${lesson}.json`), 'utf8'))
      const vols = raw[`lesson_${lesson}`].vols
      vols.forEach((verb, idx) => {
        seq += 1
        const expectedId = `v_${String(seq).padStart(3, '0')}`
        expect(Array.isArray(verb.drawing), `L${lesson}[${idx}] drawing must be array`).toBe(true)
        expect(verb.drawing, `L${lesson}[${idx}] drawing length`).toHaveLength(1)
        const dict = verb['dictionary-form']
        const errs = validateDrawingEntry(verb.drawing[0], {
          id: expectedId,
          word: dict.vol,
          reading: dict.japanese,
        })
        expect(errs, `L${lesson}[${idx}] ${expectedId} (${dict.vol})`).toEqual([])
      })
    }
    expect(seq).toBe(386)
  })
})
