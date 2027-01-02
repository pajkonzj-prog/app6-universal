import { useEffect, useRef, useState } from 'react'
import { catalog, supports } from '../core/drawingCatalog'
import { lookupSymbol } from '../i18n/loader'
import type { Labels } from '../i18n/ui'
import { renderSymbolSvg } from '../render/milsymbolRenderer'
import type { Graphic, Point } from '../render/multipoint'
import { board, initialView, pan, readRaster, viewport, type Mark, type Raster } from './scene'

type Props = { lang: string, labels: Labels, code: string }
const button = 'rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold disabled:opacity-40 aria-pressed:bg-teal-800 aria-pressed:text-white'

export function MapCanvas(props: Props) {
  const t = props.labels.map
  const [map, setMap] = useState<Raster>()
  const [error, setError] = useState(false)
  const [loading, setLoading] = useState(false)
  useEffect(() => () => { if (map) URL.revokeObjectURL(map.url) }, [map])

  async function open(file: File) {
    setLoading(true)
    setError(false)
    try {
      const next = await readRaster(file)
      if (map && !window.confirm(t.replace)) URL.revokeObjectURL(next.url)
      else setMap(next)
    } catch {
      setError(true)
    } finally {
      setLoading(false)
    }
  }

  return <details className="mb-4 rounded-xl bg-white text-sm">
    <summary className="cursor-pointer p-3 font-semibold text-teal-900">{t.title}</summary>
    <div className="p-3 pt-0">
      <label>{t.open}
        <input type="file" accept="image/png,image/jpeg" disabled={loading}
          className="block w-full py-2 file:mr-2 file:rounded file:bg-slate-100 file:p-2"
          onChange={event => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (file) void open(file)
          }} />
      </label>
      {error && <p role="alert">{t.error}</p>}
      {map && <Editor key={map.url} {...props} map={map} />}
    </div>
  </details>
}

function Editor({ map, code, labels, lang }: Props & { map: Raster }) {
  const { map: t, drawing: d } = labels
  const [mode, setMode] = useState<'point' | 'area' | 'pan'>('point')
  const [view, setView] = useState(initialView)
  const [marks, setMarks] = useState<Mark[]>([])
  const [vertices, setVertices] = useState<Point[]>([])
  const [area, setArea] = useState<typeof catalog.area[number]>(catalog.area[0])
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<'invalid' | 'unavailable'>()
  const worker = useRef<Worker | null>(null)
  const drag = useRef<{ id: number, x: number, y: number } | null>(null)
  const grid = board(map)
  const unit = 1 / grid.scale
  const symbol = renderSymbolSvg(code)
  const icon = symbol && 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(symbol)
  useEffect(() => () => worker.current?.terminate(), [])

  function finish() {
    function fail() {
      worker.current?.terminate()
      worker.current = null
      setFailure('unavailable')
      setBusy(false)
    }
    setBusy(true)
    setFailure(undefined)
    try {
      const engine = worker.current ??= new Worker(new URL('../render/multipoint.worker.ts', import.meta.url), { type: 'module' })
      engine.onerror = fail
      engine.onmessage = ({ data }: MessageEvent<{ graphic: Graphic | null }>) => {
        setBusy(false)
        const graphic = data.graphic
        if (!graphic) return setFailure('invalid')
        setMarks(items => [...items, { kind: 'area', graphic, vertices }])
        setVertices([])
      }
      engine.postMessage({ id: 1, drawing: { code: area, points: vertices.map(grid.project) } })
    } catch {
      fail()
    }
  }

  function zoom(factor: number) {
    setView(pan({ ...view, zoom: view.zoom * factor }, 0, 0, map))
  }

  return <section aria-label={t.title}>
    <p className="text-slate-600">{t.hint}</p>
    <div className="my-2 flex flex-wrap items-center gap-2">
      {(['point', 'area', 'pan'] as const).map(tool =>
        <button key={tool} disabled={busy || (tool === 'point' && vertices.length > 0)} className={button} aria-pressed={mode === tool}
          onClick={() => setMode(tool)}>{tool === 'area' ? d.area : t[tool]}</button>)}
      <button className={button} aria-label={t.zoomOut} disabled={view.zoom <= 1} onClick={() => zoom(0.5)}>−</button>
      <span>{view.zoom}×</span>
      <button className={button} aria-label={t.zoomIn} disabled={view.zoom >= 16} onClick={() => zoom(2)}>+</button>
      <button className={button} onClick={() => setView(initialView)}>{t.fit}</button>
      <button className={button} disabled={busy || (!vertices.length && !marks.length)} onClick={() => {
        setFailure(undefined)
        if (vertices.length) setVertices(vertices.slice(0, -1))
        else setMarks(marks.slice(0, -1))
      }}>{vertices.length ? d.undo : d.undoEdit}</button>
    </div>
    {mode === 'point' && <p className="mb-2 flex items-center gap-2">
      {icon ? <img src={icon} width="40" alt={code} /> : labels.unavailable} {code}
    </p>}
    {mode === 'area' && <div className="mb-2 flex flex-wrap items-center gap-2">
      <select aria-label={d.symbol} value={area} disabled={busy} className="max-w-full rounded border p-2"
        onChange={event => {
          const value = event.target.value
          if (supports('area', value)) setArea(value)
        }}>
        {catalog.area.map(key => {
          const label = lookupSymbol(lang, 'MIL-STD-2525D', '10', '25', 'entities', key)
          return <option key={key} value={key} lang={label?.language}>{label?.entry.name ?? key}</option>
        })}
      </select>
      <button className={button} disabled={busy || vertices.length < 3} onClick={finish}>{t.finish}</button>
      <span role="status">{busy ? d.busy : failure ? d[failure] : vertices.length < 3 ? d.needArea : d.count} {vertices.length}/64</span>
    </div>}
    <svg aria-label={t.title} viewBox={viewport(view, map).join(' ')}
      className={`w-full select-none overflow-hidden rounded-lg ${mode === 'pan' ? 'touch-none cursor-grab' : 'cursor-crosshair'}`}
      style={{ aspectRatio: map.width / map.height }}
      onPointerDown={event => {
        if (!event.isPrimary || event.button !== 0 || busy) return
        const svg = event.currentTarget
        if (mode === 'pan') {
          svg.setPointerCapture(event.pointerId)
          drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
        }
      }}
      onPointerMove={event => {
        const last = drag.current
        if (!last || last.id !== event.pointerId) return
        const scale = event.currentTarget.getScreenCTM()!.a
        const dx = (event.clientX - last.x) / scale, dy = (event.clientY - last.y) / scale
        last.x = event.clientX
        last.y = event.clientY
        setView(old => pan(old, dx, dy, map))
      }}
      onLostPointerCapture={() => { drag.current = null }}
      onClick={event => {
        if (mode === 'pan' || busy) return
        const matrix = event.currentTarget.getScreenCTM()!
        const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
        if (x < 0 || y < 0 || x > map.width || y > map.height) return
        if (mode === 'point' && icon && !vertices.length) {
          setMarks([...marks, { kind: 'point', at: [x, y], sidc: code, icon }])
        } else if (mode === 'area' && vertices.length < 64) {
          setFailure(undefined)
          setVertices([...vertices, [x, y]])
        }
      }}>
      <image href={map.url} width={map.width} height={map.height} />
      {marks.map((mark, i) => mark.kind === 'point'
        ? <image key={i} href={mark.icon} x={mark.at[0] - 26 * unit} y={mark.at[1] - 26 * unit}
            width={52 * unit} height={52 * unit} />
        : <g key={i} transform={grid.inverse}>
            <polyline points={mark.graphic.path.join(' ')} fill="#99f6e466" stroke="#102538" strokeWidth="3" />
            {mark.graphic.labels.map(({ text, transform }, j) =>
              <text key={j} transform={transform} textAnchor="middle" dominantBaseline="central"
                stroke="white" strokeWidth="3" paintOrder="stroke" fontWeight="bold">{text}</text>)}
          </g>)}
      <polyline points={vertices.join(' ')} fill="none" stroke="#0f766e" strokeWidth={3 * unit} />
      {vertices.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={5 * unit}
        fill="#0f766e" stroke="white" strokeWidth={unit} />)}
    </svg>
  </section>
}
