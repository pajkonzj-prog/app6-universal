import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import pl from '../../locales/pl/ui.json'
import en from '../../locales/en/ui.json'
import { SketchFiles } from './SketchFiles'
import { drawingSvg, type Sketch } from '../export/drawingFiles'
import { printSize } from '../export/exportSymbol'
import { renderDrawing } from '../render/multipoint'

const sketch: Sketch = {
  active: 'line', line: { code: '1403', points: [[100, 100], [400, 200]] },
  area: { code: '1506', points: [[50, 50], [400, 200], [50, 400]] },
}

it.each([pl, en])('enables PNG only for a rendered sketch ($drawing.png)', ({ drawing }) => {
  const button = (ready: boolean) => {
    const html = renderToStaticMarkup(<SketchFiles sketch={sketch} labels={drawing}
      graphic={ready ? renderDrawing(sketch.line) : null} restore={() => {}} />)
    const tag = html.split('<button').find(part => part.includes(drawing.png))
    expect(tag).toBeDefined()
    return tag!.split('>')[0]
  }
  expect(button(false)).toContain('disabled=""')
  expect(button(true)).not.toContain('disabled=""')
})

it.each([sketch.line, sketch.area])('scales $code to 300 DPI without a background', drawing => {
  const svg = drawingSvg(renderDrawing(drawing)!, drawing.code)
  expect(printSize(svg)).toEqual({ width: 2500, height: 1563 })
  expect(svg).not.toMatch(/<rect|<pattern|<circle/)
  expect(svg).toContain('<text')
})
