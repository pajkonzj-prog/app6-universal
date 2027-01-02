import { renderSymbolSvg, type SymbolText } from '../render/milsymbolRenderer'
import type { DrawingCode, Kind } from '../core/drawingCatalog'
import type { Graphic, Point } from '../render/multipoint'

export function pointIcon(code: string, text?: SymbolText) {
  const svg = renderSymbolSvg(code, 'color', text)
  return svg ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) : ''
}

export type Size = { width: number, height: number }
export type Raster = Size & { url: string }
export type Mark =
  | { kind: 'point', at: Point, sidc: string, icon: string, size: number, text: SymbolText }
  | { kind: Kind, code: DrawingCode, vertices: Point[], graphic: Graphic }

export function iconBox(mark: Extract<Mark, { kind: 'point' }>, scale: number) {
  const side = 52 / scale * mark.size / 100
  return { side, x: mark.at[0] - side / 2, y: mark.at[1] - side / 2 }
}

export const initialView = { x: 0, y: 0, zoom: 1 }

export function pan(view: typeof initialView, dx: number, dy: number, size: Size) {
  const limit = (length: number, offset: number) => {
    const max = length * (1 - 1 / view.zoom) / 2
    return Math.max(-max, Math.min(max, offset))
  }
  return { ...view, x: limit(size.width, view.x - dx), y: limit(size.height, view.y - dy) }
}

export function viewport(view: typeof initialView, size: Size) {
  const width = size.width / view.zoom, height = size.height / view.zoom
  return [(size.width - width) / 2 + view.x, (size.height - height) / 2 + view.y, width, height]
}

// Only the renderer uses the synthetic 800 × 500 board. Keep source pixels for export.
export function board(size: Size) {
  const scale = Math.min(800 / size.width, 500 / size.height)
  const dx = (800 - size.width * scale) / 2, dy = (500 - size.height * scale) / 2
  return {
    project: ([x, y]: Point): Point => [x * scale + dx, y * scale + dy],
    inverse: `scale(${1 / scale}) translate(${-dx} ${-dy})`,
    scale,
  }
}

export async function readRaster(file: Blob): Promise<Raster> {
  const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer())
  const starts = (header: number[]) => header.every((b, i) => bytes[i] === b)
  const png = starts([137, 80, 78, 71, 13, 10, 26, 10])
  if (!png && !starts([255, 216, 255])) throw new Error()
  const url = URL.createObjectURL(file.slice(0, file.size, png ? 'image/png' : 'image/jpeg'))
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    return { url, width: image.naturalWidth, height: image.naturalHeight }
  } catch (error) {
    URL.revokeObjectURL(url)
    throw error
  }
}

export function moveMark(mark: Mark, dx: number, dy: number, map: Size, vertex?: number): Mark {
  const points = mark.kind === 'point' ? [mark.at] : mark.vertices
  const moving = vertex === undefined ? points : [points[vertex]]
  function limit(delta: number, axis: 0 | 1, max: number) {
    const values = moving.map(point => point[axis])
    return Math.max(-Math.min(...values), Math.min(delta, max - Math.max(...values)))
  }
  const x = limit(dx, 0, map.width), y = limit(dy, 1, map.height)
  function shift([a, b]: Point): Point { return [a + x, b + y] }
  if (mark.kind === 'point') return { ...mark, at: shift(mark.at) }
  return { ...mark, vertices: points.map((p, i) => vertex === undefined || vertex === i ? shift(p) : p) }
}

export function resizeArea(points: Point[], factor: number, map: Size): Point[] | null {
  function middle(axis: 0 | 1) {
    const values = points.map(p => p[axis])
    return (Math.min(...values) + Math.max(...values)) / 2
  }
  const cx = middle(0), cy = middle(1)
  const next = points.map(([x, y]): Point => [cx + (x - cx) * factor, cy + (y - cy) * factor])
  return next.every(([x, y]) => x >= 0 && x <= map.width && y >= 0 && y <= map.height) ? next : null
}

export function zoomAt(view: typeof initialView, size: Size, factor: number, anchor?: Point) {
  const zoom = Math.min(32, Math.max(1, view.zoom * factor))
  const dx = anchor ? anchor[0] - size.width / 2 - view.x : 0
  const dy = anchor ? anchor[1] - size.height / 2 - view.y : 0
  const ratio = view.zoom / zoom - 1
  return pan({ ...view, zoom }, dx * ratio, dy * ratio, size)
}
