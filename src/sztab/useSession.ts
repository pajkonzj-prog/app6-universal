import { useEffect, useRef, useState } from 'react'
import { transition, type History } from '../core/history'
import type { Labels } from '../i18n/ui'
import { createEngine } from './engine'
import { readRaster, type Raster } from './scene'
import { emptyProject, type Project } from './state/project'
import { exportFile, importFile, persist, readSession, restore } from './state/storage'

const blank = { width: 800, height: 500, url: '' }

export function useSession(t: Labels['map']) {
  const [engine] = useState(createEngine)
  const [history, setHistory] = useState<History<Project>>(() => ({
    past: [], present: emptyProject(t.layer + ' 1'), future: [],
  }))
  const [map, setMap] = useState<Raster>(blank)
  const [busy, setBusy] = useState(true)
  const [status, setStatus] = useState<'local' | 'saving' | 'saved' | 'saveError' | 'loadError'>('local')
  const [error, setError] = useState('')
  const raster = useRef<Blob | null>(null)
  const savedRaster = useRef<Blob | null | undefined>(null)
  const revision = useRef(0)

  useEffect(() => () => { if (map.url) URL.revokeObjectURL(map.url) }, [map])

  function save(project: Project) {
    const id = ++revision.current
    const blob = raster.current
    setStatus('saving')
    persist(project, savedRaster.current === blob ? undefined : blob).then(() => {
      savedRaster.current = blob
      if (id === revision.current) setStatus('saved')
    }, () => { if (id === revision.current) setStatus('saveError') })
  }

  function commit(value: Project | 'undo' | 'redo', gesture?: symbol) {
    const next = transition(history, typeof value === 'string' ? value : { value, gesture })
    if (next === history) return
    setHistory(next)
    save(next.present)
  }

  async function replace(blob: Blob | null, data?: unknown, initial = false) {
    const next = blob ? await readRaster(blob) : blank
    try {
      const project = data === undefined ? emptyProject(t.layer + ' 1') : await restore(data, next, engine.render)
      setHistory({ past: [], present: project, future: [] })
      setMap(next)
      raster.current = blob
      savedRaster.current = initial ? blob : undefined
      if (!initial) {
        save(project)
      } else setStatus('saved')
    } catch (reason) {
      if (next.url) URL.revokeObjectURL(next.url)
      throw reason
    }
  }

  useEffect(() => {
    readSession().then(({ data, raster }) => {
      if (data !== undefined) return replace(raster, data, true)
    }).catch(() => setStatus('loadError')).finally(() => setBusy(false))
    return engine.close
  }, [])

  async function open(file: File, project: boolean) {
    if (!confirm(t.replace)) return false
    setBusy(true)
    setError('')
    try {
      if (project) {
        const { raster, data } = await importFile(file)
        await replace(raster, data)
      } else await replace(file)
      return true
    } catch {
      setError(project ? t.invalidFile : t.error)
      return false
    } finally { setBusy(false) }
  }

  async function clear() {
    if (!confirm(t.confirmClear)) return false
    setBusy(true)
    ++revision.current
    try {
      await persist()
      setHistory({ past: [], present: emptyProject(t.layer + ' 1'), future: [] })
      setMap(blank)
      raster.current = savedRaster.current = null
      setStatus('local')
      setError('')
      return true
    } catch {
      setStatus('saveError')
      return false
    } finally { setBusy(false) }
  }

  async function download() {
    try {
      const link = document.createElement('a')
      link.href = URL.createObjectURL(await exportFile(history.present, raster.current))
      link.download = 'sztab.app6.json'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 30000)
    } catch { setError(t.exportError) }
  }

  return { map, history, commit, open, clear, download, status, busy, setBusy, error, setError, render: engine.render }
}
