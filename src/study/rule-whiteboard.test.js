import { describe, expect, it } from 'vitest'
import { deriveChange } from './rule-demo.js'
import { buildRuleWhiteboard } from './rule-whiteboard.js'
import { PALETTE_COLOR_MAP } from './whiteboard.js'
import { FORM_IDS, formName } from '../dict/forms.js'
import { orderedPairs } from './rule-conjugation.js'

function godan(vol, japanese) {
  return { vol, japanese, group: '1' }
}

function ichidan(vol, japanese) {
  return { vol, japanese, group: '2' }
}

function irregular(vol, japanese, group = '3') {
  return { vol, japanese, group }
}

function buildFor(from, to, fromId, toId, ending) {
  const derived = deriveChange({ from, to, fromId, toId, ending })
  return buildRuleWhiteboard({
    derived,
    fromVol: from.vol,
    toVol: to.vol,
    fromName: formName(fromId),
    toName: formName(toId),
    group: from.group,
  })
}

function stepBoundsValid(step) {
  const inX = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 10 && v <= 390
  const inY = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 10 && v <= 290
  switch (step.type) {
    case 'line':
    case 'arrow':
      return inX(step.x1) && inX(step.x2) && inY(step.y1) && inY(step.y2)
    case 'rect':
      return inX(step.x) && inX(step.x + step.w) && inY(step.y) && inY(step.y + step.h)
    case 'text':
      return inX(step.x) && inY(step.y) && typeof step.text === 'string' && step.text.length > 0
    default:
      return false
  }
}

describe('buildRuleWhiteboard', () => {
  it('returns null when required inputs are missing', () => {
    expect(buildRuleWhiteboard()).toBeNull()
    expect(buildRuleWhiteboard({ derived: null, fromVol: '読む', toVol: '読まない' })).toBeNull()
    expect(buildRuleWhiteboard({ derived: { kind: 'godan' }, fromVol: '', toVol: '読まない' })).toBeNull()
    expect(buildRuleWhiteboard({ derived: { kind: 'godan' }, fromVol: '読む', toVol: '' })).toBeNull()
  })

  it('draws double strikethrough, purple kana change, and blue suffix for godan full change (泳ぎます → 泳がない)', () => {
    const wb = buildFor(
      godan('泳ぎます', 'およぎます'),
      godan('泳がない', 'およがない'),
      'masu-form',
      'nai-form',
      'ぐ',
    )
    expect(wb.canvas).toEqual({ width: 400, height: 300 })
    expect(wb.label).toBe('泳ぎます → 泳がない 變形演示')

    const beat0 = wb.steps.filter((s) => s.at === 0)
    expect(beat0.every((s) => s.type === 'text')).toBe(true)

    const redLines = wb.steps.filter((s) => s.type === 'line' && s.color === '#dc2626')
    expect(redLines).toHaveLength(2)
    expect(wb.steps.some((s) => s.type === 'text' && s.text.startsWith('去「'))).toBe(false)
    expect(wb.steps.some((s) => s.type === 'text' && s.text === 'ぎ → が')).toBe(true)
    expect(wb.steps.some((s) => s.type === 'text' && s.text === '＋ ない')).toBe(true)
  })

  it('omits the ＋ suffix badge when only kana changes (泳ぎます → 泳ぐ)', () => {
    const wb = buildFor(
      godan('泳ぎます', 'およぎます'),
      godan('泳ぐ', 'およぐ'),
      'masu-form',
      'dictionary-form',
      'ぐ',
    )
    expect(wb.steps.some((s) => s.type === 'text' && s.text === 'ぎ → ぐ')).toBe(true)
    expect(wb.steps.some((s) => s.type === 'text' && s.text.startsWith('＋ '))).toBe(false)
  })

  it('handles godan with no removed suffix (買う → 買わない)', () => {
    const wb = buildFor(
      godan('買う', 'かう'),
      godan('買わない', 'かわない'),
      'dictionary-form',
      'nai-form',
      'う',
    )
    expect(wb.steps.some((s) => s.type === 'line' && s.color === '#dc2626')).toBe(false)
    expect(wb.steps.some((s) => s.type === 'text' && s.text === 'う → わ')).toBe(true)
    expect(wb.steps.some((s) => s.type === 'text' && s.text === '＋ ない')).toBe(true)
  })

  it('shows 去 badge when row kana stays the same (洗います → 洗いました)', () => {
    const wb = buildFor(
      godan('洗います', 'あらいます'),
      godan('洗いました', 'あらいました'),
      'masu-form',
      'masu-form-past',
      'う',
    )
    expect(wb.steps.filter((s) => s.type === 'line' && s.color === '#dc2626')).toHaveLength(2)
    expect(wb.steps.some((s) => s.type === 'text' && s.text === '去「ます」')).toBe(true)
    expect(wb.steps.some((s) => s.type === 'text' && s.text === '＋ ました')).toBe(true)
  })

  it('handles ichidan suffix swap (食べます → 食べる)', () => {
    const wb = buildFor(
      ichidan('食べます', 'たべます'),
      ichidan('食べる', 'たべる'),
      'masu-form',
      'dictionary-form',
      'る',
    )
    expect(wb.steps.some((s) => s.type === 'text' && s.text === '去「ます」')).toBe(true)
    expect(wb.steps.some((s) => s.type === 'text' && s.text === '＋ る')).toBe(true)
  })

  it('handles pure addition (買いません → 買いませんでした) and pure deletion (買いませんでした → 買いません)', () => {
    const addWb = buildFor(
      godan('買いません', 'かいません'),
      godan('買いませんでした', 'かいませんでした'),
      'masu-form-negative',
      'masu-form-past-negative',
      'う',
    )
    expect(addWb.steps.some((s) => s.type === 'line' && s.color === '#dc2626')).toBe(false)
    expect(addWb.steps.some((s) => s.type === 'text' && s.text === '＋ でした')).toBe(true)

    const delWb = buildFor(
      godan('買いませんでした', 'かいませんでした'),
      godan('買いません', 'かいません'),
      'masu-form-past-negative',
      'masu-form-negative',
      'う',
    )
    expect(delWb.steps.filter((s) => s.type === 'line' && s.color === '#dc2626')).toHaveLength(2)
    expect(delWb.steps.some((s) => s.type === 'text' && s.text === '去「でした」')).toBe(true)
    expect(delWb.steps.some((s) => s.type === 'text' && s.text.startsWith('＋ '))).toBe(false)
  })

  it('handles identical forms (食べられる → 食べられる)', () => {
    const wb = buildFor(
      ichidan('食べられる', 'たべられる'),
      ichidan('食べられる', 'たべられる'),
      'potential-form',
      'passive-form',
      'る',
    )
    expect(wb.steps.some((s) => s.type === 'text' && s.text === '同形・不用變')).toBe(true)
    expect(wb.steps.some((s) => s.type === 'line' && s.color === '#dc2626')).toBe(false)
  })

  it('handles irregular (します → する), exception (行く → 行って), and plain fallback', () => {
    const irrWb = buildFor(
      irregular('します', 'します', '3'),
      irregular('する', 'する', '3'),
      'masu-form',
      'dictionary-form',
      'る',
    )
    expect(irrWb.steps.some((s) => s.type === 'text' && s.text === '不規則・整組記憶')).toBe(true)
    expect(irrWb.steps.some((s) => s.type === 'line' && s.color === '#dc2626')).toBe(false)

    const excWb = buildFor(
      irregular('行く', 'いく', '0'),
      irregular('行って', 'いって', '0'),
      'dictionary-form',
      'te-form',
      'く',
    )
    expect(excWb.steps.some((s) => s.type === 'text' && s.text === '例外・整組記憶')).toBe(true)
    expect(excWb.steps.some((s) => s.type === 'line' && s.color === '#dc2626')).toBe(false)

    const plainWb = buildFor(
      godan('見える', 'みえる'),
      godan('見た', 'みた'),
      'potential-form',
      'ta-form',
      'る',
    )
    expect(plainWb.steps.some((s) => s.type === 'text' && s.text === '特殊寫法・直接記憶')).toBe(true)
  })

  it('keeps long 12-char verbs inside safe canvas bounds', () => {
    const wb = buildFor(
      irregular('チャレンジします', 'チャレンジします', '3'),
      irregular('チャレンジしませんでした', 'チャレンジしませんでした', '3'),
      'masu-form',
      'masu-form-past-negative',
      'る',
    )
    expect(wb.steps.length).toBeGreaterThan(0)
    expect(wb.steps.every(stepBoundsValid)).toBe(true)
    const resultRect = wb.steps.find((s) => s.type === 'rect' && s.at === 3)
    expect(resultRect.x + resultRect.w).toBeLessThanOrEqual(354)
    expect(resultRect.y + resultRect.h).toBeLessThanOrEqual(262)
  })

  it('produces valid palette tokens and bounds across all 210 ordered pairs', () => {
    const godanForms = {
      'dictionary-form': godan('読む', 'よむ'),
      'masu-form': godan('読みます', 'よみます'),
      'masu-form-negative': godan('読みません', 'よみません'),
      'masu-form-past': godan('読みました', 'よみました'),
      'masu-form-past-negative': godan('読みませんでした', 'よみませんでした'),
      'nai-form': godan('読まない', 'よまない'),
      'nakatta-form': godan('読まなかった', 'よまなかった'),
      'ta-form': godan('読んだ', 'よんだ'),
      'te-form': godan('読んで', 'よんで'),
      'potential-form': godan('読める', 'よめる'),
      'volitional-form': godan('読もう', 'よもう'),
      'imperative-form': godan('読め', 'よめ'),
      'conditional-form': godan('読めば', 'よめば'),
      'passive-form': godan('読まれる', 'よまれる'),
      'causative-form': godan('読ませる', 'よませる'),
    }
    const ichidanForms = {
      'dictionary-form': ichidan('食べる', 'たべる'),
      'masu-form': ichidan('食べます', 'たべます'),
      'masu-form-negative': ichidan('食べません', 'たべません'),
      'masu-form-past': ichidan('食べました', 'たべました'),
      'masu-form-past-negative': ichidan('食べませんでした', 'たべませんでした'),
      'nai-form': ichidan('食べない', 'たべない'),
      'nakatta-form': ichidan('食べなかった', 'たべなかった'),
      'ta-form': ichidan('食べた', 'たべた'),
      'te-form': ichidan('食べて', 'たべて'),
      'potential-form': ichidan('食べられる', 'たべられる'),
      'volitional-form': ichidan('食べよう', 'たべよう'),
      'imperative-form': ichidan('食べろ', 'たべろ'),
      'conditional-form': ichidan('食べれば', 'たべれば'),
      'passive-form': ichidan('食べられる', 'たべられる'),
      'causative-form': ichidan('食べさせる', 'たべさせる'),
    }
    const irregularForms = Object.fromEntries(
      FORM_IDS.map((id) => [id, irregular(id === 'dictionary-form' ? 'する' : 'します', id === 'dictionary-form' ? 'する' : 'します', '3')]),
    )

    const pairs = orderedPairs()
    expect(pairs).toHaveLength(210)
    for (const { from, to } of pairs) {
      for (const [forms, ending] of [
        [godanForms, 'む'],
        [ichidanForms, 'る'],
        [irregularForms, 'る'],
      ]) {
        const wb = buildFor(forms[from], forms[to], from, to, ending)
        expect(wb).not.toBeNull()
        expect(wb.steps.length).toBeGreaterThan(0)
        expect(wb.steps.filter((s) => s.at === 0).every((s) => s.type === 'text')).toBe(true)
        for (const step of wb.steps) {
          expect(stepBoundsValid(step)).toBe(true)
          if (step.color) expect(PALETTE_COLOR_MAP[step.color]).toBeDefined()
          if (step.fill) expect(PALETTE_COLOR_MAP[step.fill]).toBeDefined()
        }
      }
    }
  })
})
