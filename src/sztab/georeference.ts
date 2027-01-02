import type { Point } from '../render/multipoint'
import { validPosition, type Position } from './coordinates'

export type Control = { pixel: Point, position: Position }

function wrap(degrees: number) {
  return degrees - 360 * Math.floor((degrees + 180) / 360)
}

// Fit longitude and latitude against original raster pixels, independently of zoom and pan.
// Centering the samples removes the intercept from the least-squares normal equations.
export function calibrate(points: Control[]) {
  const n = points.length
  if (n !== 3 && n !== 4) return
  const origin = points[0].position.lon
  const mean = (v: number[]) => v.reduce((sum, x) => sum + x, 0) / n
  const xs = points.map(p => p.pixel[0]), ys = points.map(p => p.pixel[1])
  const lons = points.map(p => wrap(p.position.lon - origin)), lats = points.map(p => p.position.lat)
  if (Math.max(...lons) - Math.min(...lons) >= 180) return
  for (let i = 0; i < n; i++) {
    if (!validPosition(points[i].position) || !Number.isFinite(xs[i]) || !Number.isFinite(ys[i])) return
    for (let j = 0; j < i; j++) {
      if ((xs[i] === xs[j] && ys[i] === ys[j]) || (lons[i] === lons[j] && lats[i] === lats[j])) return
    }
  }
  const x0 = mean(xs), y0 = mean(ys)
  const x = xs.map(v => v - x0), y = ys.map(v => v - y0)
  const dot = (a: number[], b: number[]) => a.reduce((s, v, i) => s + v * b[i], 0)
  const xx = dot(x, x), yy = dot(y, y), xy = dot(x, y)
  const det = xx * yy - xy * xy
  if (det <= 1e-12 * (xx + yy) ** 2) return
  function fit(values: number[]) {
    const center = mean(values)
    const v = values.map(value => value - center)
    const vx = dot(v, x), vy = dot(v, y)
    return { center, a: (vx * yy - vy * xy) / det, b: (vy * xx - vx * xy) / det }
  }
  const u = fit(lons), v = fit(lats)
  const scale = u.a * v.b - u.b * v.a
  if (!Number.isFinite(scale) || Math.abs(scale) <= 1e-10 * (u.a ** 2 + u.b ** 2 + v.a ** 2 + v.b ** 2)) return

  function toPosition([px, py]: Point): Position {
    return {
      lon: wrap(origin + u.center + u.a * (px - x0) + u.b * (py - y0)),
      lat: v.center + v.a * (px - x0) + v.b * (py - y0),
    }
  }
  function toPixel({ lon, lat }: Position): Point {
    const du = wrap(lon - origin) - u.center, dv = lat - v.center
    return [x0 + (du * v.b - dv * u.b) / scale, y0 + (dv * u.a - du * v.a) / scale]
  }
  const maxError = Math.max(...points.map(({ pixel, position }) => {
    const [px, py] = toPixel(position)
    return Math.hypot(px - pixel[0], py - pixel[1])
  }))
  return { toPosition, toPixel, maxError }
}
