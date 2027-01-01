import { renderSymbolSvg, textKeys, type SymbolText } from '../render/milsymbolRenderer'
import { safeParseSidc } from './sidcParser'

export const textLimit = 40
type SymbolState = { sidc: string, text: SymbolText }

export function symbolHash(sidc: string, text: SymbolText = {}) {
  const params = new URLSearchParams({ sidc })
  for (const key of textKeys) {
    const value = text[key]
    if (value) params.set(key, value)
  }
  return '#' + params.toString()
}

export function parseSymbolHash(hash: string): SymbolState | null {
  if (!hash.startsWith('#') || hash.length > 2048) return null
  const text: SymbolText = {}
  const seen = new Set<string>()
  let sidc = ''
  try {
    for (const pair of hash.slice(1).split('&')) {
      const [name, raw, extra] = pair.split('=')
      if (raw === undefined || extra !== undefined || seen.has(name)) return null
      seen.add(name)
      // URLSearchParams tolerates broken escapes and malformed UTF-8.
      const value = decodeURIComponent(raw.replaceAll('+', ' '))
      if (name === 'sidc') {
        sidc = value
        continue
      }
      const key = textKeys.find(k => k === name)
      if (!key || value.length > textLimit || /[\p{Cc}\p{Cs}]/u.test(value)) return null
      if (value) text[key] = value
    }
  } catch {
    return null
  }
  if (!safeParseSidc(sidc).ok || !renderSymbolSvg(sidc)) return null
  return { sidc, text }
}
