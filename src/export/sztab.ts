import { validPosition, type Position } from '../sztab/coordinates'
import { calibrate } from '../sztab/georeference'
import { board, iconBox, type Mark, type Raster } from '../sztab/scene'
import type { Project } from '../sztab/state/project'

export function visibleLayers({ layers, items }: Project) {
  return layers.filter(l => l.visible && l.opacity > 0).map(layer => ({
    opacity: layer.opacity / 100,
    marks: items.filter(i => i.layer === layer.id).map(i => i.mark),
  }))
}

export type Feature = { mark: Mark, sidc: string, name: string, positions: Position[] }

export function locate(project: Project) {
  const geo = project.controls && calibrate(project.controls)
  if (!geo) return { error: 'calibrate' } as const
  const features: Feature[] = []
  for (const { marks } of visibleLayers(project)) {
    for (const mark of marks) {
      const positions = (mark.kind === 'point' ? [mark.at] : mark.vertices).map(geo.toPosition)
      if (!positions.every(validPosition)) return { error: 'outside' } as const
      const sidc = mark.kind === 'point' ? mark.sidc : mark.graphic.sidc
      const name = mark.kind === 'point' ? mark.text.uniqueDesignation?.trim() || sidc : sidc
      features.push({ mark, positions, sidc, name })
    }
  }
  if (!features.length) return { error: 'empty' } as const
  return { features }
}

// Decimal degrees without binary floating-point tails or scientific notation near zero.
export function degrees(value: number) {
  return value.toFixed(9).replace(/\.?0+$/, '')
}

export function xml(text: string) {
  return text.replace(/[^\t\n\r\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '')
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&apos;')
}

// Render the saved layers in source pixels. No handles, draft, night filter or calibration markers.
export function overlay(map: Raster, project: Project) {
  const grid = board(map)
  function draw(mark: Mark) {
    if (mark.kind === 'point') {
      const { x, y, side } = iconBox(mark, grid.scale)
      if (!mark.icon.startsWith('data:image/svg+xml;')) throw new Error('Icon')
      return `<image href="${xml(mark.icon)}" x="${x}" y="${y}" width="${side}" height="${side}"/>`
    }
    const fill = mark.kind === 'area' ? '#5eead466' : 'none'
    const labels = mark.graphic.labels.map(({ text, transform }) =>
      `<text transform="${xml(transform)}" text-anchor="middle" dominant-baseline="central"
        stroke="white" stroke-width="3" paint-order="stroke" font-weight="bold">${xml(text)}</text>`)
    return `<g transform="${grid.inverse}"><polyline points="${mark.graphic.path.join(' ')}"
      fill="${fill}" stroke="#102538" stroke-width="3"/>${labels.join('')}</g>`
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${map.width}" height="${map.height}"
    font-family="sans-serif" font-size="14">${visibleLayers(project).map(({ opacity, marks }) =>
      `<g opacity="${opacity}">${marks.map(draw).join('')}</g>`).join('')}</svg>`
}

async function jpeg(map: Raster, project: Project) {
  const canvas = document.createElement('canvas')
  canvas.width = map.width
  canvas.height = map.height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas')
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, map.width, map.height)
  async function paint(url: string) {
    const image = new Image()
    image.src = url
    await image.decode()
    ctx!.drawImage(image, 0, 0, map.width, map.height)
  }
  if (map.url) await paint(map.url)
  const url = URL.createObjectURL(new Blob([overlay(map, project)], { type: 'image/svg+xml' }))
  try {
    await paint(url)
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(
      blob => blob?.type === 'image/jpeg' ? resolve(blob) : reject(new Error('JPEG')), 'image/jpeg', 0.95))
  } finally {
    URL.revokeObjectURL(url)
    canvas.width = canvas.height = 0
  }
}

export async function exportMap(map: Raster, project: Project, format: 'jpg' | 'pdf') {
  const image = await jpeg(map, project)
  if (format === 'jpg') return image
  const { PDFDocument, PageSizes } = await import('pdf-lib')
  const pdf = await PDFDocument.create()
  const jpg = await pdf.embedJpg(await image.arrayBuffer())
  const [short, long] = PageSizes.A4
  const page = pdf.addPage(map.width > map.height ? [long, short] : [short, long])
  const { width, height } = page.getSize()
  const size = jpg.scaleToFit(width, height)
  page.drawImage(jpg, { ...size, x: (width - size.width) / 2, y: (height - size.height) / 2 })
  return new Blob([new Uint8Array(await pdf.save())], { type: 'application/pdf' })
}
