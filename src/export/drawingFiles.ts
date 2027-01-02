import type { Drawing, Graphic, Point } from '../render/multipoint'

export type Sketch = {
  active: Drawing['code']
  drafts: Record<Drawing['code'], Point[]>
}

const format = 'app6-sketch'
const maxBytes = 16 * 1024

export function serializeSketch({ active, drafts }: Sketch) {
  return JSON.stringify({ format, version: 1, active, drafts })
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
    if (data?.format !== format || data.version !== 1 || Object.keys(data).length !== 4 ||
        (data.active !== '1101' && data.active !== '1201')) return null
    const drafts = data.drafts
    if (!isDraft(drafts?.['1101']) || !isDraft(drafts?.['1201']) ||
        Object.keys(drafts).length !== 2) return null
    return { active: data.active, drafts: { '1101': drafts['1101'], '1201': drafts['1201'] } }
  } catch {
    return null
  }
}

export function drawingSvg({ path, label }: Graphic, code: Drawing['code']) {
  const fill = code === '1201' ? '#99f6e466' : 'none'
  const text = label?.text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  const marker = label ? `<text x="${label.at[0]}" y="${label.at[1]}" text-anchor="middle" font-family="sans-serif" font-size="24" font-weight="bold">${text}</text>` : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">
<polyline points="${path.join(' ')}" fill="${fill}" stroke="#102538" stroke-width="4"/>
${marker}</svg>`
}
