import { describe, expect, it } from 'vitest'
import { createRegistry } from '../engine/registry.js'
import { createSession } from '../engine/session.js'
import { specs as drawingSpecs } from './drawing.js'

const sampleDrawing = [
  {
    id: 'v_001',
    word: '違う',
    reading: 'ちがう',
    pitch: [0, 1, 1],
    meaning: '不同',
    mnemonic: '圓形與三角形不同。',
    example: { jp: '答えが違う。', zh: '答案不同。' },
    canvas: { width: 400, height: 300 },
    steps: [
      { type: 'circle', cx: 110, cy: 140, d: 60, color: '#2563eb' },
      { type: 'rect', x: 230, y: 110, w: 60, h: 60, color: '#dc2626' },
      { type: 'line', x1: 175, y1: 125, x2: 205, y2: 155, color: '#dc2626' },
      { type: 'line', x1: 205, y1: 125, x2: 175, y2: 155, color: '#dc2626' },
      { type: 'text', x: 110, y: 210, text: '圓', color: '#2563eb', size: 16 },
      { type: 'text', x: 260, y: 210, text: '方', color: '#dc2626', size: 16 },
    ],
  },
]

function makeRegistry() {
  const registry = createRegistry()
  registry.registerAll(drawingSpecs())
  return registry
}

describe('drawing.replay', () => {
  it('increments the replay sequence when the reader has a drawing', () => {
    const registry = makeRegistry()
    const session = createSession()
    session.screen = 'reader'
    session.items = [{ mode: 'dict', lesson: 2, verb: { drawing: sampleDrawing } }]
    session.index = 0

    const r1 = registry.dispatch(session, 'drawing.replay', {})
    expect(r1).toEqual({ ok: true, result: { replay: 1 } })
    const r2 = registry.dispatch(session, 'drawing.replay', {})
    expect(r2).toEqual({ ok: true, result: { replay: 2 } })
    expect(session.drawing.replay).toBe(2)
  })

  it('is disabled outside the reader screen', () => {
    const registry = makeRegistry()
    const session = createSession()
    session.screen = 'home'
    session.items = [{ mode: 'dict', lesson: 2, verb: { drawing: sampleDrawing } }]
    const result = registry.dispatch(session, 'drawing.replay', {})
    expect(result.ok).toBe(false)
    expect(result.error.code).toBe('command-disabled')
  })

  it('is disabled when the current verb has no drawing', () => {
    const registry = makeRegistry()
    const session = createSession()
    session.screen = 'reader'
    session.items = [{ mode: 'dict', lesson: 2, verb: { 'dictionary-form': { vol: '遊ぶ' } } }]
    const result = registry.dispatch(session, 'drawing.replay', {})
    expect(result.ok).toBe(false)
    expect(result.error.code).toBe('command-disabled')
  })

  it('is disabled when dict.hideAnimation is enabled', () => {
    const registry = makeRegistry()
    const session = createSession()
    session.screen = 'reader'
    session.settings.dict.hideAnimation = true
    session.items = [{ mode: 'dict', lesson: 2, verb: { drawing: sampleDrawing } }]
    const result = registry.dispatch(session, 'drawing.replay', {})
    expect(result.ok).toBe(false)
    expect(result.error.code).toBe('command-disabled')
  })
})
