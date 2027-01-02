import { catalog, supports, type DrawingCode, type Kind } from '../core/drawingCatalog'
import { textLimit } from '../core/symbolUrl'
import { lookupSymbol } from '../i18n/loader'
import type { Labels } from '../i18n/ui'
import { textKeys, type SymbolText } from '../render/milsymbolRenderer'
import { SymbolSearch } from '../ui/SymbolSearch'
import { pointIcon, resizeArea, type Mark, type Size } from './scene'

export function SizeControl({ label, value, change }: {
  label: string, value: number, change: (size: number) => void
}) {
  return <label className="flex flex-wrap items-center gap-2">{label}
    <input type="range" min="25" max="300" step="5" value={value}
      className="accent-teal-700" onChange={event => change(event.target.valueAsNumber)} />
    <span className="w-12 tabular-nums">{value}%</span>
  </label>
}

export function GraphicSelect({ kind, lang, label, value, change }: {
  lang: string, label: string, kind: Kind, value: DrawingCode, change: (code: DrawingCode) => void
}) {
  return <select aria-label={label} value={value} className="max-w-full rounded border p-2"
    onChange={event => {
      const next = event.target.value
      if (supports(kind, next)) change(next)
    }}>
    {catalog[kind].map(key => {
      const name = lookupSymbol(lang, 'MIL-STD-2525D', '10', '25', 'entities', key)
      return <option key={key} value={key} lang={name?.language}>{name?.entry.name ?? key}</option>
    })}
  </select>
}

export function MarkEditor({ labels, lang, mark, original, map, change }: {
  labels: Labels, lang: string, mark: Mark, original: Mark, map: Size, change: (mark: Mark) => void
}) {
  if (mark.kind !== 'point') return <div className="flex flex-wrap items-center gap-2">
    <GraphicSelect kind={mark.kind} label={labels.drawing.symbol} lang={lang}
      value={mark.code} change={code => change({ ...mark, code })} />
    <span>{labels.map.size}</span>
    {[0.8, 1.25].map(factor => {
      const vertices = resizeArea(mark.vertices, factor, map)
      return <button key={factor} type="button" className="rounded border bg-white px-3 py-2 disabled:opacity-40"
        disabled={!vertices} onClick={() => vertices && change({ ...mark, vertices })}>
        {factor < 1 ? '−20%' : '+25%'}
      </button>
    })}
  </div>
  if (original.kind !== 'point') return null

  function update(sidc: string, text: SymbolText) {
    if (mark.kind === 'point') change({ ...mark, sidc, text, icon: pointIcon(sidc, text) })
  }
  const input = 'mt-1 block w-full rounded border bg-white p-2'
  return <>
    <SizeControl label={labels.map.size} value={mark.size} change={size => change({ ...mark, size })} />
    <div className="my-2 grid gap-2">
      <label>{labels.label}
        <input className={input} inputMode="numeric" value={mark.sidc} aria-invalid={!mark.icon}
          onChange={event => update(event.target.value, mark.text)} />
      </label>
      <SymbolSearch lang={lang} labels={labels} code={mark.sidc} defaultCode={original.sidc}
        onCode={sidc => update(sidc, mark.text)} />
    </div>
    {!mark.icon && <p role="alert">{labels.unavailable}</p>}
    <div className="grid gap-2">
      {textKeys.map(key => <label key={key}>{labels[key]}
        <input className={input} maxLength={textLimit} value={mark.text[key] ?? ''}
          onChange={event => update(mark.sidc, { ...mark.text, [key]: event.target.value })} />
      </label>)}
    </div>
  </>
}
