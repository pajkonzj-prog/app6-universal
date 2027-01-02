import { expect, it } from 'vitest'
import { movePoint } from './movePoint'

const event = { key: 'ArrowLeft', shiftKey: false, altKey: false, ctrlKey: false,
  metaKey: false, defaultPrevented: false, isComposing: false }

it('moves one grid unit or ten with Shift and respects the JSON bounds', () => {
  expect(movePoint([20, 20], event)).toEqual([19, 20])
  expect(movePoint([20, 20], { ...event, key: 'ArrowDown', shiftKey: true })).toEqual([20, 30])
  expect(movePoint([8, 8], event)).toEqual([8, 8])
  expect(movePoint([10, 10], { ...event, key: 'ArrowUp', shiftKey: true })).toEqual([10, 8])
  expect(movePoint([791, 492], { ...event, key: 'ArrowRight', shiftKey: true })).toEqual([792, 492])
  expect(movePoint([792, 492], { ...event, key: 'ArrowDown' })).toEqual([792, 492])
})

it('leaves navigation, composition and reserved shortcuts alone', () => {
  for (const flag of ['ctrlKey', 'metaKey', 'altKey', 'isComposing', 'defaultPrevented']) {
    expect(movePoint([20, 20], { ...event, [flag]: true })).toBeUndefined()
  }
  expect(movePoint([20, 20], { ...event, key: 'Tab' })).toBeUndefined()
})
