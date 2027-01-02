import { useEffect, useRef, useState } from 'react'
import type { Point } from '../render/multipoint'
import type { Labels } from '../i18n/ui'
import { Readout, type CalibrationDraft } from './CalibrationPanel'
import { board, initialView, moveMark, pan, viewport, zoomAt, type Raster } from './scene'
import type { Item, Project } from './state/project'

export type Tool = 'select' | 'hand' | 'point' | 'line' | 'area' | 'calibrate'
type Drag = { id: number, x: number, y: number, item?: Item, vertex?: number }

export function Board({ map, project, selected, vertices, calibration, labels, tool, busy, title, view, setView, pick, place, move }: {
  calibration?: CalibrationDraft, labels: Labels,
  map: Raster, project: Project, selected?: Item, vertices: Point[], tool: Tool, busy: boolean,
  title: string, view: typeof initialView, setView: (view: typeof initialView) => void,
  pick: (item?: Item) => void, place: (point: Point) => void, move: (item: Item) => void
}) {
  const svg = useRef<SVGSVGElement>(null)
  const drag = useRef<Drag | null>(null)
  const [preview, setPreview] = useState<Item>()
  const grid = board(map)
  const unit = 1 / grid.scale
  const screen = unit / view.zoom

  function position(x: number, y: number): Point {
    const p = new DOMPoint(x, y).matrixTransform(svg.current!.getScreenCTM()!.inverse())
    return [p.x, p.y]
  }

  useEffect(() => {
    const el = svg.current!
    function wheel(event: WheelEvent) {
      event.preventDefault()
      if (drag.current) return
      const delta = event.deltaY * (event.deltaMode ? 16 : 1)
      setView(zoomAt(view, map, Math.exp(-delta * 0.0015), position(event.clientX, event.clientY)))
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [map, view, setView])

  function reset() {
    drag.current = null
    setPreview(undefined)
  }

  function draw(item: Item) {
    const chosen = item.id === selected?.id
    const mark = preview?.id === item.id ? preview.mark : chosen ? selected!.mark : item.mark
    if (mark.kind === 'point') {
      const side = 52 * unit * mark.size / 100
      const x = mark.at[0] - side / 2, y = mark.at[1] - side / 2
      return <g key={item.id} data-mark={item.id}>
        <rect x={x} y={y} width={side} height={side} fill="transparent"
          stroke={chosen ? '#0d9488' : 'none'} vectorEffect="non-scaling-stroke" strokeWidth="2" />
        {mark.icon && <image href={mark.icon} x={x} y={y} width={side} height={side} />}
      </g>
    }
    const fill = mark.kind === 'area' ? '#5eead466' : 'none'
    const Shape = mark.kind === 'area' ? 'polygon' : 'polyline'
    return <g key={item.id} data-mark={item.id}>
      {preview?.id !== item.id && <g transform={grid.inverse}>
        <polyline points={mark.graphic.path.join(' ')} stroke="transparent" strokeWidth={14 / view.zoom} fill="none" />
        <polyline points={mark.graphic.path.join(' ')} fill={fill} stroke="#102538" strokeWidth="3" />
        {mark.graphic.labels.map(({ text, transform }, j) =>
          <text key={j} transform={transform} textAnchor="middle" dominantBaseline="central"
            stroke="white" strokeWidth="3" paintOrder="stroke" fontWeight="bold">{text}</text>)}
      </g>}
      {chosen && <>
        <Shape points={mark.vertices.join(' ')} stroke="#0d9488" strokeWidth={3 * screen} fill={fill} />
        {mark.vertices.map(([x, y], i) => <circle key={i} data-vertex={i} cx={x} cy={y}
          r={7 * screen} fill="#0f766e" stroke="white" strokeWidth={screen} />)}
      </>}
    </g>
  }

  return <>
  <svg ref={svg} aria-label={title} viewBox={viewport(view, map).join(' ')}
    className="h-full w-full touch-none select-none"
    style={{ cursor: tool === 'hand' ? 'grab' : tool === 'select' ? 'default' : 'crosshair' }}
    onPointerDown={e => {
      if (busy || !e.isPrimary || e.button !== 0) return
      e.currentTarget.focus()
      const start = { id: e.pointerId, x: e.clientX, y: e.clientY }
      if (tool === 'hand') drag.current = start
      else if (tool === 'select') {
        const target = e.target as Element
        const id = target.closest('[data-mark]')?.getAttribute('data-mark')
        const item = project.items.find(i => i.id === id)
        if (!item || item.id !== selected?.id) pick(item)
        if (!item) return
        const handle = target.getAttribute('data-vertex')
        drag.current = { ...start, item: selected?.id === id ? selected : item,
          vertex: handle === null ? undefined : Number(handle) }
      } else {
        const [x, y] = position(e.clientX, e.clientY)
        if (x >= 0 && y >= 0 && x <= map.width && y <= map.height) place([x, y])
        return
      }
      e.currentTarget.setPointerCapture(e.pointerId)
    }}
    tabIndex={0}
    onPointerMove={e => {
      const last = drag.current
      if (!last || last.id !== e.pointerId) return
      const scale = e.currentTarget.getScreenCTM()!.a
      const dx = (e.clientX - last.x) / scale, dy = (e.clientY - last.y) / scale
      if (last.item) {
        setPreview({ ...last.item, mark: moveMark(last.item.mark, dx, dy, map, last.vertex) })
      } else {
        last.x = e.clientX
        last.y = e.clientY
        setView(pan(view, dx, dy, map))
      }
    }}
    onPointerUp={e => {
      if (drag.current?.id !== e.pointerId) return
      if (preview && !busy) move(preview)
      reset()
    }}
    onPointerCancel={reset} onLostPointerCapture={reset}>
    <rect width={map.width} height={map.height} fill="var(--sheet)" />
    {map.url && <image href={map.url} width={map.width} height={map.height} />}
    {project.layers.map(layer => layer.visible && layer.opacity > 0 &&
      <g key={layer.id} opacity={layer.opacity / 100} pointerEvents={layer.locked ? 'none' : 'auto'}>
        {project.items.filter(i => i.layer === layer.id).map(draw)}
      </g>)}
    <polyline points={vertices.join(' ')} fill="none" stroke="#0d9488" strokeWidth={3 * screen} />
    {vertices.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={5 * screen}
      fill="#0f766e" stroke="white" strokeWidth={screen} />)}
    {calibration?.rows.map(({ pixel }, i) => pixel &&
      <g key={i} transform={`translate(${pixel}) scale(${screen})`} pointerEvents="none">
        <circle r="10" stroke="white" strokeWidth="2" fill={i === calibration.active ? '#096459' : '#102538'} />
        <text fill="white" textAnchor="middle" y="4" fontSize="12">{i + 1}</text>
      </g>)}
  </svg>
  {project.controls && !calibration &&
    <Readout svg={svg} controls={project.controls} size={map} t={labels.calibration} />}
  </>
}
