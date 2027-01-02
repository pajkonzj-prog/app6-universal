export type History<T> = { past: T[], present: T, future: T[], gesture?: symbol }
type Action<T> = 'undo' | 'redo' | { value: T, gesture?: symbol }

export function transition<T>(state: History<T>, action: Action<T>): History<T> {
  const { past, present, future } = state
  if (action === 'undo') {
    return past.length ? {
      past: past.slice(0, -1), present: past[past.length - 1], future: [present, ...future],
    } : state
  }
  if (action === 'redo') {
    return future.length ? {
      past: [...past, present], present: future[0], future: future.slice(1),
    } : state
  }
  const { value, gesture } = action
  if (Object.is(value, present)) return state
  const continuing = gesture !== undefined && gesture === state.gesture
  return {
    past: continuing ? past : [...past.slice(-49), present],
    present: value, future: [], gesture,
  }
}
