import { forward, toPoint } from 'mgrs'
import proj4 from 'proj4'

export type Position = { lat: number, lon: number }
export const formats = ['wgs', 'utm', 'mgrs'] as const
export type Format = typeof formats[number]

export function validPosition({ lat, lon }: Position) {
  return Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180
}

function utm(zone: number, south: boolean) {
  return proj4('+proj=utm +zone=' + zone + (south ? ' +south' : '') + ' +datum=WGS84 +units=m')
}

export function formatPosition(p: Position, format: Format): string {
  if (!validPosition(p)) return ''
  const { lat, lon } = p
  if (format === 'wgs') return lat.toFixed(7) + ' ' + lon.toFixed(7)
  if (lat < -80 || lat > 84) return ''
  // Use the MGRS zone for both formats, including Norway and Svalbard.
  const grid = forward([lon, lat], 5)
  if (format === 'mgrs') return grid.padStart(15, '0')
  const zone = parseInt(grid, 10)
  const [e, n] = utm(zone, lat < 0).forward([lon, lat])
  return [zone, lat < 0 ? 'S' : 'N', e.toFixed(2), n.toFixed(2)].join(' ')
}

// Grid zone and band boundaries lie on whole degrees. If the centre of a
// 1 m square falls across a boundary, also check the edge and its lower side.
function edgeCandidates(value: number) {
  const edge = Math.round(value)
  return Math.abs(value - edge) < 0.00006 ? [value, edge, edge - 1e-9] : [value]
}

export function parsePosition(text: string, format: Format): Position | undefined {
  const value = text.trim().toUpperCase()
  if (!value || value.length > 80) return
  try {
    if (format === 'wgs') {
      const match = /^([+-]?\d+(?:\.\d+)?)(?:\s*[,;]\s*|\s+)([+-]?\d+(?:\.\d+)?)$/.exec(value)
      if (!match) return
      const p = { lat: Number(match[1]), lon: Number(match[2]) }
      return validPosition(p) ? p : undefined
    }
    if (format === 'utm') {
      const match = /^(\d{1,2})\s*([NS])\s+(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)$/.exec(value)
      if (!match) return
      const zone = Number(match[1]), south = match[2] === 'S'
      const e = Number(match[3]), n = Number(match[4])
      if (zone < 1 || zone > 60 || e < 100000 || e >= 900000 || n > 10000000) return
      const [wrapped, lat] = utm(zone, south).inverse([e, n])
      const lon = zone === 1 && wrapped > 0 ? wrapped - 360 : zone === 60 && wrapped < 0 ? wrapped + 360 : wrapped
      // Allow centimetre rounding at the limits of UTM coverage.
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -80.0000001 || lat > 84.0000001 ||
        Math.abs(lon - (6 * zone - 183)) > 6.00001 || Math.abs(lon) > 180.000001) return
      return { lat: Math.max(-80, Math.min(84, lat)), lon: Math.max(-180, Math.min(180, lon)) }
    }
    const grid = value.replace(/\s/g, '').replace(/^0(?=[1-9][A-Z])/, '')
    if (!/^(?:[1-9]|[1-5]\d|60)[C-HJ-NP-X][A-HJ-NP-Z][A-HJ-NP-V]\d{10}$/.test(grid)) return
    const [lon, lat] = toPoint(grid)
    // Reject impossible grid squares and latitude bands. A 1 m cell can straddle a zone boundary.
    for (const y of edgeCandidates(lat)) {
      for (const x of edgeCandidates(lon)) {
        const p = { lat: y, lon: x }
        if (formatPosition(p, 'mgrs') === grid.padStart(15, '0')) return p
      }
    }
  } catch {
    return undefined
  }
}
