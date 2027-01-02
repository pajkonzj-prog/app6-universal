import { renderSymbolSvg } from '../render/milsymbolRenderer'
import { useMemo, useState } from 'react'
import { changeField } from '../core/sidcBuilder'
import { parseSidc, safeParseSidc, type SidcFields } from '../core/sidcParser'
import { loadDictionary, lookupSymbol, searchSymbols, type SymbolMatch } from '../i18n/loader'

function buildCandidate(fields: SidcFields, match: SymbolMatch) {
  if (match.section !== 'entities') {
    if (match.symbolSet !== fields.symbolSet) return null
    return changeField(fields, match.section === 'modifiers1' ? 'modifier1' : 'modifier2', match.code)
  }

  let sidc = changeField(fields, 'symbolSet', match.symbolSet)
  // Clear deeper levels even when selecting a parent of the current entity.
  const path = match.code.padEnd(6, '0')
  for (const [i, key] of (['entity', 'entityType', 'entitySubtype'] as const).entries()) {
    sidc = changeField(parseSidc(sidc), key, path.slice(i * 2, i * 2 + 2))
  }
  return sidc
}

export function selectMatch(fields: SidcFields, match: SymbolMatch) {
  return previewMatch(fields, match)?.sidc ?? null
}

export function previewMatch(fields: SidcFields, match: SymbolMatch) {
  try {
    const sidc = buildCandidate(fields, match)
    const svg = sidc && renderSymbolSvg(sidc)
    return sidc && svg ? { sidc, svg } : null
  } catch (error) {
    if (error instanceof RangeError) return null
    throw error
  }
}

const pageSize = 30

export function SymbolSearch({ lang, labels, code, defaultCode, onCode }: {
  lang: string
  labels: {
    search: string, noResults: string, moreResults: string, unavailable: string, otherSet: string
    fields: { entity: string, modifier1: string, modifier2: string }
  }
  code: string
  defaultCode: string
  onCode: (sidc: string) => void
}) {
  const [query, setQuery] = useState('')
  const dictionary = useMemo(() => loadDictionary(lang), [lang])
  const parsed = safeParseSidc(code)
  const fields = parsed.ok && parsed.data.version === dictionary.meta.sidcVersion
    ? parsed.data : parseSidc(defaultCode)
  const [limit, setLimit] = useState(pageSize)
  const [failed, setFailed] = useState('')
  const matches = useMemo(() => searchSymbols(dictionary, query), [dictionary, query])

  return <div className="mb-4 print:hidden">
    <label className="text-sm font-semibold">{labels.search}
      <input type="search" autoComplete="off" spellCheck={false} value={query}
        onChange={event => {
          setQuery(event.target.value)
          setLimit(pageSize)
          setFailed('')
        }}
        className="mt-2 block w-full rounded-lg border border-slate-300 bg-white p-3 font-normal focus:outline-teal-600" />
    </label>
    {query.trim() && (matches.length ? <ul className="mt-1 max-h-60 overflow-auto rounded-lg border bg-white">
      {matches.slice(0, limit).map(match => {
        const key = [match.symbolSet, match.section, match.code].join('-')
        const label = lookupSymbol(lang, dictionary.meta.standard, dictionary.meta.sidcVersion,
          match.symbolSet, match.section, match.code)
        const otherSet = match.section !== 'entities' && match.symbolSet !== fields.symbolSet
        const field = match.section === 'entities' ? 'entity'
          : match.section === 'modifiers1' ? 'modifier1' : 'modifier2'
        return <li key={key}>
          <button type="button" disabled={otherSet}
            className="w-full px-3 py-2 text-left hover:bg-teal-50 focus:bg-teal-50 disabled:text-slate-500"
            onClick={() => {
              const sidc = selectMatch(fields, match)
              if (!sidc) return setFailed(key)
              onCode(sidc)
              setQuery('')
              setFailed('')
            }}>
            <span lang={label?.language}>{match.entry.name} {match.entry.short}</span>
            <span className="block text-xs">
              {match.symbolSet} · {labels.fields[field]} {match.code} {otherSet && labels.otherSet}
            </span>
          </button>
          {failed === key && <p role="status" className="px-3">{labels.unavailable}</p>}
        </li>
      })}
      {matches.length > limit && <li>
        <button type="button" className="w-full p-2 text-teal-800"
          onClick={() => setLimit(limit + pageSize)}>{labels.moreResults}</button>
      </li>}
    </ul> : <p role="status">{labels.noResults}</p>)}
  </div>
}
