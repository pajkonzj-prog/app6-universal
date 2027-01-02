import { expect, it } from 'vitest'
import { board, initialView, moveMark, resizeArea, pan, viewport, type Mark } from './scene'
import { catalog } from '../core/drawingCatalog'
import { renderDrawing, type Point } from '../render/multipoint'

it.each([[4032, 3024], [720, 1280], [800, 500]])('keeps map coordinates stable at %i × %i', (width, height) => {
  const size = { width, height }
  const zoomed = pan({ ...initialView, zoom: 2 }, -width, height, size)
  expect(viewport(zoomed, size)).toEqual([width / 2, 0, width / 2, height / 2])
  const restored = pan({ ...zoomed, zoom: 1 }, 0, 0, size)
  expect(viewport(restored, size)).toEqual([0, 0, width, height])
  const vertices: Point[] = [[width / 8, height / 4], [width / 2, height / 8], [width / 2, height / 2]]
  const grid = board(size)
  const points = vertices.map(grid.project)
  const graphic = renderDrawing({ code: catalog.area[0], points })
  expect(graphic?.path).toHaveLength(4)
  expect(graphic?.path[0]).toEqual(graphic?.path.at(-1))
  expect(vertices.map(grid.project)).toEqual(points)
})

it('rejects a degenerate area without changing the map', () => {
  const grid = board({ width: 800, height: 500 })
  const points: Point[] = [[10, 10], [50, 50], [10, 10]]
  expect(renderDrawing({ code: catalog.area[0], points: points.map(grid.project) })).toBeNull()
})

const map = { width: 800, height: 500 }
const vertices: Point[] = [[100, 400], [220, 100], [700, 400]]
const code = catalog.area[0]
const area: Mark = { kind: 'area', vertices, code, graphic: renderDrawing({ points: vertices, code })! }

it('moves all vertices by the same bounded delta without modifying the saved area', () => {
  expect(moveMark(area, 200, -175, map)).toMatchObject({ vertices: [[200, 300], [320, 0], [800, 300]] })
  expect(area.vertices[0]).toEqual([100, 400])
})

it('moves a single handle independently and clamps it to the map', () => {
  expect(moveMark(area, -500, 300, map, 0)).toMatchObject({ vertices: [[0, 500], [220, 100], [700, 400]] })
})

it('preserves point size and text when moving the anchor', () => {
  const point: Mark = { kind: 'point', at: [100, 200], sidc: '10031000141211020000',
    size: 150, text: { uniqueDesignation: '1/2' }, icon: '' }
  expect(moveMark(point, 80, -400, map)).toEqual({ ...point, at: [180, 0] })
  expect(point.at).toEqual([100, 200])
})

it('resizes around the bounding box centre and rejects overflow', () => {
  const smaller = resizeArea(vertices, 0.8, map)!
  expect(smaller).toEqual([[160, 370], [256, 130], [640, 370]])
  expect(resizeArea(smaller, 1.25, map)).toEqual(vertices)
  expect(resizeArea(vertices, 2, map)).toBeNull()
})
