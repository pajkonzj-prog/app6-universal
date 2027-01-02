import { useRef } from 'react'
import type { Labels } from '../i18n/ui'
import { addLayer, removeLayer, updateLayer, type Project } from './state/project'

export function Layers({ t, project, commit, active, select }: {
  t: Labels['map'], project: Project, commit: (next: Project, gesture?: symbol) => void,
  active: string, select: (id: string) => void
}) {
  const gesture = useRef(Symbol())
  function begin() { gesture.current = Symbol() }
  return <>
    <div className="flex items-center justify-between">
      <strong>{t.layers}</strong>
      <button onClick={() => {
        const next = addLayer(project, t.layer + ' ' + (project.layers.length + 1))
        commit(next)
        select(next.layers.at(-1)!.id)
      }}>+ {t.add}</button>
    </div>
    {[...project.layers].reverse().map(l => {
      const change = (patch: Parameters<typeof updateLayer>[2], group?: symbol) =>
        commit(updateLayer(project, l.id, patch), group)
      return <div key={l.id} className="layer" data-active={active === l.id}>
        <div className="flex items-center gap-2">
          <input type="radio" name="layer" aria-label={l.name || t.layer} checked={active === l.id}
            onChange={() => select(l.id)} />
          <input aria-label={t.layer} maxLength={100} value={l.name} onFocus={begin}
            onChange={e => change({ name: e.target.value }, gesture.current)} />
          <button aria-label={t.removeLayer} title={t.removeLayer} disabled={l.locked || project.layers.length === 1}
            onClick={() => {
              if (confirm(t.confirmLayer)) commit(removeLayer(project, l.id))
            }}>×</button>
        </div>
        <div className="flex flex-wrap gap-3">
          <label><input type="checkbox" checked={l.visible} onChange={() => change({ visible: !l.visible })} /> {t.visible}</label>
          <label><input type="checkbox" checked={l.locked} onChange={() => change({ locked: !l.locked })} /> {t.locked}</label>
        </div>
        <label className="flex items-center gap-2">{t.opacity}
          <input className="min-w-0 flex-1" type="range" min="0" max="100" value={l.opacity}
            onFocus={begin} onPointerDown={begin} onChange={e => change({ opacity: e.target.valueAsNumber }, gesture.current)} />
          <span>{l.opacity}%</span>
        </label>
      </div>
    })}
  </>
}
