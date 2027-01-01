import ms from 'milsymbol'
import { safeParseSidc } from '../core/sidcParser'

export type RenderMode = 'color' | 'monochrome'

/** Returns null for malformed input, unsupported symbols or rendering failures. */
export function renderSymbolSvg(sidc: unknown, mode: RenderMode = 'color'): string | null {
  if (typeof sidc !== 'string' || !safeParseSidc(sidc).ok) return null

  try {
    const options = mode === 'monochrome' ? { monoColor: 'black', fill: false } : {}
    const symbol = new ms.Symbol(sidc, options)
    if (!symbol.isValid()) return null

    const svg = symbol.asSVG().trim()
    return svg || null
  } catch {
    return null
  }
}
