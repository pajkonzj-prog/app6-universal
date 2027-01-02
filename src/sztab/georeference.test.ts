import { expect, it } from 'vitest'
import type { Point } from '../render/multipoint'
import { calibrate, type Control } from './georeference'
import { addLayer, emptyProject, removeLayer } from './state/project'
import { exportFile, importFile, restore } from './state/storage'

function sample([x, y]: Point): Control {
  return { pixel: [x, y], position: { lat: 50 + x * 1e-5 - y * 4e-5, lon: 20 + x * 3e-5 + y * 2e-5 } }
}
const controls = [sample([10, 20]), sample([750, 30]), sample([80, 460]), sample([760, 450])]

it.each([3, 4])('fits %i controls and recovers a separate check point within one pixel', n => {
  const fit = calibrate(controls.slice(0, n))!
  const { position, pixel } = sample([345, 135])
  const [x, y] = fit.toPixel(position)
  expect(Math.hypot(x - pixel[0], y - pixel[1])).toBeLessThanOrEqual(1)
  expect(fit.toPosition(pixel).lat).toBeCloseTo(position.lat, 10)
  expect(fit.toPosition(pixel).lon).toBeCloseTo(position.lon, 10)
})

it('uses all four points and measures a nonzero residual for a shifted fourth point', () => {
  const fit = calibrate([...controls.slice(0, 3), { ...controls[3], pixel: [770, 450] }])!
  expect(fit.maxError).toBeGreaterThan(1)
  expect(fit.maxError).toBeLessThan(4)
  expect(fit.toPixel(controls[0].position)[0]).not.toBeCloseTo(10)
})

it('rejects invalid counts, repeated pixels or locations and singular transforms', () => {
  for (const points of [controls.slice(0, 2), [...controls, controls[0]],
    [controls[0], controls[1], { ...controls[2], pixel: controls[1].pixel }],
    [...controls.slice(0, 3), { ...controls[3], position: controls[0].position }],
    controls.map((p, i): Control => ({ ...p, pixel: [i, 2 * i] })),
    controls.map((p, i) => ({ ...p, position: { lat: 10 + i, lon: 15 - i } }))])
    expect(calibrate(points)).toBeUndefined()
})

it('handles a local raster crossing the antimeridian', () => {
  const fit = calibrate(controls.map(({ pixel: [x, y] }): Control => ({
    pixel: [x, y], position: { lat: 30 - y / 1000, lon: (x < 400 ? 179.6 : -180.4) + x / 1000 },
  })))!
  expect(fit.toPosition([500, 300]).lon).toBeCloseTo(-179.9)
  expect(fit.toPixel({ lon: -179.9, lat: 29.7 })[0]).toBeCloseTo(500)
})

it('preserves calibration across layer deletion and JSON roundtrip, validates imported points', async () => {
  const base = addLayer({ ...emptyProject('A'), controls }, 'B')
  const project = removeLayer(base, base.layers[0].id)
  const { data } = await importFile(await exportFile(project, null))
  const read = () => restore(data, { width: 800, height: 500 }, async () => { throw new Error() })
  expect((await read()).controls).toEqual(controls)
  data.controls[0].pixel[0] = 801
  await expect(read()).rejects.toThrow()
  data.controls = [controls[0], controls[0], controls[2]]
  await expect(read()).rejects.toThrow()
  delete data.controls
  expect((await read()).controls).toBeUndefined()
})
