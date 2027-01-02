import { renderSymbolSvg, type RenderMode, type SymbolText } from '../render/milsymbolRenderer'

export type PreparedSymbol = { svg: string, filename: string }

export function prepareSymbol(sidc: string, mode: RenderMode, text: SymbolText = {}): PreparedSymbol | null {
  const svg = renderSymbolSvg(sidc, mode, text)
  return svg ? { svg, filename: `${sidc}-${mode}` } : null
}

export function printSize(svg: string) {
  // milsymbol emits a viewBox in CSS pixels. Keep its origin in the source SVG.
  const box = /\bviewBox="([^"]+)"/.exec(svg)?.[1].trim().split(/[\s,]+/).map(Number)
  if (!box || box.length !== 4 || !box.every(Number.isFinite) || box[2] <= 0 || box[3] <= 0) {
    throw new Error('Invalid SVG viewBox')
  }
  const pixels = (value: number) => Math.ceil(value * 300 / 96)
  return { width: pixels(box[2]), height: pixels(box[3]) }
}

// Fixed PNG pHYs chunk: 9 bytes of data, 11811 px/m on both axes, metre unit, CRC32.
const density = Uint8Array.of(
  0, 0, 0, 9, 0x70, 0x48, 0x59, 0x73,
  0, 0, 0x2e, 0x23, 0, 0, 0x2e, 0x23, 1, 0x78, 0xa5, 0x3f, 0x76,
)

export async function printDensity(png: Blob) {
  const data = new DataView(await png.arrayBuffer())
  // Replace the browser's density if present, otherwise insert before the first IDAT.
  for (let pos = 8; pos + 12 <= data.byteLength; ) {
    const next = pos + 12 + data.getUint32(pos)
    const type = data.getUint32(pos + 4)
    if (type === 0x70485973 || type === 0x49444154) {
      const resume = type === 0x70485973 ? next : pos
      return new Blob([png.slice(0, pos), density, png.slice(resume)], { type: 'image/png' })
    }
    pos = next
  }
  throw new Error('Invalid canvas PNG')
}

function svgBlob(svg: string) {
  return new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
}

export async function rasterize(svg: string) {
  const source = svgBlob(svg)
  const canvas = document.createElement('canvas')
  const { width, height } = printSize(svg)
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d', { alpha: true })
  if (!context) throw new Error('Canvas unavailable')
  const url = URL.createObjectURL(source)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    context.drawImage(image, 0, 0, width, height)
  } finally {
    URL.revokeObjectURL(url)
  }
  const png = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'))
  if (!png) throw new Error('PNG encoding failed')
  return printDensity(png)
}

export async function downloadSymbol(symbol: PreparedSymbol, format: 'svg' | 'png') {
  const blob = format === 'png' ? await rasterize(symbol.svg) : svgBlob(symbol.svg)
  downloadBlob(blob, `${symbol.filename}.${format}`)
}

export function downloadBlob(blob: Blob, filename: string) {
  const link = document.createElement('a')
  link.download = filename
  link.href = URL.createObjectURL(blob)
  try {
    link.click()
  } finally {
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
}
