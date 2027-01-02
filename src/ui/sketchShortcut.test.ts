import { expect, it } from 'vitest'
import { sketchShortcut } from './sketchShortcut'

const ctrl = { key: 'z', ctrlKey: true, altKey: false, shiftKey: false,
  metaKey: false, isComposing: false, defaultPrevented: false }

it('matches only Ctrl+Z and Ctrl+Y, including Caps Lock', () => {
  expect(sketchShortcut(ctrl, false)).toBe('undo')
  expect(sketchShortcut({ ...ctrl, key: 'Y' }, false)).toBe('redo')
  expect(sketchShortcut(ctrl, true)).toBeUndefined()
  for (const change of [{ key: 'x' }, { ctrlKey: false }, { altKey: true }, { shiftKey: true },
    { metaKey: true }, { isComposing: true }, { defaultPrevented: true }]) {
    expect(sketchShortcut({ ...ctrl, ...change }, false)).toBeUndefined()
  }
})
