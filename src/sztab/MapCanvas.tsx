import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { catalog } from '../core/drawingCatalog'
import { transition } from '../core/history'
import type { Labels } from '../i18n/ui'
import { AreaSelect, MarkEditor, pointIcon, SizeControl } from './MarkEditor'
import type { Graphic, Point } from '../render/multipoint'
import { board, initialView, moveMark, pan, readRaster, viewport, type Mark, type Raster } from './scene'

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
  const [history, dispatch] = useReducer(transition<Mark[]>, { past: [], present: [], future: [] })
  const marks = history.present
  const [size, setSize] = useState(100)
  const [overlay, setOverlay] = useState(false)
  const [edit, setEdit] = useState<{ index: number, mark: Mark }>()
  const moving = useRef<{ id: number, index: number, start: Mark, x: number, y: number, vertex?: number } | null>(null)
  const [vertices, setVertices] = useState<Point[]>([])
  const [area, setArea] = useState<typeof catalog.area[number]>(catalog.area[0])
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<'invalid' | 'unavailable'>()
  const worker = useRef<Worker | null>(null)
  const drag = useRef<{ id: number, x: number, y: number } | null>(null)
  const grid = board(map)
  const unit = 1 / grid.scale
  const icon = useMemo(() => pointIcon(code), [code])
  const selectable = !busy && !overlay && mode !== 'pan' && !vertices.length
  const interactive = selectable ? 'touch-none cursor-move' : 'pointer-events-none'
  const items = marks.map((mark, i) => edit?.index === i ? edit.mark : mark)

  function commit(mark: Mark) {
    dispatch({ value: edit ? marks.map((item, i) => i === edit.index ? mark : item) : [...marks, mark] })
    setEdit(undefined)
    setFailure(undefined)
  }
  useEffect(() => () => worker.current?.terminate(), [])

  function finish() {
    if (edit?.mark.kind === 'point') return commit(edit.mark)
    const points = edit?.mark.vertices ?? vertices
    const type = edit?.mark.code ?? area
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
        commit({ kind: 'area', graphic, vertices: points, code: type })
        setVertices([])
      }
      engine.postMessage({ id: 1, drawing: { code: type, points: points.map(grid.project) } })
    } catch {
      fail()
    }
  }

  function zoom(factor: number) {
    setView(pan({ ...view, zoom: view.zoom * factor }, 0, 0, map))
  }

  return <section aria-label={t.title}>
    <p className="text-slate-600">{t.hint} {t.editHint}</p>
    <div className="my-2 flex flex-wrap items-center gap-2">
      {(['point', 'area', 'pan'] as const).map(tool =>
        <button key={tool} disabled={!!edit || busy || (tool === 'point' && vertices.length > 0)} className={button} aria-pressed={mode === tool}
          onClick={() => setMode(tool)}>{tool === 'area' ? d.area : t[tool]}</button>)}
      <button className={button} aria-label={t.zoomOut} disabled={view.zoom <= 1} onClick={() => zoom(0.5)}>−</button>
      <span>{view.zoom}×</span>
      <button className={button} aria-label={t.zoomIn} disabled={view.zoom >= 16} onClick={() => zoom(2)}>+</button>
      <button className={button} onClick={() => setView(initialView)}>{t.fit}</button>
      <button className={button} disabled={!!edit || busy || (!vertices.length && !history.past.length)} onClick={() => {
        setFailure(undefined)
        if (vertices.length) setVertices(vertices.slice(0, -1))
        else dispatch('undo')
      }}>{vertices.length ? d.undo : d.undoEdit}</button>
    </div>
    {mode !== 'pan' && <label className="mb-2 block">
      <input type="checkbox" checked={overlay} disabled={!!edit || busy}
        onChange={event => setOverlay(event.target.checked)} /> {t.overlay}
    </label>}
    {mode === 'point' && <fieldset disabled={!!edit} className="mb-2 flex flex-wrap items-center gap-2">
      {icon ? <img src={icon} width="40" alt={code} /> : labels.unavailable} {code}
      <SizeControl label={t.size} value={size} change={setSize} />
    </fieldset>}
    {mode === 'area' && <fieldset disabled={!!edit || busy} className="mb-2 flex flex-wrap items-center gap-2">
      <AreaSelect label={d.symbol} value={area} lang={lang} change={setArea} />
      <button className={button} disabled={busy || vertices.length < 3} onClick={finish}>{t.finish}</button>
      <span role="status">{!edit && busy ? d.busy : !edit && failure ? d[failure] : vertices.length < 3 ? d.needArea : d.count} {vertices.length}/64</span>
    </fieldset>}
    <svg aria-label={t.title} viewBox={viewport(view, map).join(' ')}
      className={`w-full select-none overflow-hidden rounded-lg ${mode === 'pan' ? 'touch-none cursor-grab' : 'cursor-crosshair'}`}
      style={{ aspectRatio: map.width / map.height }}
      onPointerDown={event => {
        if (!event.isPrimary || event.button !== 0 || busy) return
        const svg = event.currentTarget
        const hit = (event.target as Element).closest('[data-mark]')
        if (selectable && hit) {
          const index = Number(hit.getAttribute('data-mark'))
          if (edit && edit.index !== index) return
          const start = items[index]
          const handle = (event.target as Element).getAttribute('data-vertex')
          svg.setPointerCapture(event.pointerId)
          moving.current = { id: event.pointerId, index, start, x: event.clientX, y: event.clientY,
            vertex: handle === null ? undefined : Number(handle) }
          setEdit({ index, mark: start })
          setFailure(undefined)
        } else if (mode === 'pan') {
          svg.setPointerCapture(event.pointerId)
          drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
        }
      }}
      onPointerMove={event => {
        const move = moving.current
        if (move?.id === event.pointerId) {
          const scale = event.currentTarget.getScreenCTM()!.a
          const mark = moveMark(move.start, (event.clientX - move.x) / scale,
            (event.clientY - move.y) / scale, map, move.vertex)
          setEdit({ index: move.index, mark })
          return
        }
        const last = drag.current
        if (!last || last.id !== event.pointerId) return
        const scale = event.currentTarget.getScreenCTM()!.a
        const dx = (event.clientX - last.x) / scale, dy = (event.clientY - last.y) / scale
        last.x = event.clientX
        last.y = event.clientY
        setView(old => pan(old, dx, dy, map))
      }}
      onPointerCancel={event => {
        const move = moving.current
        if (move?.id === event.pointerId) setEdit({ index: move.index, mark: move.start })
      }}
      onLostPointerCapture={event => {
        if (moving.current?.id === event.pointerId) moving.current = null
        if (drag.current?.id === event.pointerId) drag.current = null
      }}
      onClick={event => {
        if (mode === 'pan' || busy || edit) return
        const matrix = event.currentTarget.getScreenCTM()!
        const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
        if (x < 0 || y < 0 || x > map.width || y > map.height) return
        if (mode === 'point' && icon && !vertices.length) {
          commit({ kind: 'point', at: [x, y], sidc: code, icon, size, text: {} })
        } else if (mode === 'area' && vertices.length < 64) {
          setFailure(undefined)
          setVertices([...vertices, [x, y]])
        }
      }}>
      <image href={map.url} width={map.width} height={map.height} />
      {items.map((mark, i) => mark.kind === 'area' && edit?.index !== i &&
          <g key={i} data-mark={i} className={interactive} transform={grid.inverse}>
            <polyline points={mark.graphic.path.join(' ')} fill="#99f6e466" stroke="#102538" strokeWidth="3" />
            {mark.graphic.labels.map(({ text, transform }, j) =>
              <text key={j} transform={transform} textAnchor="middle" dominantBaseline="central"
                stroke="white" strokeWidth="3" paintOrder="stroke" fontWeight="bold">{text}</text>)}
          </g>)}
      {items.map((mark, i) => {
        if (mark.kind !== 'point') return null
        const side = 52 * unit * mark.size / 100
        const x = mark.at[0] - side / 2, y = mark.at[1] - side / 2
        return <g key={i} data-mark={i} className={interactive}>
          <rect x={x} y={y} width={side} height={side} fill="transparent"
            stroke={edit?.index === i ? '#0f766e' : 'none'} vectorEffect="non-scaling-stroke" strokeWidth="2" />
          {mark.icon && <image href={mark.icon} x={x} y={y} width={side} height={side} />}
        </g>
      })}
      {edit?.mark.kind === 'area' && <g data-mark={edit.index} className={interactive}>
        <polygon points={edit.mark.vertices.join(' ')} stroke="#0f766e" strokeWidth={3 * unit} fill="#99f6e466" />
        {edit.mark.vertices.map(([x, y], i) => <circle key={i} data-vertex={i} cx={x} cy={y}
          r={9 * unit / view.zoom} fill="#0f766e" stroke="white" strokeWidth={unit / view.zoom} />)}
      </g>}
      <polyline points={vertices.join(' ')} fill="none" stroke="#0f766e" strokeWidth={3 * unit} />
      {vertices.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={5 * unit}
        fill="#0f766e" stroke="white" strokeWidth={unit} />)}
    </svg>
    {edit && <fieldset disabled={busy} className="mt-3 rounded-lg border border-teal-700 bg-teal-50 p-3">
      <legend className="px-2 font-semibold">{t.edit}</legend>
      <MarkEditor map={map} labels={labels} lang={lang} mark={edit.mark} original={marks[edit.index]}
        change={mark => { setFailure(undefined); setEdit({ ...edit, mark }) }} />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button className={button + ' bg-teal-800 text-white'} onClick={finish}
          disabled={edit.mark.kind === 'point' && !edit.mark.icon}>{t.apply}</button>
        <button className={button} onClick={() => { setEdit(undefined); setFailure(undefined) }}>{d.cancel}</button>
        <span role="status">{busy ? d.busy : failure ? d[failure] : ''}</span>
      </div>
    </fieldset>}
  </section>
}
