import { catalog } from '../core/drawingCatalog'
import { drawingSvg } from '../export/drawingFiles'
import en from '../../locales/en/symbols.json'
import { expect, it } from 'vitest'
import { renderDrawing, type Point } from './multipoint'
import { parseSidc } from '../core/sidcParser'
import db from '../data/symbols-master.json'

const points: Point[] = [[100, 400], [220, 100], [700, 400]]

it('renders a boundary and a closed area in board coordinates using JMSML keys', () => {
  for (const code of ['1101', '1201'] as const) {
    const graphic = renderDrawing({ code, points })!
    const fields = parseSidc(graphic.sidc)
    expect(fields.symbolSet).toBe('25')
    expect(fields.entity + fields.entityType).toBe(code)
    expect(db.entities['25']).toHaveProperty(code)
    expect(graphic.path).toEqual(code === '1101' ? points : [...points, points[0]])
    if (code === '1201') expect(graphic.labels[0]?.text).toBeTruthy()
  }
})

it('accepts a two-point boundary but requires three distinct vertices for an area', () => {
  expect(renderDrawing({ code: '1101', points: points.slice(0, 2) })?.path).toHaveLength(2)
  expect(renderDrawing({ code: '1201', points: points.slice(0, 2) })).toBeNull()
  expect(renderDrawing({ code: '1201', points: [[10, 10], [50, 50], [100, 100]] })).toBeNull()
})

it('rejects invalid coordinates, duplicates and oversized drawings', () => {
  for (const invalid of [[-1, 1], [800, 501], [NaN, 0], points[0]] as Point[]) {
    expect(renderDrawing({ code: '1101', points: [...points, invalid] })).toBeNull()
  }
  expect(renderDrawing({ code: '1101', points: Array.from({ length: 65 }, (_, i) => [i, i]) })).toBeNull()
})

it('rejects a self-intersecting area even when its signed area is nonzero', () => {
  const crossed: Point[] = [[100, 100], [500, 300], [500, 100], [100, 400]]
  expect(renderDrawing({ code: '1201', points: crossed })).toBeNull()
})

for (const kind of ['line', 'area'] as const) {
  it.each([...catalog[kind]])('renders JMSML %s at the minimum vertex count and exports every label', code => {
    const area = kind === 'area'
    const vertices = area ? points : points.slice(0, 2)
    expect(en.symbolSets['25'].entities[code].name).toBe(db.entities['25'][code])
    const graphic = renderDrawing({ code, points: vertices })!
    const fields = parseSidc(graphic.sidc)
    expect(fields.symbolSet).toBe('25')
    expect(fields.entity + fields.entityType).toBe(code)
    expect(graphic.path).toEqual(area ? [...vertices, vertices[0]] : vertices)
    expect(graphic.labels).toHaveLength(area ? 1 : code === '1101' ? 0 : 2)
    const svg = drawingSvg(graphic, code)
    expect(svg).toContain(area ? 'fill="#99f6e466"' : 'fill="none"')
    for (const label of graphic.labels) {
      expect(svg).toContain(`transform="${label.transform}"`)
      expect(svg).toContain(`>${label.text}</text>`)
    }
  })
}
