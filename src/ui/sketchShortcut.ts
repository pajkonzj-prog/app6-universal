type Keys = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey' | 'isComposing' | 'defaultPrevented'>

export function sketchShortcut(event: Keys, editing: boolean) {
  if (editing || event.defaultPrevented || event.isComposing || !event.ctrlKey ||
      event.altKey || event.shiftKey || event.metaKey) return
  switch (event.key.toLowerCase()) {
    case 'z': return 'undo'
    case 'y': return 'redo'
  }
}
