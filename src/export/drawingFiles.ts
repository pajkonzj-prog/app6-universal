import { supports, type Kind, type catalog } from '../core/drawingCatalog'
import type { Drawing, Graphic, Point } from '../render/multipoint'

export type Sketch = { active: Kind } & {
  [K in Kind]: { code: typeof catalog[K][number], points: Point[] }
}

const format = 'app6-sketch'
const maxBytes = 16 * 1024

export function serializeSketch({ active, line, area }: Sketch) {
  const version = line.code === '1101' && area.code === '1201' ? 1 : 2
  const drafts = { [line.code]: line.points, [area.code]: area.points }
  return JSON.stringify({ format, version, active: active === 'line' ? line.code : area.code, drafts })
}

function isDraft(value: unknown): value is Point[] {
  // Retain unfinished and editable drafts, even if the renderer rejects their geometry.
  return Array.isArray(value) && value.length <= 64 && value.every(p =>
    Array.isArray(p) && p.length === 2 && p.every(Number.isInteger) &&
    p[0] >= 8 && p[0] <= 792 && p[1] >= 8 && p[1] <= 492)
}

export async function readSketch(file: Blob): Promise<Sketch | null> {
  if (!file.size || file.size > maxBytes) return null
  try {
    const data = JSON.parse(await file.text())
    if (data?.format !== format || ![1, 2].includes(data.version) || Object.keys(data).length !== 4 ||
        !data.drafts || Array.isArray(data.drafts)) return null
    const keys = Object.keys(data.drafts)
    const line = keys.find(key => supports('line', key))
    const area = keys.find(key => supports('area', key))
    if (keys.length !== 2 || !line || !area || (data.active !== line && data.active !== area) ||
        (data.version === 1 && (line !== '1101' || area !== '1201')) ||
        !isDraft(data.drafts[line]) || !isDraft(data.drafts[area])) return null
    return {
      active: data.active === line ? 'line' : 'area',
      line: { code: line, points: data.drafts[line] },
      area: { code: area, points: data.drafts[area] },
    }
  } catch {
    return null
  }
}

export function drawingSvg({ path, labels }: Graphic, code: Drawing['code']) {
  const fill = supports('area', code) ? '#99f6e466' : 'none'
  const marker = labels.map(({ text, transform }) => {
    const escaped = text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    return `<text transform="${transform}" text-anchor="middle" dominant-baseline="central" font-family="sans-serif" font-size="24" font-weight="bold">${escaped}</text>`
  }).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">
<polyline points="${path.join(' ')}" fill="${fill}" stroke="#102538" stroke-width="4"/>
${marker}</svg>`
}
