import { expect, it } from 'vitest'
import { parseSymbolHash, symbolHash } from './symbolUrl'

const sidc = '10031000141211020000'
const base = '#sidc=' + sidc

it('round-trips all amplifiers in the fragment', () => {
  const text = {
    uniqueDesignation: '1/2 + Łódź & #3',
    higherFormation: ' Żółć = 50%? ',
    additionalInformation: 'ą'.repeat(40),
  }
  const hash = symbolHash(sidc, text)
  expect(hash.startsWith(base)).toBe(true)
  expect(hash).not.toContain('?')
  expect(parseSymbolHash(hash)).toEqual({ sidc, text })
})

it('omits empty fields and accepts a SIDC alone', () => {
  expect(symbolHash(sidc, { higherFormation: '' })).toBe(base)
  for (const hash of [base, base + '&uniqueDesignation=']) {
    expect(parseSymbolHash(hash)).toEqual({ sidc, text: {} })
  }
})

it.each([
  '', '#', '?sidc=' + sidc, '#higherFormation=A', '#sidc=123',
  '#sidc=' + '9'.repeat(20), base + '&sidc=' + sidc, base + '&unknown=x',
  base + '&higherFormation=a&higherFormation=b', base + '&uniqueDesignation',
  ...['%', '%FF', '%0A', '%00', 'a=b', 'ą'.repeat(41), 'a'.repeat(2049)]
    .map(value => base + '&additionalInformation=' + value),
])('rejects invalid fragments atomically (%#)', hash => {
  expect(parseSymbolHash(hash)).toBeNull()
})
