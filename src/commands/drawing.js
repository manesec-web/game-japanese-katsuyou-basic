// Whiteboard replay command for the dictionary reader.
import { resolveDrawing } from '../study/whiteboard.js'

export function specs() {
  function replayable(session) {
    if (session.screen !== 'reader' || session.items.length === 0) return false
    if (session.settings?.dict?.hideAnimation) return false
    const current = session.items[session.index]
    return Boolean(resolveDrawing(current?.verb))
  }

  return [
    {
      id: 'drawing.replay',
      params: [],
      enabled: replayable,
      run: (session) => {
        session.drawing.replay += 1
        return { replay: session.drawing.replay }
      },
    },
  ]
}
