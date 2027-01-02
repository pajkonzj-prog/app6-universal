import { useEffect, useRef, useState } from 'react'
import { cotPackage, cotType } from '../export/cot'
import { downloadBlob } from '../export/exportSymbol'
import { kmz } from '../export/kmz'
import { exportMap, locate } from '../export/sztab'
import type { Labels } from '../i18n/ui'
import type { Raster } from './scene'
import type { Project } from './state/project'

export function ExportPanel({ labels, map, project, close }: {
  labels: Labels, map: Raster, project: Project, close: () => void
}) {
  const t = labels.mapExport
  const dialog = useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const geo = locate(project)
  const features = geo.features ?? []
  const missing = [...new Set(features.filter(f => !cotType(f)).map(f => f.sidc))]

  useEffect(() => { dialog.current?.showModal() }, [])

  async function save(format: 'jpg' | 'pdf' | 'zip' | 'kmz') {
    setBusy(true)
    setFailed(false)
    try {
      const file = format === 'zip' ? cotPackage(features)
        : format === 'kmz' ? await kmz(features) : await exportMap(map, project, format)
      downloadBlob(file, 'sztab.' + format)
      dialog.current?.close()
    } catch { setFailed(true) }
    finally { setBusy(false) }
  }

  return <dialog ref={dialog} aria-label={t.title} className="export-panel"
    onKeyDown={e => e.stopPropagation()} onCancel={e => { if (busy) e.preventDefault() }} onClose={close}>
    <fieldset className="grid gap-3" disabled={busy}>
      <div className="flex items-center justify-between">
        <strong>{t.title}</strong>
        <button aria-label={labels.drawing.cancel} onClick={() => dialog.current?.close()}>×</button>
      </div>
      <p>{t.scope}</p>
      <div className="grid grid-cols-2 gap-2">
        <button onClick={() => save('jpg')}>{t.jpg}</button>
        <button onClick={() => save('pdf')}>{t.pdf}</button>
      </div>
      <strong>{t.atak}</strong>
      <p>{t.geo}</p>
      <div className="grid grid-cols-2 gap-2">
        <button disabled={!features.length || !!missing.length} onClick={() => save('zip')}>{t.zip}</button>
        <button disabled={!features.length} onClick={() => save('kmz')}>{t.kmz}</button>
      </div>
      {geo.error && <p>{t[geo.error]}</p>}
      {!!missing.length && <p role="alert">{t.missing}<br />{missing.join(', ')}</p>}
      {busy && <p role="status">{t.busy}</p>}
      {failed && <p role="alert">{labels.map.exportError}</p>}
    </fieldset>
  </dialog>
}
