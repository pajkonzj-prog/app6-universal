import ms from 'milsymbol'
import { safeParseSidc } from '../core/sidcParser'

export type RenderMode = 'color' | 'monochrome'

export const textKeys = ['uniqueDesignation', 'higherFormation', 'additionalInformation'] as const
export type SymbolText = Partial<Record<typeof textKeys[number], string>>

/** Returns null for malformed input, unsupported symbols or rendering failures. */
export function renderSymbolSvg(sidc: unknown, mode: RenderMode = 'color', text: SymbolText = {}): string | null {
  if (typeof sidc !== 'string' || !safeParseSidc(sidc).ok) return null

  try {
    const options = mode === 'monochrome' ? { monoColor: 'black', fill: false } : {}
    const symbol = new ms.Symbol(sidc, {
      ...options,
      uniqueDesignation: text.uniqueDesignation ?? '',
      higherFormation: text.higherFormation ?? '',
      additionalInformation: text.additionalInformation ?? '',
    })
    if (!symbol.isValid()) return null

    const svg = symbol.asSVG().trim()
    return svg || null
  } catch {
    return null
  }
}
