import { expect, it } from 'vitest'
import { renderSymbolSvg } from '../render/milsymbolRenderer'
import { prepareSymbol, printDensity, printSize } from './exportSymbol'

const sidc = '10031000141211020000'

it.each(['color', 'monochrome'] as const)('preserves the %s preview and names it without user text', mode => {
  const text = { uniqueDesignation: '1/2', higherFormation: 'Łódź', additionalInformation: 'A&B' }
  const symbol = prepareSymbol(sidc, mode, text)
  expect(symbol?.svg).toEqual(renderSymbolSvg(sidc, mode, text))
  expect(symbol?.svg).toContain('A&amp;B')
  expect(symbol?.filename).toBe(`${sidc}-${mode}`)
})

it.each(['abc', '9'.repeat(20)])('rejects invalid or unsupported SIDC %s', code => {
  expect(prepareSymbol(code, 'color')).toBeNull()
})

it('scales fractional viewBox dimensions from 96 to 300 dpi independently of origin', () => {
  expect(printSize('<svg viewBox="-20 5.5 96 48.5"/>')).toEqual({ width: 300, height: 152 })
  expect(() => printSize('<svg viewBox="0 0 0 1"/>')).toThrow()
})

it.each([true, false])('writes one valid pHYs before IDAT (existing density: %s)', async existing => {
  const header = new Uint8Array(8)
  const old = existing ? new Blob([Uint8Array.of(0, 0, 0, 9), 'pHYs', new Uint8Array(13)]) : ''
  const idat = new Blob([new Uint8Array(4), 'IDAT', new Uint8Array(4)])
  const png = await printDensity(new Blob([header, old, idat]))
  const bytes = new DataView(await png.arrayBuffer())
  expect(bytes.byteLength).toBe(8 + 21 + idat.size)
  expect(await png.slice(12, 16).text()).toBe('pHYs')
  expect(bytes.getUint32(16)).toBe(11811)
  expect(bytes.getUint32(20)).toBe(11811)
  expect(bytes.getUint8(24)).toBe(1)
  expect(bytes.getUint32(25)).toBe(0x78a53f76)
  expect(await png.slice(29).text()).toBe(await idat.text())
})
