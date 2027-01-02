import { SketchFiles } from './SketchFiles'
import type { Sketch } from '../export/drawingFiles'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Drawing, Graphic, Point } from '../render/multipoint'
import type en from '../../locales/en/ui.json'
import { loadDictionary } from '../i18n/loader'

type Props = { labels: typeof en.drawing, lang: string }
const button = 'rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold disabled:opacity-40 aria-pressed:bg-teal-800 aria-pressed:text-white'

export function DrawingEditor(props: Props) {
  const [open, setOpen] = useState(false)
  const [code, setCode] = useState<Drawing['code']>('1101')
  const [drafts, setDrafts] = useState<Sketch['drafts']>({ '1101': [], '1201': [] })
  return <div className="mb-4 print:hidden">
    <button className={button} type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
      {props.labels.title}
    </button>
    {open && <Board {...props} code={code} drafts={drafts} setCode={setCode}
      restore={value => {
        setDrafts(value.drafts)
        setCode(value.active)
      }}
      update={points => setDrafts(prev => ({ ...prev, [code]: points }))} />}
  </div>
}

type BoardProps = Props & {
  code: Drawing['code']
  drafts: Sketch['drafts']
  restore: (value: Sketch) => void
  setCode: (code: Drawing['code']) => void
  update: (points: Point[]) => void
}

function Board({ code, drafts, restore, setCode, update, labels: t, lang }: BoardProps) {
  const points = drafts[code]
  const worker = useRef<Worker | null>(null)
  const request = useRef(0)
  const drag = useRef<{ id: number, index: number } | null>(null)
  const [failed, setFailed] = useState(false)
  const [reply, setReply] = useState<{ drawing: Drawing, graphic: Graphic | null }>()
  const area = code === '1201'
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

  const names = useMemo(() => loadDictionary(lang).symbolSets['25'].entities, [lang])
  const name = names[code].name
  const status = failed ? t.unavailable : !ready ? (area ? t.needArea : t.needLine)
    : graphic === undefined ? t.busy : graphic?.sidc ?? t.invalid
  return <section aria-label={t.title} className="mt-3 rounded-xl bg-white p-4 text-sm">
    <div className="flex flex-wrap items-center gap-2">
      {(['1101', '1201'] as const).map(key =>
        <button key={key} type="button" className={button} aria-pressed={key === code}
          onClick={() => setCode(key)}>{key === '1101' ? t.line : t.area}</button>)}
      <strong lang="en">{name}</strong>
    </div>
    <p className="my-2">{t.hint}</p>
    <svg viewBox="0 0 800 500" aria-label={name} className="w-full touch-none cursor-crosshair rounded-lg bg-slate-50"
      onPointerDown={event => {
        if (!event.isPrimary || event.button !== 0) return
        const point = position(event)
        const index = points.findIndex(([x, y]) => Math.hypot(x - point[0], y - point[1]) < 22)
        if (index < 0 && points.length >= 64) return
        event.currentTarget.setPointerCapture(event.pointerId)
        drag.current = { id: event.pointerId, index: index < 0 ? points.length : index }
        if (index < 0) update([...points, point])
      }}
      onPointerMove={event => {
        const active = drag.current
        if (active?.id !== event.pointerId) return
        const point = position(event)
        update(points.map((p, i) => i === active.index ? point : p))
      }}
      onLostPointerCapture={() => { drag.current = null }}>
      <defs><pattern id="grid" width="50" height="50" patternUnits="userSpaceOnUse">
        <path d="M50 0H0V50" stroke="#cbd5e1" fill="none" strokeWidth="2" />
      </pattern></defs>
      <rect width="800" height="500" fill="url(#grid)" />
      <polyline points={(graphic?.path ?? points).join(' ')} fill={area && graphic ? '#99f6e466' : 'none'}
        stroke={graphic ? '#102538' : '#64748b'} strokeWidth="4" strokeDasharray={graphic ? undefined : '9 7'} />
      {graphic?.label && <text x={graphic.label.at[0]} y={graphic.label.at[1]}
        textAnchor="middle" fontSize="24" fontWeight="bold">{graphic.label.text}</text>}
      {points.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="9" fill="#0f766e" stroke="white" strokeWidth="3" />)}
    </svg>
    <div className="my-3 flex flex-wrap items-center gap-2">
      <button type="button" className={button} disabled={!points.length}
        onClick={() => update(points.slice(0, -1))}>{t.undo}</button>
      <button type="button" className={button} disabled={!points.length}
        onClick={() => update([])}>{t.clear}</button>
      <span>{t.count} {points.length}/64</span>
    </div>
    <p role="status" className="font-semibold">{status}</p>
    <p className="mt-1 text-slate-600">{t.note}</p>
    <SketchFiles labels={t} sketch={{ active: code, drafts }} restore={restore}
      graphic={failed ? null : graphic} />
  </section>
}
