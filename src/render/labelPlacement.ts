import type { Point } from './multipoint'

type Space = { center: Point, radius: number }
type Marker = { at: Point, text: string, rotation: number, labelAlign: string }

function distance([x, y]: Point, [a, b]: Point, [c, d]: Point) {
  const dx = c - a, dy = d - b
  const t = Math.max(0, Math.min(1, ((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(x - a - t * dx, y - b - t * dy)
}

// Signed distance is positive inside a closed outline. Ignore the sign for lines.
function clearance(p: Point, path: Point[], area: boolean) {
  const [x, y] = p
  let nearest = Infinity, inside = false
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i]
    nearest = Math.min(nearest, distance(p, a, b))
    if (area && (a[1] > y) !== (b[1] > y) &&
        x < a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1])) inside = !inside
  }
  return !area || inside ? nearest : -nearest
}

export function labelLayout(path: Point[], area: boolean) {
  const placed: Space[] = []
  return ({ at, text, rotation, labelAlign }: Marker) => {
    // Conservative rotation-independent bounds for the catalog's bold 24px abbreviations.
    const radius = Math.ceil(Math.hypot(11 * text.length, 16)) + 3
    const direction = rotation * Math.PI / 180 + (labelAlign === 'right' ? Math.PI : 0)
    const offset = area ? 0 : radius + 14
    const target: Point = [at[0] + offset * Math.cos(direction), at[1] + offset * Math.sin(direction)]
    let best = -Infinity
    let center: Point = at
    function consider(x: number, y: number) {
      x = Math.max(radius, Math.min(800 - radius, Math.round(x)))
      y = Math.max(radius, Math.min(500 - radius, Math.round(y)))
      const gap = clearance([x, y], path, area)
      const collision = placed.some(p =>
        Math.hypot(x - p.center[0], y - p.center[1]) < radius + p.radius + 4)
      const score = Math.min(0, gap - radius - 12) * 100 -
        Math.hypot(x - target[0], y - target[1]) - (collision ? 100000 : 0)
      if (score > best) {
        best = score
        center = [x, y]
      }
    }

    consider(...target)
    if (best < 0 && area) {
      // Refine the best interior position even when the supplied center falls in a concavity.
      for (let y = radius; y < 500; y += 24) {
        for (let x = radius; x < 800; x += 24) consider(x, y)
      }
      for (const step of [12, 6, 3, 1]) {
        const [x, y] = center
        for (const dx of [-step, 0, step]) for (const dy of [-step, 0, step]) consider(x + dx, y + dy)
      }
    } else if (best < 0) {
      for (const r of [offset, offset + 16, 2 * offset, 3 * offset]) {
        for (let i = 0; i < 16; i++) {
          const angle = direction + i * Math.PI / 8
          consider(at[0] + r * Math.cos(angle), at[1] + r * Math.sin(angle))
        }
      }
    }
    placed.push({ center, radius })
    return { text, transform: `translate(${center.join(' ')}) rotate(${rotation})` }
  }
}
