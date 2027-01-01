import ms from 'milsymbol'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderSymbolSvg } from './milsymbolRenderer'

const sidc = '10031000141211020000'

describe('renderSymbolSvg', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders the example SIDC as a colored SVG by default', () => {
    const svg = renderSymbolSvg(sidc)
    expect(svg).toMatch(/^<svg\b[\s\S]*<path\b[\s\S]*<\/svg>$/)
    expect(svg).toContain('fill="rgb(')
    expect(svg).toBe(renderSymbolSvg(sidc, 'color'))
  })

  it('uses only black ink for print without changing subsequent color renders', () => {
    const color = renderSymbolSvg(sidc)
    const print = renderSymbolSvg(sidc, 'monochrome')
    expect(print).toContain('stroke="black"')
    expect(print).toContain('fill="none"')
    expect(print).not.toMatch(/(?:fill|stroke)="(?!black"|none")/)
    expect(renderSymbolSvg(sidc)).toBe(color)
  })

  it.each([undefined, null, 123, {}, '', ' ', sidc.slice(1), sidc + '0', 'x' + sidc.slice(1)])(
    'rejects malformed input %j',
    input => expect(renderSymbolSvg(input)).toBeNull(),
  )

  it('rejects a symbol that milsymbol cannot identify', () => {
    expect(renderSymbolSvg('9'.repeat(20))).toBeNull()
  })

  it('handles empty SVG output', () => {
    vi.spyOn(ms.Symbol.prototype, 'asSVG').mockReturnValueOnce('  ')
    expect(renderSymbolSvg(sidc)).toBeNull()
  })

  it('contains renderer exceptions', () => {
    vi.spyOn(ms.Symbol.prototype, 'asSVG').mockImplementationOnce(() => {
      throw new Error('SVG failed')
    })
    expect(renderSymbolSvg(sidc)).toBeNull()
  })
})

it.each(['color', 'monochrome'] as const)('escapes text amplifiers in %s SVG', mode => {
  const svg = renderSymbolSvg(sidc, mode, {
    uniqueDesignation: 'A<&>', higherFormation: 'Bravo', additionalInformation: 'Łódź',
  })
  expect(svg).toContain('A&lt;&amp;&gt;')
  expect(svg).toContain('Bravo')
  expect(svg).toContain('Łódź')
  expect(renderSymbolSvg(sidc, mode)).not.toContain('Bravo')
})
