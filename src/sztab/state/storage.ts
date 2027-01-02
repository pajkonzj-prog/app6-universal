import { calibrate } from '../georeference'
import { supports } from '../../core/drawingCatalog'
import { textLimit } from '../../core/symbolUrl'
import { textKeys, type SymbolText } from '../../render/milsymbolRenderer'
import type { Drawing, Graphic, Point } from '../../render/multipoint'
import { board, pointIcon, type Size } from '../scene'
import type { Project, Item } from './project'

export type Render = (drawing: Drawing) => Promise<Graphic>

function snapshot(project: Project) {
  return {
    version: 1,
    controls: project.controls,
    layers: project.layers,
    items: project.items.map(({ id, layer, mark }) => ({
      id, layer, mark: mark.kind === 'point'
        ? { kind: mark.kind, at: mark.at, size: mark.size, text: mark.text, sidc: mark.sidc }
        : { kind: mark.kind, vertices: mark.vertices, code: mark.code },
    })),
  }
}

function check(condition: unknown): asserts condition {
  if (!condition) throw new Error('Invalid project')
}

// Only accept source geometry and text. Never trust serialized SVG, hrefs or transforms.
export async function restore(data: unknown, size: Size, render: Render): Promise<Project> {
  const raw = data as Project & { version: number }
  check(raw.version === 1 && Array.isArray(raw.layers) && raw.layers.length && Array.isArray(raw.items))
  const ids = new Set<string>()
  function unique(id: string) {
    check(typeof id === 'string' && id.length > 0 && id.length <= 100 && !ids.has(id))
    ids.add(id)
  }
  const layers = raw.layers.map(({ id, name, visible, locked, opacity }) => {
    unique(id)
    check(typeof name === 'string' && name.length <= 100 && typeof visible === 'boolean' &&
      typeof locked === 'boolean' && Number.isFinite(opacity) && opacity >= 0 && opacity <= 100)
    return { id, name, visible, locked, opacity }
  })
  const grid = board(size)
  function valid(p: Point) {
    return Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) &&
      p[0] >= 0 && p[0] <= size.width && p[1] >= 0 && p[1] <= size.height
  }
  const items: Item[] = []
  for (const { id, layer, mark } of raw.items) {
    unique(id)
    check(layers.some(l => l.id === layer))
    if (mark.kind === 'point') {
      const { at, size, sidc } = mark
      check(valid(at) && Number.isFinite(size) && size >= 25 && size <= 300)
      const text: SymbolText = {}
      for (const key of textKeys) {
        const value = mark.text[key]
        if (value === undefined) continue
        check(typeof value === 'string' && value.length <= textLimit)
        text[key] = value
      }
      const icon = pointIcon(sidc, text)
      check(icon)
      items.push({ id, layer, mark: { kind: 'point', at, size, sidc, text, icon } })
    } else {
      const { kind, code, vertices } = mark
      check((kind === 'line' || kind === 'area') && supports(kind, code) &&
        Array.isArray(vertices) && vertices.length <= 64 && vertices.every(valid))
      const graphic = await render({ code, points: vertices.map(grid.project) })
      items.push({ id, layer, mark: { kind, code, vertices, graphic } })
    }
  }
  if (raw.controls === undefined) return { layers, items }
  check(Array.isArray(raw.controls) && [3, 4].includes(raw.controls.length))
  const controls = raw.controls.map(({ pixel, position: { lat, lon } }) => {
    check(valid(pixel))
    return { pixel, position: { lat, lon } }
  })
  check(calibrate(controls))
  return { layers, items, controls }
}

export async function exportFile(project: Project, raster: Blob | null) {
  const map = raster && await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1])
    reader.onerror = reject
    reader.readAsDataURL(raster)
  })
  return new Blob([JSON.stringify({ ...snapshot(project), map })], { type: 'application/json' })
}

export async function importFile(file: Blob) {
  const data = JSON.parse(await file.text())
  check(data.map === null || typeof data.map === 'string')
  const raster = data.map === null ? null : new Blob([Uint8Array.from(atob(data.map), c => c.charCodeAt(0))])
  return { data, raster }
}

function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('app6-sztab', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('session')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function readSession() {
  const db = await open()
  return new Promise<{ data: unknown, raster: Blob | null }>((resolve, reject) => {
    const tx = db.transaction('session')
    const store = tx.objectStore('session')
    const data = store.get('project'), raster = store.get('map')
    tx.oncomplete = () => resolve({ data: data.result, raster: raster.result ?? null })
    tx.onabort = reject
    db.close()
  })
}

// Serialize writes including clear. Undefined raster keeps the current Blob untouched.
let pending = Promise.resolve()
export function persist(project?: Project, raster?: Blob | null) {
  pending = pending.catch(() => {}).then(async () => {
    const db = await open()
    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction('session', 'readwrite')
      const store = tx.objectStore('session')
      tx.oncomplete = () => resolve()
      tx.onabort = reject
      db.close()
      if (!project) store.clear()
      else {
        store.put(snapshot(project), 'project')
        if (raster === null) store.delete('map')
        else if (raster) store.put(raster, 'map')
      }
    })
  })
  return pending
}
