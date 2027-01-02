import { MSLookup, WebRenderer } from '@armyc2.c5isr.renderer/mil-sym-ts-web'
import { parseSidc } from '../core/sidcParser'

// Same settings as scripts/report-multipoint.mjs, JMSML Control Measure.
const base = parseSidc('10031000141211020000')
const prefix = base.version + base.context + base.standardIdentity + '25' +
  base.status + base.hqTaskForceDummy + '00'

export type Point = [number, number]
export type Drawing = { code: '1101' | '1201', points: Point[] }
export type Graphic = { sidc: string, path: Point[], label?: { text: string, at: Point } }

function valid(p: Point) {
  return Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) &&
    p[0] >= 0 && p[0] <= 800 && p[1] >= 0 && p[1] <= 500
}

function crossesBoundary(points: Point[]) {
  const turn = ([x, y]: Point, [u, v]: Point, [a, b]: Point) =>
    (u - x) * (b - y) - (v - y) * (a - x)
  const overlap = (a: number, b: number, c: number, d: number) =>
    Math.max(Math.min(a, b), Math.min(c, d)) <= Math.min(Math.max(a, b), Math.max(c, d))
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length]
    for (let j = i + 2; j < points.length; j++) {
      if (i === 0 && j === points.length - 1) continue
      const c = points[j], d = points[(j + 1) % points.length]
      if (overlap(a[0], b[0], c[0], d[0]) && overlap(a[1], b[1], c[1], d[1]) &&
          turn(a, b, c) * turn(a, b, d) <= 0 && turn(c, d, a) * turn(c, d, b) <= 0) return true
    }
  }
  return false
}

export function renderDrawing({ code, points }: Drawing): Graphic | null {
  try {
    if (code !== '1101' && code !== '1201') return null
    const area = code === '1201'
    const sidc = prefix + code.padEnd(6, '0') + '0000'
    const info = MSLookup.getInstance().getMSLInfo(sidc)
    if (!info || info.getVersion() !== Number(base.version) || info.getSymbolSet() !== 25 ||
        info.getEntityCode() !== Number(code) * 100 || info.getGeometry() !== (area ? 'Area' : 'Line') ||
        points.length < info.getMinPointCount() || points.length > 64 || !points.every(valid) ||
        new Set(points.map(p => p.join())).size !== points.length) return null
    if (area && crossesBoundary(points)) return null
    if (area && !points.reduce((sum, [x, y], i) => {
      const [u, v] = points[(i + 1) % points.length]
      return sum + x * v - y * u
    }, 0)) return null

    // Synthetic extent only. Invert the SVG y-axis for GeoJSON.
    const controls = points.map(([x, y]) => [x / 1000, (500 - y) / 1000].join()).join(' ')
    const result = JSON.parse(WebRenderer.RenderSymbol2D('', '', '', sidc, controls,
      800, 500, '0,0,0.8,0.5', new Map(), new Map(), WebRenderer.OUTPUT_FORMAT_GEOJSON))
    function project([x, y]: Point): Point {
      return [Math.round(x * 1000), 500 - Math.round(y * 1000)]
    }
    if (result.type !== 'FeatureCollection') return null
    type Geometry = { type: 'MultiLineString', coordinates: Point[][] } |
      { type: 'Point', coordinates: Point } | { type: 'Polygon' }
    const features: { geometry: Geometry, properties: { label: string } }[] = result.features
    const find = (kind: string) => features.find(f => f.geometry.type === kind)
    const line = find('MultiLineString')?.geometry
    if (line?.type !== 'MultiLineString' || line.coordinates.length !== 1) return null
    const path = line.coordinates[0].map(project)
    if (!path || !path.every(valid) || path.length < (area ? 4 : 2) ||
        (area && path[0].join() !== path.at(-1)?.join())) return null
    const marker = find('Point')
    if (marker?.geometry.type === 'Point') {
      const at = project(marker.geometry.coordinates)
      if (valid(at) && typeof marker.properties.label === 'string') {
        return { sidc, path, label: { text: marker.properties.label, at } }
      }
    }
    return { sidc, path }
  } catch {
    return null
  }
}
