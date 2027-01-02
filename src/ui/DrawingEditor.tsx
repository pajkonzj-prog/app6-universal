import { movePoint } from './movePoint'
import { sketchShortcut } from './sketchShortcut'
import { SketchFiles } from './SketchFiles'
import type { Sketch } from '../export/drawingFiles'
import { transition } from '../core/history'
import { useEffect, useReducer, useRef, useState } from 'react'
import type { Drawing, Graphic, Point } from '../render/multipoint'
import type en from '../../locales/en/ui.json'
import { catalog, supports, type Kind } from '../core/drawingCatalog'
import { lookupSymbol } from '../i18n/loader'

type Props = { labels: typeof en.drawing, lang: string }
const button = 'rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold disabled:opacity-40 aria-pressed:bg-teal-800 aria-pressed:text-white'

export function DrawingEditor(props: Props) {
  const [open, setOpen] = useState(false)
  const [history, dispatch] = useReducer(transition<Sketch>, { past: [], future: [], present: {
    active: 'line', line: { code: '1101', points: [] }, area: { code: '1201', points: [] },
  } })
  return <div className="mb-4 print:hidden">
    <button className={button} type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
      {props.labels.title}
    </button>
    {open && <Board {...props} sketch={history.present}
      undo={history.past.length ? () => dispatch('undo') : undefined}
      redo={history.future.length ? () => dispatch('redo') : undefined}
      restore={(value, gesture) => dispatch({ value, gesture })} />}
  </div>
}

type BoardProps = Props & { sketch: Sketch, undo?: () => void, redo?: () => void, restore: (value: Sketch, gesture?: symbol) => void }

function Board({ sketch, restore, undo, redo, labels: t, lang }: BoardProps) {
  const { active } = sketch
  const { code, points } = sketch[active]
  function update(points: Point[], gesture?: symbol) {
    restore({ ...sketch, [active]: { code, points } }, gesture)
  }
  const worker = useRef<Worker | null>(null)
  const request = useRef(0)
  const drag = useRef<{ id: number, index: number, gesture: symbol } | null>(null)
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (drag.current) return
      const target = event.target
      const editing = target instanceof Element &&
        Boolean(target.closest('input, textarea, select, [contenteditable], [role="textbox"]'))
      const action = sketchShortcut(event, editing)
      const apply = action === 'undo' ? undo : action === 'redo' ? redo : undefined
      if (!apply) return
      event.preventDefault()
      apply()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [undo, redo])

  const [failed, setFailed] = useState(false)
  const [reply, setReply] = useState<{ drawing: Drawing, graphic: Graphic | null }>()
  const area = active === 'area'
  const ready = points.length >= (area ? 3 : 2)
  const graphic = reply?.drawing.points === points && reply.drawing.code === code ? reply.graphic : undefined
  useEffect(() => {
    try {
      const engine = new Worker(new URL('../render/multipoint.worker.ts', import.meta.url), { type: 'module' })
      worker.current = engine
      engine.onerror = () => setFailed(true)
      return () => engine.terminate()
    } catch {
      setFailed(true)
    }
  }, [])
  useEffect(() => {
    const engine = worker.current
    const id = ++request.current
    if (!engine || !ready) return
    const drawing = { code, points }
    engine.onmessage = ({ data }) => {
      if (data.id === request.current) setReply({ drawing, graphic: data.graphic })
    }
    const timer = setTimeout(() => engine.postMessage({ id, drawing }), 60)
    return () => clearTimeout(timer)
  }, [code, points, ready])

  function position(event: React.PointerEvent<SVGSVGElement>): Point {
    const rect = event.currentTarget.getBoundingClientRect()
    const clamp = (n: number, max: number) => Math.round(Math.max(8, Math.min(n, max - 8)))
    return [clamp((event.clientX - rect.left) * 800 / rect.width, 800),
      clamp((event.clientY - rect.top) * 500 / rect.height, 500)]
  }

  const options = catalog[active].map(key => ({
    key, label: lookupSymbol(lang, 'MIL-STD-2525D', '10', '25', 'entities', key),
  }))
  const name = options.find(option => option.key === code)?.label?.entry.name ?? code
  const status = failed ? t.unavailable : !ready ? (area ? t.needArea : t.needLine)
    : graphic === undefined ? t.busy : graphic?.sidc ?? t.invalid
  return <section aria-label={t.title} className="mt-3 rounded-xl bg-white p-4 text-sm">
    <div className="flex flex-wrap items-center gap-2">
      {(Object.keys(catalog) as Kind[]).map(key =>
        <button key={key} type="button" className={button} aria-pressed={key === active}
          onClick={() => key !== active && restore({ ...sketch, active: key })}>{t[key]}</button>)}
      <select aria-label={t.symbol} value={code} className="min-w-0 max-w-full rounded-lg border p-2"
        onChange={event => {
          const value = event.target.value
          if (supports('line', value)) restore({ ...sketch, line: { code: value, points } })
          if (supports('area', value)) restore({ ...sketch, area: { code: value, points } })
        }}>
        {options.map(({ key, label }) => <option key={key} value={key} lang={label?.language}>
          {label?.entry.name ?? key}
        </option>)}
      </select>
    </div>
    <p className="my-2">{t.hint}</p>
    <svg viewBox="0 0 800 500" aria-label={name} className="w-full touch-none cursor-crosshair rounded-lg bg-slate-50"
      onPointerDown={event => {
        if (drag.current || !event.isPrimary || event.button !== 0) return
        const point = position(event)
        const index = points.findIndex(([x, y]) => Math.hypot(x - point[0], y - point[1]) < 22)
        if (index < 0 && points.length >= 64) return
        event.currentTarget.setPointerCapture(event.pointerId)
        const gesture = Symbol()
        drag.current = { gesture, id: event.pointerId, index: index < 0 ? points.length : index }
        if (index < 0) update([...points, point], gesture)
      }}
      onPointerMove={event => {
        const active = drag.current
        if (active?.id !== event.pointerId) return
        const point = position(event)
        const previous = points[active.index]
        if (!previous || (previous[0] === point[0] && previous[1] === point[1])) return
        update(points.map((p, i) => i === active.index ? point : p), active.gesture)
      }}
      onLostPointerCapture={() => { drag.current = null }}>
      <defs><pattern id="grid" width="50" height="50" patternUnits="userSpaceOnUse">
        <path d="M50 0H0V50" stroke="#cbd5e1" fill="none" strokeWidth="2" />
      </pattern></defs>
      <rect width="800" height="500" fill="url(#grid)" />
      <polyline points={(graphic?.path ?? points).join(' ')} fill={area && graphic ? '#99f6e466' : 'none'}
        stroke={graphic ? '#102538' : '#64748b'} strokeWidth="4" strokeDasharray={graphic ? undefined : '9 7'} />
      {graphic?.labels.map(({ text, transform }, i) => <text key={i} transform={transform}
        textAnchor="middle" dominantBaseline="central" fontFamily="sans-serif" fontSize="24" fontWeight="bold">{text}</text>)}
      {points.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="9" fill="#0f766e" stroke="white" strokeWidth="3"
        tabIndex={0} role="group" aria-label={`${t.count} ${i + 1} / ${points.length} · ${x}, ${y}`}
        aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown Shift+ArrowLeft Shift+ArrowRight Shift+ArrowUp Shift+ArrowDown"
        className="focus-visible:stroke-slate-950 focus-visible:outline-2 focus-visible:outline-teal-700"
        onKeyDown={event => {
          if (drag.current) return
          const next = movePoint([x, y], event.nativeEvent)
          if (!next) return
          event.preventDefault()
          if (next[0] !== x || next[1] !== y) update(points.map((point, index) => index === i ? next : point))
        }} />)}
    </svg>
    <div className="my-3 flex flex-wrap items-center gap-2">
      <button type="button" className={button} aria-keyshortcuts="Control+z" disabled={!undo} onClick={undo}>{t.undoEdit}</button>
      <button type="button" className={button} aria-keyshortcuts="Control+y" disabled={!redo} onClick={redo}>{t.redoEdit}</button>
      <button type="button" className={button} disabled={!points.length}
        onClick={() => update(points.slice(0, -1))}>{t.undo}</button>
      <button type="button" className={button} disabled={!points.length}
        onClick={() => update([])}>{t.clear}</button>
      <span>{t.count} {points.length}/64</span>
    </div>
    <p role="status" className="font-semibold">{status}</p>
    <p className="mt-1 text-slate-600">{t.note}</p>
    <SketchFiles labels={t} sketch={sketch} restore={restore}
      graphic={failed ? null : graphic} />
  </section>
}
