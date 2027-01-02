import { useEffect, useMemo, useState, type RefObject } from 'react'
import type { Labels } from '../i18n/ui'
import type { Point } from '../render/multipoint'
import { formats, formatPosition, parsePosition, type Format, type Position } from './coordinates'
import { calibrate, type Control } from './georeference'
import type { Size } from './scene'

type Row = { pixel?: Point, value: string, format: Format, position?: Position }
export type CalibrationDraft = { rows: Row[], active: number }
export function startCalibration(controls?: Control[]): CalibrationDraft {
  const rows: Row[] = controls?.map(({ pixel, position }) =>
    ({ pixel, position, value: formatPosition(position, 'wgs'), format: 'wgs' })) ??
    Array.from({ length: 3 }, () => ({ value: '', format: 'wgs' }))
  return { rows, active: 0 }
}

export function CalibrationPanel({ labels, draft, change, locate, save, cancel, existing }: {
  labels: Labels, draft: CalibrationDraft, change: (draft: CalibrationDraft) => void,
  locate: (index: number) => void, save: (controls?: Control[]) => void, cancel: () => void, existing: boolean
}) {
  const { calibration: t, map, drawing } = labels
  const { rows, active } = draft
  const points: Control[] = []
  function edit(index: number, patch: Partial<Row>) {
    change({ active, rows: rows.map((row, i) => i === index ? { ...row, ...patch } : row) })
  }
  const fields = rows.map(({ pixel, format, value, position: source }, i) => {
    const position = source ?? parsePosition(value, format)
    if (pixel && position) points.push({ pixel, position })
    return <div key={i} className="layer" data-active={i === active}>
      <div className="flex items-center gap-2">
        <button aria-pressed={i === active} onClick={() => locate(i)}>{t.point} {i + 1}</button>
        <span className="ml-auto font-mono text-xs">{pixel ? pixel.map(Math.round).join(', ') + ' px' : t.pick}</span>
      </div>
      <select aria-label={t.format + ' ' + (i + 1)} value={format} onChange={e => {
        const next = e.target.value as Format
        const converted = position && formatPosition(position, next)
        if (position && !converted) return
        edit(i, { format: next, value: converted || value, position })
      }}>
        {formats.map(f => <option key={f} value={f}>{t[f]}</option>)}
      </select>
      <input aria-label={t.coords + ' ' + (i + 1)} placeholder={t.examples[format]} maxLength={80}
        value={value} onChange={e => edit(i, { value: e.target.value, position: undefined })}
        aria-invalid={!!value && !position} />
      {value && !position && <span className="danger">{t.invalid} · {t.examples[format]}</span>}
    </div>
  })
  const fit = calibrate(points)
  const complete = points.length === rows.length
  return <>
    <p>{t.hint}</p>
    {fields}
    <button onClick={() => change(rows.length === 4 ? { rows: rows.slice(0, 3), active: Math.min(active, 2) }
      : { rows: [...rows, { format: rows[2].format, value: '' }], active: 3 })}>
      {rows.length === 4 ? t.less : t.more}
    </button>
    {complete && (!fit ? <p role="alert">{t.degenerate}</p> :
      rows.length === 4 && <output>{t.residual} {fit.maxError.toFixed(2)} px</output>)}
    <div className="flex flex-wrap gap-1">
      <button aria-pressed="true" disabled={!complete || !fit} onClick={() => save(points)}>{map.apply}</button>
      <button onClick={cancel}>{drawing.cancel}</button>
      {existing && <button className="danger" onClick={() => save()}>{t.reset}</button>}
    </div>
  </>
}

export function Readout({ svg, controls, size, t }: {
  svg: RefObject<SVGSVGElement | null>, controls: Control[], size: Size, t: Labels['calibration']
}) {
  const fit = useMemo(() => calibrate(controls), [controls])
  const [pixel, setPixel] = useState<Point>()
  const [format, setFormat] = useState<Format>('wgs')
  useEffect(() => {
    const el = svg.current!
    function track(event: PointerEvent) {
      const matrix = el.getScreenCTM()
      if (!matrix) return
      const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
      setPixel(x >= 0 && x <= size.width && y >= 0 && y <= size.height ? [x, y] : undefined)
    }
    el.addEventListener('pointermove', track)
    el.addEventListener('pointerdown', track)
    return () => {
      el.removeEventListener('pointermove', track)
      el.removeEventListener('pointerdown', track)
    }
  }, [svg, size])
  if (!fit) return null
  return <div className="readout">
    <select aria-label={t.format} value={format} onChange={e => setFormat(e.target.value as Format)}>
      {formats.map(f => <option key={f} value={f}>{t[f]}</option>)}
    </select>
    <span className="font-mono">{pixel ? formatPosition(fit.toPosition(pixel), format) || t.outside : t.probe}</span>
  </div>
}
