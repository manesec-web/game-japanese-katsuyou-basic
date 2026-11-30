// Session state. Plain data only; commands perform the transitions.
import { defaultSettings } from '../dict/settings.js'
import { createResults } from '../study/results.js'

export const SCREENS = ['loading', 'home', 'picker', 'reader', 'toc', 'card', 'quiz', 'settings', 'learn', 'rule', 'example']
export const MODES = ['dict', 'card', 'quiz']

export function createSession() {
  return {
    screen: 'loading',
    mode: 'dict',
    // `download` feeds the loading bar while dict/vol.bin is streaming: `base`
    // is the verified percentage when the attempt started, `loaded` / `total`
    // are bytes, and `done` means the bytes have arrived and the bar holds at
    // 100 while the extracted lessons are verified.
    boot: {
      checked: 0,
      total: 0,
      done: false,
      error: null,
      running: false,
      download: { base: 0, loaded: 0, total: 0, done: false },
    },
    lessons: [],
    settings: defaultSettings(),
    // Theme: `value` is the theme in force and `source` says whether it came
    // from a stored user choice or from the OS preference. main.js resolves the
    // start value and applies it to the document root.
    theme: { value: 'light', source: 'system' },
    items: [],
    index: 0,
    flipped: false,
    answer: { input: '', wrong: 0, revealed: false, verdict: null },
    // Per-run tally and the flag that swaps in the completion screen.
    results: createResults(),
    finished: false,
    // Quiz only: error_usage items held out of the active queue by 跳過錯誤的
    // 單詞, so a mid-run toggle can put them back at the tail.
    quizSkipped: [],
    // Audio playback: `verified` remembers which lesson bins were sha256-checked
    // this session (reset on reload), `states` maps a clickable target id to
    // its transient visual state ('downloading' | 'playing'), and `hint` is the
    // transient 「該音頻暫時無法播放」 toast text.
    audio: { verified: {}, states: {}, hint: null },
    // Whiteboard replay sequence counter: incrementing triggers an animated
    // redraw of the current dictionary word's Rough.js whiteboard.
    drawing: { replay: 0 },
    // 單詞目錄 one-shot search prefill, set by a URL deep link and consumed by
    // the view on mount. `prefill` is the raw query (romaji/kana/kanji) or null.
    toc: { prefill: null },
    // 學習 (grammar reference) screen state. Transient: `from` / `to` are the
    // 從 / 到 choices on the 變形說明 page and `example` is the chosen example
    // word as `{ lesson, index }` (null until the user picks one in 選字).
    // `returnTo` names the screen 變形說明 goes back to (學習目錄 or the
    // dictionary reader). The two scroll values are one-shot scroll memories:
    // `ruleScrollTop` is where 選字 was opened from, so returning to 變形說明
    // lands there instead of at the top; `scrollToExample` is a one-shot flag
    // set by `rule.openFromReader` so jumping from 變形原理 scrolls straight
    // to 例如; `readerScrollTop` is where 變形原理 was pressed, and
    // `readerRestore` is the consumed copy for the reader.
    rule: {
      from: 'masu-form',
      to: 'dictionary-form',
      example: null,
      returnTo: 'learn',
      ruleScrollTop: null,
      scrollToExample: false,
      readerScrollTop: null,
      readerRestore: null,
      demoReplay: 0,
    },
  }
}
