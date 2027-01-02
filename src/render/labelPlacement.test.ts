import { expect, it } from 'vitest'
import { labelLayout } from './labelPlacement'
import { renderDrawing, type Point } from './multipoint'
import { drawingSvg } from '../export/drawingFiles'

function position(label: { transform: string }) {
  const [, x, y] = /^translate\((\d+) (\d+)\)/.exec(label.transform)!
  return [Number(x), Number(y)]
}

const corners: Point[][] = [
  [[8, 8], [32, 8]], [[792, 8], [792, 36]], [[792, 492], [768, 468]], [[8, 492], [34, 478]],
]
for (const points of corners) {
  it('separates endpoint labels near ' + points[0].join(), () => {
    const graphic = renderDrawing({ code: '1407', points })!
    expect(graphic.labels).toHaveLength(2)
    const svg = drawingSvg(graphic, '1407')
    const [[x, y], [u, v]] = graphic.labels.map(position)
    expect(Math.hypot(x - u, y - v)).toBeGreaterThan(80)
    for (const label of graphic.labels) {
      const [a, b] = position(label)
      expect(Math.min(a, b, 800 - a, 500 - b)).toBeGreaterThanOrEqual(40)
      expect(svg).toContain(label.transform)
    }
  })
}

it('moves an outside anchor into the arms of a concave outline', () => {
  const place = labelLayout([[50, 50], [750, 50], [750, 200], [200, 200], [200, 450], [50, 450], [50, 50]], true)
  const [x, y] = position(place({ at: [400, 250], rotation: 0, text: 'ABC', labelAlign: 'center' }))
  expect(x < 160 || y < 160).toBe(true)
  expect(Math.min(x, y)).toBeGreaterThan(90)
})

it('preserves a clear area anchor and the supplied rotation', () => {
  const place = labelLayout([[100, 100], [700, 100], [700, 400], [100, 400], [100, 100]], true)
  expect(place({ at: [400, 250], rotation: 30, text: 'AB', labelAlign: 'center' }).transform)
    .toBe('translate(400 250) rotate(30)')
})
