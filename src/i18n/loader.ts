import en from '../../locales/en/symbols.json'
import pl from '../../locales/pl/symbols.json'

export interface SymbolEntry {
  name: string
  short: string
  tags: string[]
}

const sections = ['entities', 'modifiers1', 'modifiers2'] as const
type Section = typeof sections[number]
type SymbolSet = Record<Section, Record<string, SymbolEntry>>

export interface Dictionary {
  meta: { schemaVersion: number; language: string; standard: string; sidcVersion: string }
  symbolSets: Record<string, SymbolSet>
}

const dictionaries = new Map<string, Dictionary>([['en', en], ['pl', pl]])

export function loadDictionary(locale: string): Dictionary {
  const language = locale.trim().toLowerCase().split(/[-_]/)[0]
  const local = dictionaries.get(language)
  if (!local || local === en) return en

  const symbolSets: Dictionary['symbolSets'] = { ...en.symbolSets }
  for (const [id, set] of Object.entries(local.symbolSets)) {
    const base = symbolSets[id]
    symbolSets[id] = {
      entities: { ...base?.entities, ...set.entities },
      modifiers1: { ...base?.modifiers1, ...set.modifiers1 },
      modifiers2: { ...base?.modifiers2, ...set.modifiers2 },
    }
  }
  return { meta: local.meta, symbolSets }
}

function normalize(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('ł', 'l')
}

export interface SymbolMatch {
  symbolSet: string
  section: Section
  code: string
  entry: SymbolEntry
}

export function searchSymbols(dictionary: Dictionary, query: string): SymbolMatch[] {
  const needle = normalize(query.trim())
  const matches: SymbolMatch[] = []
  if (!needle) return matches

  for (const [symbolSet, set] of Object.entries(dictionary.symbolSets)) {
    for (const section of sections) {
      for (const [code, entry] of Object.entries(set[section])) {
        if ([entry.name, entry.short, ...entry.tags].some(field => normalize(field).includes(needle))) {
          matches.push({ symbolSet, section, code, entry })
        }
      }
    }
  }
  return matches
}

// Keep the language of each entry so an English fallback is never attributed to PL.
export function lookupSymbol(locale: string, standard: string, version: string,
  set: string, section: Section, code: string) {
  const language = locale.trim().toLowerCase().split(/[-_]/)[0]
  for (const key of new Set([language, 'en'])) {
    const dictionary = dictionaries.get(key)
    if (dictionary?.meta.standard !== standard || dictionary.meta.sidcVersion !== version) continue
    const entry = dictionary.symbolSets[set]?.[section]?.[code]
    if (entry) return { language: dictionary.meta.language, entry }
  }
}
