import { expect, it } from 'vitest'
import { drawingSvg, readSketch, serializeSketch, type Sketch } from './drawingFiles'
import { renderDrawing } from '../render/multipoint'

const sketch: Sketch = {
  active: '1201',
  drafts: { '1101': [[8, 492]], '1201': [[80, 450], [400, 50], [792, 450]] },
}
const data = JSON.parse(serializeSketch(sketch))
const file = (value: unknown) => new Blob([JSON.stringify(value)])

it('round trips both drafts, including incomplete geometry and active mode', async () => {
  expect(await readSketch(new Blob([serializeSketch(sketch)]))).toEqual(sketch)
  const empty: Sketch = { active: '1101', drafts: { '1101': [], '1201': [] } }
  expect(await readSketch(file(JSON.parse(serializeSketch(empty))))).toEqual(empty)
})

it('rejects malformed, oversized and incompatible files', async () => {
  for (const blob of [new Blob(), new Blob(['{']), new Blob([serializeSketch(sketch), ' '.repeat(16384)]),
    file(null), file({ ...data, version: 2 }), file({ ...data, active: 'unknown' }),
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
  const area = renderDrawing({ code: '1201', points: sketch.drafts['1201'] })!
  const svg = drawingSvg(area, '1201')
  expect(svg).toContain('viewBox="0 0 800 500"')
  expect(svg).toContain('80,450 400,50 792,450 80,450')
  expect(svg).toContain(area.label!.text)
  expect(svg).not.toMatch(/<circle|<rect|<pattern|href=/)
  const labeled = { ...area, label: { ...area.label!, text: '<script>&' } }
  expect(drawingSvg(labeled, '1201')).toContain('&lt;script&gt;&amp;')
})

it('exports an open, unfilled boundary', () => {
  const line = renderDrawing({ code: '1101', points: [[100, 100], [200, 200]] })!
  expect(drawingSvg(line, '1101')).toContain('points="100,100 200,200" fill="none"')
})
