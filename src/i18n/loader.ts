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

type IndexedMatch = { match: SymbolMatch, terms: string[] }
const indexes = new WeakMap<Dictionary, IndexedMatch[]>()

function searchIndex(dictionary: Dictionary) {
  const cached = indexes.get(dictionary)
  if (cached) return cached

  // loadDictionary already includes every EN key. Add aliases without replacing display labels.
  const rows: IndexedMatch[] = []
  for (const [symbolSet, set] of Object.entries(dictionary.symbolSets)) {
    for (const section of sections) {
      for (const [code, entry] of Object.entries(set[section])) {
        const terms = new Set([entry.name, entry.short, ...entry.tags].filter(Boolean).map(normalize))
        for (const source of dictionaries.values()) {
          if (source.meta.standard !== dictionary.meta.standard ||
              source.meta.sidcVersion !== dictionary.meta.sidcVersion) continue
          const local = source.symbolSets[symbolSet]?.[section]?.[code]
          if (!local || local === entry) continue
          for (const field of [local.name, local.short, ...local.tags]) {
            if (field) terms.add(normalize(field))
          }
        }
        rows.push({ match: { symbolSet, section, code, entry }, terms: [...terms] })
      }
    }
  }
  indexes.set(dictionary, rows)
  return rows
}

export function searchSymbols(dictionary: Dictionary, query: string): SymbolMatch[] {
  const needle = normalize(query.trim()).replace(/\s+/gu, ' ')
  if (!needle) return []
  const words = [...new Set(needle.split(' '))]
  const unordered: SymbolMatch[] = []
  const exact: SymbolMatch[] = []
  const partial: SymbolMatch[] = []
  for (const { match, terms } of searchIndex(dictionary)) {
    if (terms.includes(needle)) exact.push(match)
    else if (terms.some(term => term.includes(needle))) partial.push(match)
    else if (words.length > 1 && words.every(word => terms.some(term => term.includes(word)))) {
      unordered.push(match)
    }
  }
  return exact.concat(partial, unordered)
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
