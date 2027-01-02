import { expect, it } from 'vitest'
import { board, initialView, pan, viewport } from './scene'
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
