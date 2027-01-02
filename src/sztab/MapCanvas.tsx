import { useEffect, useMemo, useRef, useState } from 'react'
import { catalog, type Kind } from '../core/drawingCatalog'
import type { Labels } from '../i18n/ui'
import type { Point } from '../render/multipoint'
import { Board, type Tool } from './Board'
import { CalibrationPanel, startCalibration, type CalibrationDraft } from './CalibrationPanel'
import { ExportPanel } from './ExportPanel'
import { Layers } from './Layers'
import { GraphicSelect, MarkEditor, SizeControl } from './MarkEditor'
import { board, initialView, pointIcon, zoomAt } from './scene'
import { editable, putItem, removeItem, type Item } from './state/project'
import { useSession } from './useSession'
import './workspace.css'

type Props = { active: boolean, lang: string, labels: Labels, code: string }
const keys = { select: 'V', hand: 'H', point: 'P', line: 'L', area: 'A', calibrate: 'G' }

export default function MapCanvas({ active, lang, labels, code }: Props) {
  const { map: t, drawing: d } = labels
  const session = useSession(t)
  const { history, map, commit, busy, setBusy, setError } = session
  const project = history.present
  const [exporting, setExporting] = useState(false)
  const [night, setNight] = useState(false)
  const [panel, setPanel] = useState(() => window.innerWidth > 720)
  const [mode, setMode] = useState<Tool>('select')
  const [calibration, setCalibration] = useState<CalibrationDraft>()
  const [space, setSpace] = useState(false)
  const [view, setView] = useState(initialView)
  const [layerId, setLayerId] = useState('')
  const layer = project.layers.find(l => l.id === layerId) ?? project.layers[0]
  const [draft, setDraft] = useState<Item>()
  const original = project.items.find(i => i.id === draft?.id)
  const selected = original && editable(project, original.layer) ? draft : undefined
  const [vertices, setVertices] = useState<Point[]>([])
  const [types, setTypes] = useState<{ [K in Kind]: typeof catalog[K][number] }>({
    line: catalog.line[0], area: catalog.area[0],
  })
  const [size, setSize] = useState(100)
  const icon = useMemo(() => pointIcon(code), [code])
  const file = useRef<HTMLInputElement>(null)
  const image = useRef<HTMLInputElement>(null)
  const names = { select: t.select, hand: t.hand, point: t.point, line: d.line, area: d.area, calibrate: labels.calibration.title }
  const drawing = mode === 'line' || mode === 'area' ? mode : undefined
  const enabled = editable(project, layer.id)
  const required = drawing === 'line' ? 2 : 3

  function pick(item?: Item) {
    setDraft(item)
    setError('')
    if (item) {
      setLayerId(item.layer)
      setPanel(true)
    }
  }

  function tool(next: Tool) {
    pick()
    setMode(next)
    setCalibration(next === 'calibrate' ? calibration ?? startCalibration(project.controls) : undefined)
    if (next === 'calibrate') setPanel(true)
    setVertices([])
    if (next !== 'select' && next !== 'hand' && window.innerWidth > 720) setPanel(true)
  }

  function reset() {
    tool('select')
    setView(initialView)
    setLayerId('')
  }

  function undo(action: 'undo' | 'redo') {
    if (vertices.length) {
      if (action === 'undo') setVertices(vertices.slice(0, -1))
      return
    }
    pick()
    if (calibration) tool('select')
    commit(action)
  }

  function remove() {
    if (!selected) return
    commit(removeItem(project, selected.id))
    pick()
  }

  function place(at: Point) {
    if (calibration) {
      const rows = calibration.rows.map((row, i) => i === calibration.active ? { ...row, pixel: at } : row)
      const next = rows.findIndex(row => !row.pixel)
      setCalibration({ rows, active: next < 0 ? calibration.active : next })
      if (next < 0) setPanel(true)
      return
    }
    if (!enabled) return setPanel(true)
    setError('')
    if (mode === 'point' && icon) {
      commit(putItem(project, { id: crypto.randomUUID(), layer: layer.id,
        mark: { kind: 'point', icon, at, sidc: code, text: {}, size } }))
    } else if (drawing && vertices.length < 64) setVertices([...vertices, at])
  }

  async function apply(item?: Item, kind?: Kind) {
    const mark = item?.mark
    if (mark?.kind === 'point') {
      if (item && mark.icon && editable(project, item.layer)) {
        commit(putItem(project, item))
        pick(item)
      }
      return
    }
    const shape = mark?.kind ?? kind
    if (!shape || (!item && !enabled)) return
    const points = mark?.vertices ?? vertices
    const type = mark?.code ?? types[shape]
    setBusy(true)
    setError('')
    try {
      const graphic = await session.render({ code: type, points: points.map(board(map).project) })
      const next: Item = { id: item?.id ?? crypto.randomUUID(), layer: item?.layer ?? layer.id,
        mark: { kind: shape, vertices: points, code: type, graphic } }
      commit(putItem(project, next))
      if (item) pick(next)
      setVertices([])
    } catch (reason) {
      setError(reason instanceof Error && reason.message === 'Geometry' ? d.invalid : d.unavailable)
    } finally { setBusy(false) }
  }

  useEffect(() => {
    if (!active) { setSpace(false); return }
    function down(e: KeyboardEvent) {
      if (busy || (e.target instanceof Element && e.target.closest('input,textarea,select,[contenteditable]'))) return
      const key = e.key.toUpperCase()
      if (e.ctrlKey || e.metaKey) {
        if (key !== 'Z' && key !== 'Y') return
        e.preventDefault()
        undo(key === 'Y' || e.shiftKey ? 'redo' : 'undo')
      } else if (!e.altKey) {
        if (e.code === 'Space') { e.preventDefault(); setSpace(true) }
        if (key === 'DELETE' || key === 'BACKSPACE') { e.preventDefault(); remove() }
        if (key === 'ESCAPE') tool('select')
        const next = (Object.keys(keys) as Tool[]).find(k => keys[k] === key)
        if (next && !e.repeat) tool(next)
      }
    }
    function up(e: KeyboardEvent) { if (e.code === 'Space') setSpace(false) }
    function blur() { setSpace(false) }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
    }
  })

  const finish = drawing && <button className="finish" aria-pressed="true" disabled={busy || !enabled || vertices.length < required}
    onClick={() => apply(undefined, drawing)}>{drawing === 'line' ? t.finishLine : t.finish}</button>

  return <section className="staff" data-night={night} aria-label={t.title}>
    <fieldset disabled={busy} className="bar">
      {([image, file] as const).map((ref, i) => <span key={i}>
        <button onClick={() => ref.current?.click()}>{i ? t.import : t.open}</button>
        <input hidden ref={ref} aria-label={i ? t.import : t.open} type="file"
          accept={i ? '.json,application/json' : 'image/png,image/jpeg'} onChange={async e => {
            const input = e.target.files?.[0]
            e.target.value = ''
            if (input && await session.open(input, !!i)) reset()
          }} />
      </span>)}
      <button onClick={() => setExporting(true)}>{labels.mapExport.title}</button>
      <button onClick={session.download}>{t.export}</button>
      <button disabled={!vertices.length && !history.past.length} onClick={() => undo('undo')}
        title="Ctrl+Z">↶ {vertices.length ? d.undo : d.undoEdit}</button>
      <button disabled={!!vertices.length || !history.future.length} onClick={() => undo('redo')}
        title="Ctrl+Y">↷ {d.redoEdit}</button>
      {finish}
      <button className="ml-auto" onClick={() => setNight(!night)}>{night ? t.day : t.night}</button>
      <button className="danger" onClick={async () => { if (await session.clear()) reset() }}>{t.clear}</button>
      <button aria-expanded={panel} onClick={() => setPanel(!panel)}>{t.panel} {panel ? '›' : '‹'}</button>
    </fieldset>
    <div className="relative flex min-h-0 flex-1">
      <fieldset disabled={busy} className="rail">
        {(Object.keys(keys) as Tool[]).map(k =>
          <button key={k} aria-pressed={(space ? 'hand' : mode) === k} onClick={() => calibration && k === mode ? setPanel(!panel) : tool(k)}>
            <kbd>{keys[k]}</kbd>{names[k]}
          </button>)}
        <button aria-label={t.zoomIn} onClick={() => setView(zoomAt(view, map, 1.25))}>＋</button>
        <button aria-label={t.zoomOut} onClick={() => setView(zoomAt(view, map, 0.8))}>−</button>
        <button onClick={() => setView(initialView)}>{t.fit}</button>
        <button aria-expanded={panel} onClick={() => setPanel(!panel)}>{t.panel}</button>
      </fieldset>
      <div className="flex min-w-0 flex-1 flex-col">
        <Board calibration={calibration} labels={labels} map={map} title={t.title} project={project} selected={selected} vertices={vertices}
          tool={space ? 'hand' : mode} busy={busy} view={view} setView={setView} pick={pick} place={place} move={apply} />
      </div>
      {panel && <aside className="inspector">
        <fieldset disabled={busy} className="grid gap-3">
          <div className="flex items-center justify-between">
            <strong>{selected ? t.edit : names[mode]}</strong>
            <button aria-label={t.panel} onClick={() => setPanel(false)}>×</button>
          </div>
          {calibration ? <CalibrationPanel labels={labels} draft={calibration} change={setCalibration}
            existing={!!project.controls} cancel={() => tool('select')}
            locate={active => {
              setCalibration({ ...calibration, active })
              if (window.innerWidth <= 720) setPanel(false)
            }}
            save={controls => { commit({ ...project, controls }); tool('select') }} /> : <>
          {selected && original ? <>
            <label>{t.layer}
              <select value={selected.layer} onChange={e => setDraft({ ...selected, layer: e.target.value })}>
                {project.layers.map(l => <option key={l.id} disabled={!editable(project, l.id)} value={l.id}>{l.name}</option>)}
              </select>
            </label>
            {selected.mark.kind !== 'point' && <output>{labels.label} · {selected.mark.graphic.sidc}</output>}
            <MarkEditor key={selected.id} labels={labels} lang={lang} mark={selected.mark}
              original={original.mark} map={map} change={mark => setDraft({ ...selected, mark })} />
            <div className="flex flex-wrap gap-1">
              <button aria-pressed="true" disabled={!editable(project, selected.layer) ||
                (selected.mark.kind === 'point' && !selected.mark.icon)} onClick={() => apply(selected)}>{t.apply}</button>
              <button onClick={() => pick()}>{d.cancel}</button>
              <button className="danger" onClick={remove}>{t.remove}</button>
            </div>
          </> : mode === 'point' ? <>
            {icon ? <img src={icon} width="60" alt={code} /> : labels.unavailable}
            <code>{code}</code>
            <SizeControl label={t.size} value={size} change={setSize} />
          </> : drawing ? <>
            <GraphicSelect kind={drawing} lang={lang} label={d.symbol} value={types[drawing]}
              change={value => setTypes({ ...types, [drawing]: value })} />
            <span>{vertices.length >= required ? d.count : drawing === 'line' ? d.needLine : d.needArea} {vertices.length}/64</span>
            <button onClick={() => tool('select')}>{d.cancel}</button>
          </> : <p>{t.hint}</p>}
          {!enabled && <p>{t.blocked}</p>}
          <Layers t={t} project={project} active={layer.id} commit={(next, gesture) => {
            if (selected && (!editable(next, selected.layer) || !editable(next, original!.layer))) pick()
            commit(next, gesture)
          }} select={id => { pick(); setLayerId(id); setVertices([]) }} />
          </>}
        </fieldset>
      </aside>}
    </div>
    {exporting && <ExportPanel labels={labels} map={map} project={project} close={() => setExporting(false)} />}
    <footer className="bar">
      <span role="status">{busy ? d.busy : t[session.status]}</span>
      {session.error && <span role="alert">{session.error}</span>}
      <span className="ml-auto">{layer.name} · {t.objects} {project.items.length}</span>
      <span>{Math.round(view.zoom * 100)}%</span>
    </footer>
  </section>
}
