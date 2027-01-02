import { expect, it } from 'vitest'
import { formatPosition, parsePosition } from './coordinates'

// Independent WGS84 fixtures from Python pyproj 3.8.0 (EPSG:326xx/327xx) and mgrs 1.7.1.
it.each([
  [50.06465, 19.94498, '34 N 424491.99 5546351.90', '34UDA2449146351'],
  [-33.8568, 151.2153, '56 S 334900.57 6252288.75', '56HLH3490052288'],
  [60.3913, 5.3221, '32 N 297353.93 6700648.35', '32VKN9735300648'],
  [78.2232, 15.6469, '33 N 514738.93 8683360.48', '33XWG1473883360'],
  [21.3069, -157.8583, '4 N 618417.09 2356542.46', '04QFJ1841756542'],
  [0, 3, '31 N 500000.00 0.00', '31NEA0000000000'],
] as const)('converts the reference at %s, %s to within 2 m', (lat, lon, utm, mgrs) => {
  expect(formatPosition({ lat, lon }, 'utm')).toBe(utm)
  expect(formatPosition({ lat, lon }, 'mgrs')).toBe(mgrs)
  expect(parsePosition(lat + ', ' + lon, 'wgs')).toEqual({ lat, lon })
  for (const p of [parsePosition(utm, 'utm'), parsePosition(mgrs, 'mgrs')]) {
    expect(p).toBeDefined()
    const meters = Math.hypot(p!.lat - lat, (p!.lon - lon) * Math.cos(lat * Math.PI / 180)) * 111320
    expect(meters).toBeLessThanOrEqual(2)
  }
})

it('accepts spaced MGRS and rejects invalid input without wrapping or truncating it', () => {
  expect(parsePosition('34u da 24491 46351', 'mgrs')).toEqual(parsePosition('34UDA2449146351', 'mgrs'))
  for (const value of ['91 0', '50 181', '', 'NaN 10', '1e2 2', '1 2 3']) expect(parsePosition(value, 'wgs')).toBeUndefined()
  for (const value of ['61 N 500000 0', '34U 500000 0', '34 N 100 0', '34 S 500000 0'])
    expect(parsePosition(value, 'utm')).toBeUndefined()
  for (const value of ['34UDA244914635', '61UDA2449146351', '34UIA2449146351', '34UAA2449146351'])
    expect(parsePosition(value, 'mgrs')).toBeUndefined()
  expect(formatPosition({ lat: 85, lon: 12 }, 'mgrs')).toBe('')
})

it('accepts cells crossing a grid boundary and centimetre rounding at UTM limits', () => {
  for (const lat of [-80, -40, -16, 0, 72, 84]) {
    for (const lon of [-180, -174, 6, 12, 21, 180]) {
      for (const format of ['mgrs', 'utm'] as const) {
        const text = formatPosition({ lat, lon }, format)
        const point = parsePosition(text, format)!
        expect(point).toBeDefined()
        expect(Math.hypot(point.lat - lat, (point.lon - lon) * Math.cos(lat * Math.PI / 180)) * 111320).toBeLessThan(2)
      }
    }
  }
})
