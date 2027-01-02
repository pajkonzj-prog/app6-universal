import type { Graphic, Point } from '../render/multipoint'

export type Size = { width: number, height: number }
export type Raster = Size & { url: string }
export type Mark =
  | { kind: 'point', at: Point, sidc: string, icon: string }
  | { kind: 'area', vertices: Point[], graphic: Graphic }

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

export async function readRaster(file: File): Promise<Raster> {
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
