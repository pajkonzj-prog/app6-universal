import { expect, it } from 'vitest'
import { transition } from '../../core/history'
import { catalog } from '../../core/drawingCatalog'
import { renderDrawing } from '../../render/multipoint'
import { initialView, moveMark, zoomAt } from '../scene'
import { addLayer, emptyProject, putItem, removeItem, removeLayer, updateLayer, type Item } from './project'
import { exportFile, importFile, restore, type Render } from './storage'

const size = { width: 800, height: 500 }
const base = addLayer(emptyProject('A'), 'B')
const [a, b] = base.layers
const item: Item = { id: 'p', layer: a.id, mark: {
  kind: 'point', at: [100, 120], sidc: '10031000141211020000',
  text: { uniqueDesignation: 'Łódź' }, size: 125, icon: 'untrusted',
} }
const project = putItem(base, item)
const render: Render = async drawing => {
  const result = renderDrawing(drawing)
  if (!result) throw new Error()
  return result
}

it('renames and adjusts opacity without mutating earlier snapshots', () => {
  const next = updateLayer(base, a.id, { opacity: 0, name: 'Ł' })
  expect(next.layers[0]).toMatchObject({ opacity: 0, name: 'Ł' })
  expect(a).toMatchObject({ opacity: 100, name: 'A' })
  expect(updateLayer(next, a.id, { opacity: 101 })).toBe(next)
})

it.each([{ locked: true }, { visible: false }])('protects source and destination %o', patch => {
  const blocked = updateLayer(project, a.id, patch)
  expect(removeItem(blocked, item.id)).toBe(blocked)
  expect(putItem(blocked, { ...item, layer: b.id })).toBe(blocked)
  const target = updateLayer(project, b.id, patch)
  expect(putItem(target, { ...item, layer: b.id })).toBe(target)
})

it('moves, reassigns, deletes and restores an object with its layer', () => {
  const next = putItem(project, { ...item, layer: b.id, mark: moveMark(item.mark, 20, -20, size) })
  expect(next.items).toMatchObject([{ layer: b.id, mark: { at: [120, 100] } }])
  expect(removeItem(next, item.id).items).toEqual([])
  const deleted = removeLayer(next, b.id)
  expect(deleted.items).toEqual([])
  expect(removeLayer(deleted, a.id)).toBe(deleted)
  const h = transition({ past: [], present: next, future: [] }, { value: deleted })
  expect(transition(h, 'undo').present).toBe(next)
  expect(transition(transition(h, 'undo'), 'redo').present).toBe(deleted)
  const locked = updateLayer(next, b.id, { locked: true })
  expect(removeLayer(locked, b.id)).toBe(locked)
})

it('anchors zoom at cursor and clamps to fit', () => {
  const view = zoomAt(initialView, size, 2, [200, 125])
  expect(view).toEqual({ x: -100, y: -62.5, zoom: 2 })
  expect(zoomAt(view, size, 0.1, [200, 125])).toEqual(initialView)
})

it('round trips three kinds using source data only', async () => {
  const { data, raster } = await importFile(await exportFile(project, null))
  expect(raster).toBeNull()
  expect(data.items[0].mark.icon).toBeUndefined()
  for (const kind of ['line', 'area'] as const) {
    data.items.push({ id: kind, layer: b.id, mark: {
      kind, code: catalog[kind][0], vertices: [[100, 400], [220, 100], [700, 400]],
    } })
  }
  const next = await restore(data, size, render)
  expect(next.items[0].mark).toMatchObject({ icon: expect.stringMatching(/^data:image\/svg/), text: { uniqueDesignation: 'Łódź' } })
  expect(next.items.slice(1).map(i => i.mark.kind)).toEqual(['line', 'area'])
  const copy = await importFile(await exportFile(next, null))
  expect(await restore(copy.data, size, render)).toEqual(next)
})

it('rejects invalid references, duplicate IDs and invalid geometry', async () => {
  const data = { ...project, version: 1 }
  await expect(restore({ ...data, layers: [a, a] }, size, render)).rejects.toThrow()
  await expect(restore({ ...data, layers: [b] }, size, render)).rejects.toThrow()
  await expect(restore({ ...data, items: [{ ...item, mark: { ...item.mark, at: [-1, 0] } }] }, size, render)).rejects.toThrow()
})
