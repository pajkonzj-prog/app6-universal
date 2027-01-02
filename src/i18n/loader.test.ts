import { expect, it } from 'vitest'
import en from '../../locales/en/symbols.json'
import pl from '../../locales/pl/symbols.json'
import db from '../data/symbols-master.json'
import { loadDictionary, searchSymbols, type Dictionary } from './loader'

const polish = loadDictionary(' PL-pl ')

it('falls back to English for unsupported locales', () => {
  expect(loadDictionary('fr-CA')).toEqual(en)
  expect(loadDictionary('constructor')).toEqual(en)
})

it('fills missing entries without overwriting translations or mixing sectors', () => {
  const set = polish.symbolSets['10']
  expect(set.modifiers1['24']).toEqual(en.symbolSets['10'].modifiers1['24'])
  expect(set.modifiers1['10']).toEqual(pl.symbolSets['10'].modifiers1['10'])
  expect(set.modifiers2['10']).toEqual(pl.symbolSets['10'].modifiers2['10'])
  expect(searchSymbols(polish, 'eod')).toContainEqual(
    expect.objectContaining({ symbolSet: '10', section: 'modifiers1', code: '24' }),
  )
  expect(searchSymbols(loadDictionary('en'), 'piechota')[0].entry).toEqual(en.symbolSets['10'].entities['1211'])
})

it.each([' czolg CIEZKI ', 'Czołg ciężki'.normalize('NFD'), 'pojazd gasienicowy'])(
  'matches names and tags without changing display text for %s', query => {
    expect(searchSymbols(polish, query)).toMatchObject([
      { symbolSet: '15', section: 'entities', code: '120203', entry: { name: 'Czołg ciężki' } },
    ])
  },
)

it('matches abbreviations and ignores blank queries', () => {
  expect(searchSymbols(polish, 'c2')).toContainEqual(
    expect.objectContaining({ symbolSet: '10', section: 'modifiers1', code: '10' }),
  )
  expect(searchSymbols(polish, '   ')).toEqual([])
})

for (const dictionary of [en, pl] as Dictionary[]) {
  it('checks dictionary keys and metadata against JMSML for ' + dictionary.meta.language, () => {
    expect(dictionary.meta).toMatchObject({ schemaVersion: 1, standard: en.meta.standard, sidcVersion: en.meta.sidcVersion })
    expect(db.meta.standards).toContain(dictionary.meta.standard)
    expect(db.versions).toHaveProperty(dictionary.meta.sidcVersion)
    for (const [id, set] of Object.entries(dictionary.symbolSets)) {
      expect(db.symbolSets).toHaveProperty(id)
      for (const section of ['entities', 'modifiers1', 'modifiers2'] as const) {
        const source: Record<string, Record<string, string>> = db[section]
        for (const [code, entry] of Object.entries(set[section])) {
          expect(code).toMatch(section === 'entities' ? /^(?:\d{2}){1,3}$/ : /^\d{2}$/)
          expect(source[id]).toHaveProperty(code)
          expect(entry.name.trim()).not.toBe('')
          expect(entry.short).toBeTypeOf('string')
          expect(entry.tags.every(tag => typeof tag === 'string')).toBe(true)
        }
      }
    }
  })
}

it('covers every JMSML dictionary key at the recorded revision', () => {
  expect(en.meta.sourceSha).toBe(db.meta.sha)
  const sets: Dictionary['symbolSets'] = en.symbolSets
  expect(Object.keys(sets).sort()).toEqual(Object.keys(db.symbolSets).sort())
  for (const [id, set] of Object.entries(sets)) {
    for (const section of ['entities', 'modifiers1', 'modifiers2'] as const) {
      const source: Record<string, Record<string, string>> = db[section]
      expect(Object.keys(set[section]).sort()).toEqual(Object.keys(source[id]).sort())
    }
  }
})

it('keeps Polish terms, abbreviations and synonyms separate across sets', () => {
  expect(polish.symbolSets['10'].entities['1103']).toEqual({
    name: 'Współpraca cywilno-wojskowa', short: 'CIMIC', tags: [],
  })
  expect(searchSymbols(polish, 'krzywa glebokosci')).toContainEqual(
    expect.objectContaining({ symbolSet: '46', section: 'entities', code: '120103' }),
  )
  expect(polish.symbolSets['10'].entities['1505'].name).toBe('Walka radioelektroniczna')
  expect(polish.symbolSets['51'].modifiers1['16'].name).toBe('Wczesne ostrzeganie')
})

it.each([
  ['pl', 'MECH INF', 'Piechota zmechanizowana'],
  ['pl', 'mechanized infantry', 'Piechota zmechanizowana'],
  ['en', 'PZMECH', 'Armored/Mechanized/Tracked Infantry'],
  ['en', 'zmech', 'Armored/Mechanized/Tracked Infantry'],
  ['en', 'piechota zmechanizowana', 'Armored/Mechanized/Tracked Infantry'],
])('ranks exact bilingual matches once in %s for %s', (lang, query, name) => {
  const results = searchSymbols(loadDictionary(lang), query)
  expect(results[0]).toMatchObject({
    symbolSet: '10', section: 'entities', code: '121102', entry: { name },
  })
  const keys = results.map(row => [row.symbolSet, row.section, row.code].join('/'))
  expect(new Set(keys).size).toBe(results.length)
})

it('preserves distinct sectors and symbol sets for a shared abbreviation', () => {
  const rows = searchSymbols(loadDictionary('en'), 'ASW')
  expect(rows).toEqual(expect.arrayContaining([
    expect.objectContaining({ symbolSet: '01', section: 'entities', code: '110118' }),
    expect.objectContaining({ symbolSet: '01', section: 'modifiers1', code: '22' }),
    expect.objectContaining({ symbolSet: '10', section: 'modifiers1', code: '74' }),
  ]))
})

it('resolves AAP-6 terms by context and preserves bilingual search', () => {
  expect(polish.symbolSets['25'].entities['1303'].name).toBe('Punkt odniesienia')
  expect(polish.symbolSets['01'].entities['110111'].name).toBe('Rozpoznanie powietrzne')
  expect(polish.symbolSets['10'].entities['120601']).toEqual(en.symbolSets['10'].entities['120601'])
  for (const query of ['przeciuderzenie', 'kontratak', 'counterattack']) {
    expect(searchSymbols(polish, query)[0]).toMatchObject({
      symbolSet: '25', section: 'entities', code: '3406', entry: { name: 'Przeciuderzenie' },
    })
  }
})

it('matches words in any order across aliases of a single symbol', () => {
  const dictionary = loadDictionary('en')
  const target = en.symbolSets['10'].entities['121102']
  for (const query of ['infantry   armored', 'zmechanizowana\tpiechota', 'PZMECH tracked']) {
    expect(searchSymbols(dictionary, query).filter(row => row.entry === target)).toHaveLength(1)
  }
  expect(searchSymbols(dictionary, 'PZMECH nonexistent')).toEqual([])
})

it('ranks exact and contiguous phrases above scattered words', () => {
  const entries = ['blue fast truck', 'big blue truck', 'blue truck']
    .map(name => ({ name, short: '', tags: [] }))
  const dictionary = { meta: en.meta, symbolSets: {
    test: { entities: { a: entries[0], b: entries[1], c: entries[2] }, modifiers1: {}, modifiers2: {} },
  } }
  expect(searchSymbols(dictionary, 'blue  truck').map(row => row.code)).toEqual(['c', 'b', 'a'])
})
