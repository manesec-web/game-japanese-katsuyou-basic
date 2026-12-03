// 學習 (grammar reference) helpers. Pure, except that the injected `library`
// supplies the dictionary verbs; the commands and views both call these, so no
// screen derives a rule or a list itself.
import { FORM_IDS, FORMS } from '../dict/forms.js'
import { highlightSegments, matchFormRanges } from './toc.js'

// Global visual cheat-sheet cards shown as a numbered list at the bottom of
// every 變形說明 page. Pure data: the view renders each item's rows, word
// chips, or concise line without deriving grammar rules.
export const RULE_TIPS = [
  {
    title: '五段「五個段」速記',
    kind: 'rows',
    rows: [
      { badge: 'あ段', tone: 'purple', text: 'ない形・受身・使役（買わない）' },
      { badge: 'い段', tone: 'purple', text: 'ます形家族（買います・ません）' },
      { badge: 'う段', tone: 'purple', text: '辭書形（買う）' },
      { badge: 'え段', tone: 'purple', text: '可能・命令・ば形（買える・買え）' },
      { badge: 'お段', tone: 'purple', text: '意向形（買おう）' },
    ],
  },
  {
    title: '三類動詞一句分清',
    kind: 'rows',
    rows: [
      { badge: '一類', tone: 'godan', text: '先換段或音便，再接語尾' },
      { badge: '二類', tone: 'ichidan', text: '語幹完全不動，只換 る 後的語尾' },
      { badge: '三類', tone: 'irregular', text: '僅 する／来る 兩詞，整組記憶' },
    ],
  },
  {
    title: '三大高頻陷阱',
    kind: 'rows',
    rows: [
      { badge: 'う → わ', tone: 'warn', text: '買う → 買わない（不是「買あない」）' },
      { badge: '行く', tone: 'warn', text: '行った／行って（走促音便，非「行いた」）' },
      { badge: '濁音', tone: 'warn', text: 'ぐ・む・ぶ・ぬ 音便後用 だ／で（読んだ・泳いで）' },
    ],
  },
  {
    title: '看似二類的一類動詞',
    kind: 'chips',
    chips: ['帰る', '切る', '知る', '入る', '要る', '走る', '減る', '滑る'],
    caption: '皆走五段變化（帰ります・帰らない・帰って）',
  },
  {
    title: '兩個必記特例',
    kind: 'rows',
    rows: [
      { badge: 'ある', tone: 'warn', text: '否定直接用 ない／なかった（沒有「あらない」）' },
      { badge: '〜する', tone: 'tip', text: '可能形是 できる；「〜をする」助詞改 が' },
    ],
  },
  {
    title: '反向還原技巧',
    kind: 'text',
    body: '從 た／て 倒推時，先還原音便（って → う／つ／る），再靠記住的辭書形判斷原字尾。',
  },
]

// The heading above the explanation: 從 {from} 到 {to} 的變形如下.
export function ruleTitle(fromId, toId) {
  const from = FORMS.find((form) => form.id === fromId)
  const to = FORMS.find((form) => form.id === toId)
  if (!from || !to) return ''
  return `從 ${from.name} 到 ${to.name} 的變形如下`
}

// The 到 dropdown lists every form except 從, so the two are never equal.
export function targetFormIds(fromId) {
  return FORM_IDS.filter((id) => id !== fromId)
}

// Look up the authored explanation for an ordered (from, to) pair. Returns the
// entry or null; a null entry is a data error that must not ship (see
// missingPairs), but while a pair is still being authored it renders a muted
// fallback in the view.
export function findRule(content, fromId, toId) {
  if (!Array.isArray(content)) return null
  return content.find((entry) => entry.from === fromId && entry.to === toId) ?? null
}

// Every ordered pair with 從 ≠ 到 that has no entry yet (15 × 14 = 210 pairs
// in total). The completeness test locks this at zero once authoring is done.
export function missingPairs(content) {
  const missing = []
  for (const from of FORM_IDS) {
    for (const to of FORM_IDS) {
      if (from === to) continue
      if (!findRule(content, from, to)) missing.push({ from, to })
    }
  }
  return missing
}

// Resolve the chosen example word (`{ lesson, index }`) back to a verb inside
// the library's lesson order, or null when the reference points nowhere.
export function exampleVerb(library, example) {
  if (!library || !example) return null
  if (!Number.isInteger(example.lesson) || !Number.isInteger(example.index)) return null
  const entry = library.getVerbs([example.lesson])[example.index]
  if (!entry) return null
  return { lesson: entry.lesson, verb: entry.verb }
}

// Every verb in the dictionary, one row each, in lesson order then JSON order.
// `index` is the verb's position inside its lesson — the reference the
// `rule.selectExample` command stores and `exampleVerb` resolves.
export function exampleRows(library) {
  if (!library) return []
  const rows = []
  for (const lesson of library.verbLessons()) {
    library.getVerbs([lesson]).forEach(({ verb }, index) => {
      rows.push({ lesson, index, verb })
    })
  }
  return rows
}

// Group the example rows by lesson for the 選字 screen, and filter them by the
// search query. The list shows the given form (the current 從), not always the
// dictionary form: a row matches when the query appears in that form's `vol`,
// in its `japanese` reading (a Latin query converted to kana first), or in the
// lesson number; the matched word is painted red — the same rules 單詞目錄 uses.
// Lessons with no surviving row leave no heading.
export function exampleGroups(rows, query = '', formId = 'dictionary-form') {
  const needle = (query ?? '').trim()
  const groups = []
  for (const row of rows ?? []) {
    const form = row?.verb?.[formId]
    const vol = typeof form?.vol === 'string' ? form.vol : ''
    const japanese = typeof form?.japanese === 'string' ? form.japanese : ''
    let ranges = []
    if (needle) {
      ranges = matchFormRanges(needle, vol, japanese)
      const lessonMatch = String(row.lesson).includes(needle)
      if (ranges.length === 0 && !lessonMatch) continue
    }
    const parts = highlightSegments(vol, ranges)
    let group = groups[groups.length - 1]
    if (!group || group.lesson !== row.lesson) {
      group = { lesson: row.lesson, rows: [] }
      groups.push(group)
    }
    group.rows.push({ ...row, parts })
  }
  return groups
}
