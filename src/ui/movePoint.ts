import type { Point } from '../render/multipoint'

type Key = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey' | 'defaultPrevented' | 'isComposing'>

export function movePoint([x, y]: Point, event: Key): Point | undefined {
  if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented || event.isComposing) return
  const step = event.shiftKey ? 10 : 1
  switch (event.key) {
    case 'ArrowLeft': return [Math.max(8, x - step), y]
    case 'ArrowRight': return [Math.min(792, x + step), y]
    case 'ArrowUp': return [x, Math.max(8, y - step)]
    case 'ArrowDown': return [x, Math.min(492, y + step)]
  }
}
