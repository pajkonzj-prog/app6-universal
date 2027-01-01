import { useMemo, useState } from 'react'
import { changeField } from '../core/sidcBuilder'
import { parseSidc, safeParseSidc, type SidcFields } from '../core/sidcParser'
import { loadDictionary, searchSymbols, type SymbolMatch } from '../i18n/loader'

export function selectMatch(fields: SidcFields, match: SymbolMatch) {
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

export function SymbolSearch({ lang, labels, code, defaultCode, onCode }: {
  lang: string
  labels: { search: string, noResults: string }
  code: string
  defaultCode: string
  onCode: (sidc: string) => void
}) {
  const [query, setQuery] = useState('')
  const dictionary = useMemo(() => loadDictionary(lang), [lang])
  const parsed = safeParseSidc(code)
  const fields = parsed.ok && parsed.data.version === dictionary.meta.sidcVersion
    ? parsed.data : parseSidc(defaultCode)
  const matches = searchSymbols(dictionary, query).filter(match =>
    match.section === 'entities' || match.symbolSet === fields.symbolSet)

  return <div className="mb-4 print:hidden">
    <label className="text-sm font-semibold">{labels.search}
      <input type="search" autoComplete="off" spellCheck={false} value={query}
        onChange={event => setQuery(event.target.value)}
        className="mt-2 block w-full rounded-lg border border-slate-300 bg-white p-3 font-normal focus:outline-teal-600" />
    </label>
    {query.trim() && (matches.length ? <ul className="mt-1 max-h-60 overflow-auto rounded-lg border bg-white">
      {matches.map(match => <li key={[match.symbolSet, match.section, match.code].join('-')}>
        <button type="button" className="w-full px-3 py-2 text-left hover:bg-teal-50 focus:bg-teal-50"
          onClick={() => {
            const sidc = selectMatch(fields, match)
            if (sidc) onCode(sidc)
            setQuery('')
          }}>
          {match.entry.name}
        </button>
      </li>)}
    </ul> : <p role="status">{labels.noResults}</p>)}
  </div>
}
