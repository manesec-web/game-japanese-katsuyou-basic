// Conjugation rules for 學習 / 變形說明.
//
// This is the single source of truth shared by the authored explanation
// generator (scripts/generate-rule-content.mjs), its tests, and the interactive
// 例如 demo at runtime. It encodes the standard 五段 / 一段 / 不規則 tables plus
// the exceptions this teaching app must point out. All data here is pure: no
// DOM, no Vue, no dictionary I/O.
//
// Model: a 五段 form is `語幹 + 段假名 + 語尾`. The 段假名 is one of the nine
// dictionary endings moved onto the あ/い/う/え/お row (or onto a 音便 stem for
// た形/て形). A 一段 form keeps its 語幹 and only swaps the 語尾. する / 来る are
// irregular: both the stem reading and the ending can change.

import { FORM_IDS } from '../dict/forms.js'

export const GODAN_ENDINGS = ['う', 'く', 'ぐ', 'す', 'つ', 'ぬ', 'ぶ', 'む', 'る']

// The 段假名 for each dictionary ending. `ta` / `te` are the 音便 stems.
export const ROW_KANA = {
  う: { u: 'う', i: 'い', a: 'わ', e: 'え', o: 'お', ta: 'っ', te: 'っ' },
  く: { u: 'く', i: 'き', a: 'か', e: 'け', o: 'こ', ta: 'い', te: 'い' },
  ぐ: { u: 'ぐ', i: 'ぎ', a: 'が', e: 'げ', o: 'ご', ta: 'い', te: 'い' },
  す: { u: 'す', i: 'し', a: 'さ', e: 'せ', o: 'そ', ta: 'し', te: 'し' },
  つ: { u: 'つ', i: 'ち', a: 'た', e: 'て', o: 'と', ta: 'っ', te: 'っ' },
  ぬ: { u: 'ぬ', i: 'に', a: 'な', e: 'ね', o: 'の', ta: 'ん', te: 'ん' },
  ぶ: { u: 'ぶ', i: 'び', a: 'ば', e: 'べ', o: 'ぼ', ta: 'ん', te: 'ん' },
  む: { u: 'む', i: 'み', a: 'ま', e: 'め', o: 'も', ta: 'ん', te: 'ん' },
  る: { u: 'る', i: 'り', a: 'ら', e: 'れ', o: 'ろ', ta: 'っ', te: 'っ' },
}

// Which 段 / 音便 stem each form uses.
export const GODAN_ROW = {
  'dictionary-form': 'u',
  'masu-form': 'i',
  'masu-form-negative': 'i',
  'masu-form-past': 'i',
  'masu-form-past-negative': 'i',
  'nai-form': 'a',
  'nakatta-form': 'a',
  'ta-form': 'ta',
  'te-form': 'te',
  'potential-form': 'e',
  'volitional-form': 'o',
  'imperative-form': 'e',
  'conditional-form': 'e',
  'passive-form': 'a',
  'causative-form': 'a',
}

// The 語尾 that follows the 段假名.
export const GODAN_SUFFIX = {
  'dictionary-form': '',
  'masu-form': 'ます',
  'masu-form-negative': 'ません',
  'masu-form-past': 'ました',
  'masu-form-past-negative': 'ませんでした',
  'nai-form': 'ない',
  'nakatta-form': 'なかった',
  'ta-form': 'た',
  'te-form': 'て',
  'potential-form': 'る',
  'volitional-form': 'う',
  'imperative-form': '',
  'conditional-form': 'ば',
  'passive-form': 'れる',
  'causative-form': 'せる',
}

export const VOICED_ENDINGS = new Set(['ぐ', 'ぬ', 'ぶ', 'む'])
export const ONBIN_FORMS = new Set(['ta-form', 'te-form'])

export function isOnbin(formId) {
  return ONBIN_FORMS.has(formId)
}

// 撥音便 / ぐ 的 イ音便 後面接濁音：た→だ、て→で。
export function voicedSuffix(suffix) {
  return suffix === 'た' ? 'だ' : suffix === 'て' ? 'で' : suffix
}

export function suffixLabel(formId) {
  const base = GODAN_SUFFIX[formId]
  if (formId === 'ta-form') return 'た／だ'
  if (formId === 'te-form') return 'て／で'
  return base
}

// The 段假名 + 語尾 for one dictionary ending.
export function godanParts(formId, ending) {
  const kana = ROW_KANA[ending]?.[GODAN_ROW[formId]]
  if (kana === undefined) return { kana: '', suffix: '' }
  const suffix = VOICED_ENDINGS.has(ending) && isOnbin(formId)
    ? voicedSuffix(GODAN_SUFFIX[formId])
    : GODAN_SUFFIX[formId]
  return { kana, suffix }
}

// The full ending (without 語幹) of a 五段 form.
export function godanEnding(formId, ending) {
  const { kana, suffix } = godanParts(formId, ending)
  return kana + suffix
}

export const ROW_LABEL = {
  u: 'う段', i: 'い段', a: 'あ段', e: 'え段', o: 'お段',
  ta: '音便（た形）', te: '音便（て形）',
}

export const VOWEL_ROWS = [
  { id: 'a', kana: 'あ', label: 'あ段' },
  { id: 'i', kana: 'い', label: 'い段' },
  { id: 'u', kana: 'う', label: 'う段' },
  { id: 'e', kana: 'え', label: 'え段' },
  { id: 'o', kana: 'お', label: 'お段' },
]

// 一段: the 語幹 never changes; only the 語尾 is swapped.
export const ICHIDAN_SUFFIX = {
  'dictionary-form': 'る',
  'masu-form': 'ます',
  'masu-form-negative': 'ません',
  'masu-form-past': 'ました',
  'masu-form-past-negative': 'ませんでした',
  'nai-form': 'ない',
  'nakatta-form': 'なかった',
  'ta-form': 'た',
  'te-form': 'て',
  'potential-form': 'られる',
  'volitional-form': 'よう',
  'imperative-form': 'ろ',
  'conditional-form': 'れば',
  'passive-form': 'られる',
  'causative-form': 'させる',
}

// 不規則: する / 来る. The whole written ending is stored because the stem
// reading changes too (来る→来ます is くる→きます; 来ない is こない).
export const IRREGULAR_SUFFIX = {
  する: {
    'dictionary-form': 'する',
    'masu-form': 'します',
    'masu-form-negative': 'しません',
    'masu-form-past': 'しました',
    'masu-form-past-negative': 'しませんでした',
    'nai-form': 'しない',
    'nakatta-form': 'しなかった',
    'ta-form': 'した',
    'te-form': 'して',
    'potential-form': 'できる',
    'volitional-form': 'しよう',
    'imperative-form': 'しろ',
    'conditional-form': 'すれば',
    'passive-form': 'される',
    'causative-form': 'させる',
  },
  来る: {
    'dictionary-form': '来る',
    'masu-form': '来ます',
    'masu-form-negative': '来ません',
    'masu-form-past': '来ました',
    'masu-form-past-negative': '来ませんでした',
    'nai-form': '来ない',
    'nakatta-form': '来なかった',
    'ta-form': '来た',
    'te-form': '来て',
    'potential-form': '来られる',
    'volitional-form': '来よう',
    'imperative-form': '来い',
    'conditional-form': '来れば',
    'passive-form': '来られる',
    'causative-form': '来させる',
  },
}

// 音便 groups, in the standard teaching order: 促音便 (う・つ・る), 撥音便
// (む・ぶ・ぬ), イ音便 (く・ぐ), then す (不變音).
export const ONBIN_ORDER = ['う', 'つ', 'る', 'む', 'ぶ', 'ぬ', 'く', 'ぐ', 'す']

export const ONBIN_NOTE = {
  っ: '促音便（小 っ）',
  ん: '撥音便，後面接濁音 だ／で',
  い: 'イ音便',
  し: 'す行不變音',
}

export function onbinNote(formId, ending) {
  const f = godanParts(formId, ending)
  if (isOnbin(formId)) return ONBIN_NOTE[f.kana] ?? ''
  return ''
}

// The 音便 / 段 mapping for a (from, to) pair. This is the part that MUST change
// with 變形設置: 辭書形→て形 shows う、つ、る → って, ます形→て形 shows
// い、ち、り → って, ない形→て形 shows わ、た、ら → って, and a reverse pair
// shows って → い、ち、り. Returns null when no kana mapping is needed (both
// forms sit on the same 段 and only the 語尾 changes).
export function mappingLines(from, to) {
  const fOnbin = isOnbin(from)
  const tOnbin = isOnbin(to)
  const fRow = GODAN_ROW[from]
  const tRow = GODAN_ROW[to]
  // Same 段, only the polite ending changes: no kana mapping to show.
  if (!fOnbin && !tOnbin && fRow === tRow) return null
  const label = mappingLabel(from, to)

  // A plain 段 change: show the nine kana pairs in three readable rows.
  if (!fOnbin && !tOnbin) {
    const lines = []
    let chunk = []
    let waNote = ''
    for (const ending of GODAN_ENDINGS) {
      const f = godanParts(from, ending)
      const t = godanParts(to, ending)
      chunk.push(`${f.kana} → ${t.kana}`)
      if (ending === 'う' && (fRow === 'a' || tRow === 'a')) {
        waNote = 'う 結尾走「わ」，不是「あ」'
      }
      if (chunk.length === 3) {
        lines.push({ line: chunk.join('　'), note: '', label })
        chunk = []
      }
    }
    if (chunk.length) lines.push({ line: chunk.join('　'), note: '', label })
    if (waNote && lines[0]) lines[0].note = waNote
    return lines
  }

  // 音便: group by the resulting (or, in reverse, the original) 音便 ending.
  const groups = new Map()
  for (const ending of ONBIN_ORDER) {
    const f = godanParts(from, ending)
    const t = godanParts(to, ending)
    let key, member, note
    if (tOnbin && !fOnbin) {
      key = t.kana + t.suffix
      member = f.kana
      note = ONBIN_NOTE[t.kana] ?? ''
    } else if (fOnbin && !tOnbin) {
      key = f.kana + f.suffix
      member = t.kana
      note = ONBIN_NOTE[f.kana] ?? ''
    } else {
      key = t.kana + t.suffix
      member = f.kana + f.suffix
      note = f.suffix === t.suffix ? '' : '只換 た／て（濁音 だ／で）'
    }
    if (!groups.has(key)) groups.set(key, { members: [], note })
    const group = groups.get(key)
    if (!group.members.includes(member)) group.members.push(member)
    if (note && !group.note) group.note = note
  }

  const reverse = fOnbin && !tOnbin
  return [...groups.entries()].map(([key, group]) => ({
    line: reverse
      ? `${key} → ${group.members.join('、')}`
      : `${group.members.join('、')} → ${key}`,
    note: group.note,
    label,
  }))
}

export function mappingLabel(from, to) {
  return (isOnbin(from) || isOnbin(to)) ? '變形的音便如下：' : '假名對應如下：'
}

const ONBIN_SHORT_TAG = {
  っ: '促音便',
  ん: '撥音便',
  い: 'イ音便',
  し: '不變音',
}

// Structured mapping data for the visual grid / 音便 cards in 變形說明.
export function mappingData(from, to) {
  const fOnbin = isOnbin(from)
  const tOnbin = isOnbin(to)
  const fRow = GODAN_ROW[from]
  const tRow = GODAN_ROW[to]
  if (!fOnbin && !tOnbin && fRow === tRow) return null

  if (!fOnbin && !tOnbin) {
    const waWarning = fRow === 'a' || tRow === 'a'
    const items = GODAN_ENDINGS.map((ending) => {
      const f = godanParts(from, ending)
      const t = godanParts(to, ending)
      const warn = ending === 'う' && waWarning
      return { from: f.kana, to: t.kana, warn, tag: warn ? '非あ' : '' }
    })
    return {
      kind: 'row',
      label: '假名對應',
      items,
      note: waWarning ? 'う 結尾走「わ」，不是「あ」' : '',
    }
  }

  const groups = new Map()
  for (const ending of ONBIN_ORDER) {
    const f = godanParts(from, ending)
    const t = godanParts(to, ending)
    const voiced = VOICED_ENDINGS.has(ending)
    let key, member, tag
    if (tOnbin && !fOnbin) {
      key = t.kana + t.suffix
      member = f.kana
      tag = ONBIN_SHORT_TAG[t.kana] ?? ''
    } else if (fOnbin && !tOnbin) {
      key = f.kana + f.suffix
      member = t.kana
      tag = ONBIN_SHORT_TAG[f.kana] ?? ''
    } else {
      key = t.kana + t.suffix
      member = f.kana + f.suffix
      tag = ONBIN_SHORT_TAG[t.kana] ?? ''
    }
    if (!groups.has(key)) groups.set(key, { members: [], tag, voiced })
    const group = groups.get(key)
    if (!group.members.includes(member)) group.members.push(member)
    if (voiced) group.voiced = true
  }

  const reverse = fOnbin && !tOnbin
  return {
    kind: 'onbin',
    label: (fOnbin && tOnbin) ? 'た／て 對應' : '音便對應',
    rows: [...groups.entries()].map(([key, group]) => ({
      from: reverse ? [key] : group.members,
      to: reverse ? group.members : [key],
      line: reverse
        ? `${key} → ${group.members.join('、')}`
        : `${group.members.join('、')} → ${key}`,
      tag: group.tag,
      voiced: group.voiced,
    })),
  }
}

export function godanVowelShift(from, to) {
  const fRow = GODAN_ROW[from]
  const tRow = GODAN_ROW[to]
  if (isOnbin(from) || isOnbin(to) || fRow === tRow) return null
  return {
    from: fRow,
    to: tRow,
    fromLabel: ROW_LABEL[fRow],
    toLabel: ROW_LABEL[tRow],
  }
}

export function godanSteps(from, to) {
  const fRow = GODAN_ROW[from]
  const tRow = GODAN_ROW[to]
  const fSuffix = GODAN_SUFFIX[from]
  const tSuffix = GODAN_SUFFIX[to]
  const fOnbin = isOnbin(from)
  const tOnbin = isOnbin(to)

  if (fOnbin && tOnbin) {
    return [
      { kind: 'keep', text: '音便詞幹不變' },
      { kind: 'shift', text: from === 'ta-form' ? 'た→て・だ→で' : 'て→た・で→だ' },
    ]
  }
  if (fOnbin && !tOnbin) {
    const steps = [{ kind: 'shift', text: `音便還原 → ${ROW_LABEL[tRow]}` }]
    if (tSuffix) steps.push({ kind: 'add', prefix: '＋', text: suffixLabel(to) })
    return steps
  }
  if (!fOnbin && tOnbin) {
    const steps = []
    if (fSuffix) steps.push({ kind: 'remove', prefix: '去', text: suffixLabel(from) })
    steps.push({ kind: 'shift', text: '依音便換尾' })
    steps.push({ kind: 'add', prefix: '＋', text: suffixLabel(to) })
    return steps
  }
  if (fRow === tRow) {
    const steps = [{ kind: 'keep', text: `維持 ${ROW_LABEL[fRow]}` }]
    if (fSuffix) steps.push({ kind: 'remove', prefix: '去', text: suffixLabel(from) })
    if (tSuffix) steps.push({ kind: 'add', prefix: '＋', text: suffixLabel(to) })
    return steps
  }
  const steps = []
  if (fSuffix) steps.push({ kind: 'remove', prefix: '去', text: suffixLabel(from) })
  steps.push({ kind: 'shift', text: `${ROW_LABEL[fRow]} → ${ROW_LABEL[tRow]}` })
  if (tSuffix) steps.push({ kind: 'add', prefix: '＋', text: suffixLabel(to) })
  return steps
}

export function ichidanSteps(from, to) {
  const fs = ICHIDAN_SUFFIX[from]
  const ts = ICHIDAN_SUFFIX[to]
  if (fs === ts) {
    return [{ kind: 'same', text: `同形・不用變（皆為 ${fs}）` }]
  }
  return [
    { kind: 'keep', text: '語幹不動' },
    { kind: 'remove', prefix: '去', text: fs },
    { kind: 'add', prefix: '＋', text: ts },
  ]
}

export function irregularSteps() {
  return [{ kind: 'memorize', text: '不套用規律・整組記憶' }]
}

export function exceptionSteps() {
  return [{ kind: 'memorize', text: '個別記憶・勿套用常規' }]
}

// A generic rule line for a 五段 pair. The old generator used 読む as the only
// example, which gave wrong copy for other endings (e.g. 去「で」 for 買った).
// This describes the operation in terms of 段 / 音便 instead.
export function godanRule(from, to) {
  const fRow = GODAN_ROW[from]
  const tRow = GODAN_ROW[to]
  const fSuffix = GODAN_SUFFIX[from]
  const tSuffix = GODAN_SUFFIX[to]
  const fOnbin = isOnbin(from)
  const tOnbin = isOnbin(to)
  if (fOnbin && tOnbin) {
    return `音便詞幹不變，把語尾的「${suffixLabel(from)}」換成「${suffixLabel(to)}」。`
  }
  if (fOnbin && !tOnbin) {
    const base = `先將音便還原成 ${ROW_LABEL[tRow]}`
    return tSuffix ? `${base}，再接上「${suffixLabel(to)}」。` : `${base}，後面不再加語尾。`
  }
  const steps = []

  if (fSuffix) {
    steps.push(`去掉語尾「${suffixLabel(from)}」`)
  }
  if (tOnbin) {
    steps.push('把最後一個假名依音便表轉換')
  } else if (fRow !== tRow) {
    steps.push(`把最後一個假名由 ${ROW_LABEL[fRow]} 改成 ${ROW_LABEL[tRow]}`)
  } else {
    steps.push('最後一個假名不變')
  }
  if (tSuffix) {
    steps.push(`接上「${suffixLabel(to)}」`)
  } else {
    steps.push('後面不再加語尾')
  }
  return `${steps.join('，')}。`
}

export function ichidanRule(from, to) {
  const fs = ICHIDAN_SUFFIX[from]
  const ts = ICHIDAN_SUFFIX[to]
  if (fs === ts) {
    return `兩個形的語尾都是「${fs}」，寫法完全相同，不用變。`
  }
  return `語幹不動，去掉語尾「${fs}」，直接加「${ts}」。`
}

// --- Special annotations ---------------------------------------------------
// Every note carries the pair condition that makes it relevant, so a 變形說明
// page only prints the special cases that actually apply to its 從 / 到.
// Notes are scoped strictly to their own verb class so blocks don't repeat
// each other.

const A_ROW_FORMS = new Set(['nai-form', 'nakatta-form', 'passive-form', 'causative-form'])
const MASU_FORMS = new Set(['masu-form', 'masu-form-negative', 'masu-form-past', 'masu-form-past-negative'])
const LOOK_FORMS = new Set(['dictionary-form', 'masu-form', 'nai-form', 'ta-form', 'te-form', 'potential-form', 'imperative-form', 'conditional-form'])

const NOTES = [
  {
    c: 'warn',
    title: 'う 結尾改「わ」',
    body: '不接「あ」',
    example: '買う → 買わない',
    when: (f, t) => A_ROW_FORMS.has(f) || A_ROW_FORMS.has(t),
  },
  {
    c: 'tip',
    title: 'ぐ・む・ぶ・ぬ 接濁音',
    body: '音便後面用 だ／で，其餘用 た／て',
    example: '読む → 読んだ／読んで',
    when: (f, t) => isOnbin(f) || isOnbin(t),
  },
  {
    c: 'tip',
    title: 'ます形家族同在 い段',
    body: '只需替換禮貌語尾',
    example: 'ます → ません／ました',
    when: (f, t) => MASU_FORMS.has(f) && MASU_FORMS.has(t),
  },
  {
    c: 'warn',
    title: '看似二類的一類動詞',
    body: '帰る・切る・知る・入る・要る・走る 等走五段',
    example: '帰る → 帰ります／帰って',
    when: (f, t) => LOOK_FORMS.has(f) || LOOK_FORMS.has(t),
  },
]

export function specialNotes(from, to) {
  return NOTES
    .filter((note) => note.when(from, to))
    .map(({ c, title, body, example }) => ({ c, title, body, ...(example ? { example } : {}) }))
}

// Notes for the 一段 block: scoped strictly to 一段 rules.
export function ichidanNotes(from, to) {
  const notes = []
  if (ICHIDAN_SUFFIX[from] === ICHIDAN_SUFFIX[to]) {
    notes.push({
      c: 'warn',
      title: '兩形同形',
      body: '可能形與受身形皆為 られる',
      example: '食べられる',
    })
  }
  if (from === 'potential-form' || to === 'potential-form') {
    notes.push({
      c: 'tip',
      title: '口語「ら抜き」',
      body: '口語常見 食べれる，課本與考試寫 られる',
    })
  }
  if (from === 'imperative-form' || to === 'imperative-form') {
    notes.push({
      c: 'tip',
      title: '書面語「〜よ」',
      body: '除 〜ろ 外也常見 食べよ／見よ',
    })
  }
  if (from === 'volitional-form' || to === 'volitional-form') {
    notes.push({
      c: 'tip',
      title: '禮貌對應',
      body: '〜よう 的禮貌說法是 〜ましょう',
    })
  }
  return notes
}

// Notes for the 不規則 / 例外 blocks.
export function irregularNotes(from, to) {
  const notes = []
  if (from === 'potential-form' || to === 'potential-form') {
    notes.push({
      c: 'warn',
      title: 'する → できる',
      body: '「〜をする」助詞一併改 が',
      example: '無理をする → 無理ができる',
    })
    notes.push({
      c: 'tip',
      title: '来る 可能與受身同形',
      body: '兩者皆為 来られる（こられる）',
    })
  }
  if (from === 'causative-form' || to === 'causative-form' || from === 'passive-form' || to === 'passive-form') {
    notes.push({
      c: 'tip',
      title: 'する 三形區分',
      body: '使役 させる・受身 される・可能 できる',
    })
  }
  if (from === 'imperative-form' || to === 'imperative-form') {
    notes.push({
      c: 'tip',
      title: '命令形寫法',
      body: 'する 有 しろ／せよ；来る 為 来い（こい）',
    })
  }
  return notes
}

export function exceptionNotes(from, to) {
  const notes = []
  if (isOnbin(from) || isOnbin(to)) {
    notes.push({
      c: 'warn',
      title: '行く 是 か行例外',
      body: '走促音便，不是 行いた／行いて',
      example: '行く → 行った／行って',
    })
  }
  if (from === 'nai-form' || to === 'nai-form' || from === 'nakatta-form' || to === 'nakatta-form') {
    notes.push({
      c: 'warn',
      title: 'ある 的否定特例',
      body: '沒有「あらない」，直接用 ない／なかった',
      example: 'ある → ない',
    })
  }
  if (from === 'potential-form' || to === 'potential-form') {
    notes.push({
      c: 'warn',
      title: '「〜をする」助詞改 が',
      body: '可能形時 を 改為 が',
      example: '世話をする → 世話ができる',
    })
  }
  return notes
}

// Every ordered pair with 從 ≠ 到 — the 210 keys the generator must author.
export function orderedPairs() {
  const pairs = []
  for (const from of FORM_IDS) {
    for (const to of FORM_IDS) {
      if (from !== to) pairs.push({ from, to })
    }
  }
  return pairs
}
