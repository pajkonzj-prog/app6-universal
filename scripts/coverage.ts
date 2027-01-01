import { parseSidc } from '../src/core/sidcParser'
import { renderSymbolSvg } from '../src/render/milsymbolRenderer'
import { selectMatch } from '../src/ui/SymbolSearch'
import type { Dictionary } from '../src/i18n/loader'

const sections = ['entities', 'modifiers1', 'modifiers2'] as const
type Section = typeof sections[number]
type Source = Record<Section, Record<string, Record<string, string>>> & {
  symbolSets: Record<string, string>
  meta: { sha: string, standards: string[], coverage: object }
  versions: Record<string, string>
}

function stats(total: number, missing: number) {
  const present = total - missing
  return { total, present, missing, percent: total ? Math.round(10000 * present / total) / 100 : null }
}

// Reference example from docs/SIDC_REFERENCE.md, with unspecified amplifier.
const base = { ...parseSidc('10031000141211020000'), amplifier: '00' }

export function report(db: Source, en: Dictionary, pl: Dictionary) {
  const rows = []
  const sourceGaps: string[] = []
  const unavailable: string[] = []
  const noSvg: string[] = []
  let total = 0, entities = 0, missingEn = 0, missingPl = 0
  for (const [language, dictionary] of Object.entries({ en, pl })) {
    const { meta } = dictionary
    if (meta.language !== language || !db.meta.standards.includes(meta.standard) ||
        meta.sidcVersion !== base.version || !Object.hasOwn(db.versions, meta.sidcVersion)) {
      throw new Error('Dictionary metadata mismatch: ' + language)
    }
    for (const [id, set] of Object.entries(dictionary.symbolSets)) {
      for (const section of sections) {
        for (const code of Object.keys(set[section])) {
          if (!Object.hasOwn(db[section][id] ?? {}, code)) sourceGaps.push([language, id, section, code].join('/'))
        }
      }
    }
  }

  for (const [id, label] of Object.entries(db.symbolSets)) {
    for (const section of sections) {
      const source = db[section][id]
      if (!source) sourceGaps.push(id + '/' + section)
      const codes = Object.keys(source ?? {})
      const coverage = (dictionary: Dictionary) => {
        const missing = codes.filter(code => !dictionary.symbolSets[id]?.[section]?.[code]?.name?.trim())
        return { ...stats(codes.length, missing.length), codes: missing }
      }
      const row = { id, label, section, en: coverage(en), pl: coverage(pl) }
      rows.push(row)
      total += codes.length
      missingEn += row.en.missing
      missingPl += row.pl.missing
      for (const code of codes) {
        if (!source[code].trim()) sourceGaps.push([id, section, code].join('/'))
        if (section !== 'entities') continue
        entities++
        let sidc
        try {
          sidc = selectMatch(base, { symbolSet: id, section, code,
            entry: { name: source[code], short: '', tags: [] } })
        } catch (error) {
          if (!(error instanceof RangeError && error.message === 'SIDC_OPTION')) throw error
        }
        if (!sidc) unavailable.push(id + '/' + code)
        else if (!renderSymbolSvg(sidc)) noSvg.push([id, code, sidc].join('/'))
      }
    }
  }
  return {
    source: db.meta, sourceGaps,
    en: stats(total, missingEn), pl: stats(total, missingPl),
    builder: { ...stats(entities, unavailable.length), unavailable },
    renderer: { ...stats(entities - unavailable.length, noSvg.length), noSvg },
    rows,
  }
}
