import { expect, it } from 'vitest'
import { drawingSvg, readSketch, serializeSketch, type Sketch } from './drawingFiles'
import { renderDrawing } from '../render/multipoint'

const sketch: Sketch = {
  active: 'area',
  line: { code: '1101', points: [[8, 492]] },
  area: { code: '1201', points: [[80, 450], [400, 50], [792, 450]] },
}
const data = {
  format: 'app6-sketch', version: 1, active: '1201',
  drafts: { '1101': sketch.line.points, '1201': sketch.area.points },
}
const file = (value: unknown) => new Blob([JSON.stringify(value)])

it('round trips both drafts, including incomplete geometry and active mode', async () => {
  expect(await readSketch(new Blob([serializeSketch(sketch)]))).toEqual(sketch)
  expect(JSON.parse(serializeSketch(sketch))).toEqual(data)
  const empty: Sketch = {
    active: 'line', line: { code: '1101', points: [] }, area: { code: '1201', points: [] },
  }
  expect(await readSketch(file(JSON.parse(serializeSketch(empty))))).toEqual(empty)
})

it('rejects malformed, oversized and incompatible files', async () => {
  for (const blob of [new Blob(), new Blob(['{']), new Blob([serializeSketch(sketch), ' '.repeat(16384)]),
    file(null), file({ ...data, version: 3 }), file({ ...data, active: 'unknown' }),
    file({ ...data, format: 'other' }), file({ ...data, extra: true }), file({ ...data, drafts: {} })]) {
    expect(await readSketch(blob)).toBeNull()
  }
})

it('checks both arrays, point limits and board coordinates before importing', async () => {
  for (const key of ['1101', '1201']) {
    for (const bad of [null, {}, [[7, 8]], [[792, 493]], [[8.5, 50]], [['8', 8]],
      [[8, 8, 9]], Array(65).fill([10, 10])]) {
      expect(await readSketch(file({ ...data, drafts: { ...data.drafts, [key]: bad } }))).toBeNull()
    }
  }
})

it('exports closed area geometry and its escaped label without editing controls', () => {
  const area = renderDrawing({ code: '1201', points: sketch.area.points })!
  const svg = drawingSvg(area, '1201')
  expect(svg).toContain('viewBox="0 0 800 500"')
  expect(svg).toContain('80,450 400,50 792,450 80,450')
  expect(svg).toContain(area.labels[0].text)
  expect(svg).not.toMatch(/<circle|<rect|<pattern|href=/)
  const labeled = { ...area, labels: [{ ...area.labels[0], text: '<script>&' }] }
  expect(drawingSvg(labeled, '1201')).toContain('&lt;script&gt;&amp;')
})

it('exports an open, unfilled boundary', () => {
  const line = renderDrawing({ code: '1101', points: [[100, 100], [200, 200]] })!
  expect(drawingSvg(line, '1101')).toContain('points="100,100 200,200" fill="none"')
})

it('preserves selected types with v2 and rejects mixed or unknown geometry keys', async () => {
  const extended: Sketch = {
    active: 'line', line: { ...sketch.line, code: '1403' }, area: { ...sketch.area, code: '1506' },
  }
  const saved = JSON.parse(serializeSketch(extended))
  expect(saved.version).toBe(2)
  expect(await readSketch(file(saved))).toEqual(extended)
  for (const invalid of [{ version: 1 }, { active: '1101' }, { drafts: { '1403': [], '1101': [] } },
    { drafts: { '1403': [], 'invalid': [] } }, { drafts: { ...saved.drafts, '1201': [] } }]) {
    expect(await readSketch(file({ ...saved, ...invalid }))).toBeNull()
  }
})
