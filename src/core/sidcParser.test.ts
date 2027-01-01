import { expect, it } from 'vitest'
import { parseSidc, safeParseSidc } from './sidcParser'

const sample = '10031000141211020000'

it('matches every field in docs/SIDC_REFERENCE.md', () => {
  expect(parseSidc(sample)).toEqual({
    version: '10', context: '0', standardIdentity: '3', symbolSet: '10',
    status: '0', hqTaskForceDummy: '0', amplifier: '14', entity: '12',
    entityType: '11', entitySubtype: '02', modifier1: '00', modifier2: '00',
  })
})

it('preserves every digit at each boundary, including leading zeros', () => {
  // Synthetic position markers, not doctrinal values.
  expect(Object.values(parseSidc('01234567890123456789'))).toEqual([
    '01','2','3','45','6','7','89','01','23','45','67','89',
  ])
})

it.each([0, 15, 19, 21, 30])('rejects length %i', length => {
  expect(() => parseSidc('0'.repeat(length))).toThrow(RangeError)
})

it.each(['A', ' ', '\n', '-', '０', '١'])('rejects %j', char => {
  expect(() => parseSidc(sample.slice(0, -1) + char)).toThrow(SyntaxError)
})

it('rejects numeric input without coercion', () => {
  // @ts-expect-error callers in JavaScript can pass numbers
  expect(() => parseSidc(Number(sample))).toThrow(TypeError)
})

it('safeParseSidc returns the same fields as parseSidc', () => {
  expect(safeParseSidc(sample)).toEqual({ ok: true, data: parseSidc(sample) })
})

it.each([null, undefined, Number(sample), {}, false])('safeParseSidc rejects non-string %j', value => {
  expect(safeParseSidc(value)).toEqual({ ok: false, error: 'SIDC_TYPE' })
})

it.each(['', sample.slice(1), sample + 'X', '0'.repeat(30)])('safeParseSidc checks length first for %j', value => {
  expect(safeParseSidc(value)).toEqual({ ok: false, error: 'SIDC_LENGTH' })
})

it.each(['X', ' ', '\n', '０', '١'])('safeParseSidc rejects %j at valid length', char => {
  expect(safeParseSidc(sample.slice(0, -1) + char)).toEqual({ ok: false, error: 'SIDC_CHARACTERS' })
})
