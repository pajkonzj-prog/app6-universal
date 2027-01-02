import { expect, it } from 'vitest'
import { transition, type History } from './history'

const initial: History<number> = { past: [], present: 0, future: [] }

it('groups one drag and restores its final position on redo', () => {
  const gesture = Symbol()
  const moved = transition(transition(initial, { value: 1, gesture }), { value: 2, gesture })
  const next = transition(moved, { value: 3, gesture: Symbol() })
  const back = transition(next, 'undo')
  expect(back.present).toBe(2)
  expect(transition(back, 'undo').present).toBe(0)
  expect(transition(back, 'redo').present).toBe(3)
})

it('preserves redo on no-op and discards it on a new edit', () => {
  const back = transition(transition(initial, { value: 1 }), 'undo')
  expect(transition(back, { value: 0 })).toBe(back)
  expect(transition(back, { value: 2 }).future).toEqual([])
  expect(transition(initial, 'undo')).toBe(initial)
  expect(transition(initial, 'redo')).toBe(initial)
})

it('keeps at most 50 edits', () => {
  let state = initial
  for (let value = 1; value <= 60; value++) state = transition(state, { value })
  expect(state.past).toHaveLength(50)
  expect(state.past[0]).toBe(10)
})
