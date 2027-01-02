import { useMemo, useState } from 'react'
import { changeField, choices } from '../core/sidcBuilder'
import { parseSidc } from '../core/sidcParser'
import { loadDictionary, lookupSymbol } from '../i18n/loader'
import { previewMatch } from './SymbolSearch'
import type en from '../../locales/en/ui.json'

const pageSize = 12

export function visualPage(lang: string, defaultCode: string, identity: string, set: string, start: number) {
  const fields = parseSidc(changeField(parseSidc(defaultCode), 'standardIdentity', identity))
  const { symbolSets, meta } = loadDictionary(lang)
  const codes = Object.keys(symbolSets[set]?.entities ?? {}).sort()
  const items = []
  for (let i = start; i < codes.length; i++) {
    const code = codes[i]
    const label = lookupSymbol(lang, meta.standard, meta.sidcVersion, set, 'entities', code)
    if (!label) continue
    const preview = previewMatch(fields, { symbolSet: set, section: 'entities', code, entry: label.entry })
    if (!preview) continue
    if (items.length === pageSize) return { items, next: i }
    items.push({ ...preview, ...label })
  }
  return { items, next: null }
}

type Props = {
  lang: string
  labels: typeof en
  defaultCode: string
  onCode: (code: string) => void
}

export function VisualIdentifier(props: Props) {
  const [open, setOpen] = useState(false)
  return <div className="mb-4 print:hidden">
    <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
      className="rounded-lg border border-teal-700 px-3 py-2 font-semibold text-teal-900">
      {props.labels.visual}
    </button>
    {open && <Gallery {...props} onCode={code => {
      props.onCode(code)
      setOpen(false)
    }} />}
  </div>
}

export function Gallery({ lang, labels, defaultCode, onCode }: Props) {
  const base = parseSidc(defaultCode)
  const [filters, setFilters] = useState(base)
  const [pages, setPages] = useState([0])
  const start = pages[pages.length - 1]
  const { standardIdentity, symbolSet } = filters
  const { items, next } = useMemo(
    () => visualPage(lang, defaultCode, standardIdentity, symbolSet, start),
    [lang, defaultCode, standardIdentity, symbolSet, start]
  )
  return <section aria-label={labels.visual} className="mt-3 rounded-xl bg-white p-4">
    <p className="mb-3 text-sm">{labels.visualHint}</p>
    <div className="grid gap-3 sm:grid-cols-2">
      {(['standardIdentity', 'symbolSet'] as const).map(key =>
        <label key={key} className="min-w-0 text-sm font-semibold">{labels.fields[key]}
          <select className="mt-1 block w-full rounded border p-2 font-normal" value={filters[key]}
            onChange={event => {
              setFilters({ ...filters, [key]: event.target.value })
              setPages([0])
            }}>
            {Object.entries(choices(base, key)).map(([value, name]) =>
              <option key={value} value={value} lang="en">{value} · {name}</option>)}
          </select>
        </label>)}
    </div>
    <div className="my-3 flex items-center justify-between text-teal-800">
      <button type="button" disabled={!start} className="p-2 disabled:text-slate-400"
        onClick={() => setPages(pages.slice(0, -1))}>{labels.previous}</button>
      <span role="status">{items.length ? pages.length : labels.noResults}</span>
      <button type="button" disabled={next === null} className="p-2 disabled:text-slate-400"
        onClick={() => next !== null && setPages([...pages, next])}>{labels.next}</button>
    </div>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {items.map(({ sidc, svg, entry, language }) =>
        <button type="button" key={sidc} onClick={() => onCode(sidc)}
          className="rounded-lg border p-2 text-sm wrap-anywhere hover:bg-teal-50 focus:bg-teal-50">
          <img alt="" className="mx-auto mb-2 h-16 w-full object-contain"
            src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)} />
          <span lang={language}>{entry.name}</span>
        </button>)}
    </div>
  </section>
}
