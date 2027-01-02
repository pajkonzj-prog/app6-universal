import { DOMParser } from '@xmldom/xmldom'
import { strFromU8, unzipSync } from 'fflate'
import { expect, it } from 'vitest'
import { catalog } from '../core/drawingCatalog'
import { changeField } from '../core/sidcBuilder'
import { parseSidc } from '../core/sidcParser'
import types from '../data/cot-types.json'
import master from '../data/symbols-master.json'
import { renderDrawing, type Point } from '../render/multipoint'
import { board, pointIcon } from '../sztab/scene'
import { newLayer, type Project } from '../sztab/state/project'
import { cotPackage, cotType } from './cot'
import { kmz } from './kmz'
import { degrees, locate, overlay } from './sztab'

const sidc = '10031000141211020000'
const text = { uniqueDesignation: 'Łódź "A" & <B>', additionalInformation: 'A & B' }
const map = { width: 1600, height: 1000, url: '' }
const vertices: Point[] = [[200, 200], [800, 200], [800, 800]]
const area = catalog.area[0], line = catalog.line[0]
const points = vertices.map(board(map).project)
const visible = { ...newLayer('A'), locked: true, opacity: 70 }
const layer = visible.id
const mark = { kind: 'point', sidc, size: 125, at: [400, 600] as Point, text, icon: pointIcon(sidc, text) } as const
const project: Project = {
  layers: [visible, { ...newLayer('B'), id: 'hidden', visible: false }, { ...newLayer('C'), id: 'zero', opacity: 0 }],
  controls: [
    { pixel: [0, 0], position: { lat: 51, lon: 18 } },
    { pixel: [1600, 0], position: { lat: 51, lon: 20 } },
    { pixel: [0, 1000], position: { lat: 50, lon: 18 } },
  ],
  items: [
    { id: '../p', layer, mark },
    { id: 'a', layer, mark: { kind: 'area', code: area, vertices, graphic: renderDrawing({ code: area, points })! } },
    { id: 'l', layer, mark: { kind: 'line', code: line, vertices, graphic: renderDrawing({ code: line, points })! } },
    { id: 'h', layer: 'hidden', mark }, { id: 'z', layer: 'zero', mark },
  ],
}
const features = locate(project).features!
const parse = (data: Uint8Array) => new DOMParser({ onError: (_, message) => { throw Error(message) } })
  .parseFromString(strFromU8(data), 'application/xml')

it('renders visible committed layers without georeferencing, excluding transparent and hidden marks', () => {
  const local = { ...project, controls: undefined }
  expect(locate(local).error).toBe('calibrate')
  expect(locate({ ...project, items: [] }).error).toBe('empty')
  const svg = overlay(map, local)
  expect(svg.match(/<image /g)).toHaveLength(1)
  expect(svg.match(/<polyline /g)).toHaveLength(2)
  expect(svg).toContain('opacity="0.7"')
  expect(svg).toContain('width="130"')
  expect(svg).toContain('#5eead466')
})

it('rejects extrapolated invalid WGS84 positions for both archives', () => {
  const controls: Project['controls'] = [
    { pixel: [0, 0], position: { lat: 89, lon: 18 } },
    { pixel: [1600, 0], position: { lat: 89, lon: 20 } },
    { pixel: [0, 100], position: { lat: 90, lon: 18 } },
  ]
  expect(locate({ ...project, controls }).error).toBe('outside')
})

it('serializes coordinates as decimal degrees including zero and small fractions', () => {
  expect([0, 50, -180, 0.00000001, 50.199999999999996].map(degrees))
    .toEqual(['0', '50', '-180', '0.00000001', '50.2'])
})

it('maps only exact JMSML paths and refuses incomplete CoT packages', () => {
  const entities: Record<string, Record<string, string>> = master.entities
  for (const key of Object.keys(types)) {
    const path = key.slice(2, 8).replace(/(00){1,2}$/, '')
    expect(entities[key.slice(0, 2)][path], key).toBeDefined()
  }
  expect(cotType(features[0])).toBe('a-f-G-U-C-I-Z')
  const change = (key: 'standardIdentity' | 'context' | 'entitySubtype', value: string) =>
    ({ ...features[0], sidc: changeField(parseSidc(sidc), key, value) })
  expect(cotType(change('standardIdentity', '6'))).toBe('a-h-G-U-C-I-Z')
  for (const other of [change('context', '1'), change('entitySubtype', '03')]) {
    expect(cotType(other)).toBeUndefined()
    expect(() => cotPackage([...features, other])).toThrow(other.sidc)
  }
})

it('resolves every manifest reference to its CoT event with original WGS84 vertices', async () => {
  const files = unzipSync(new Uint8Array(await cotPackage(features).arrayBuffer()))
  const manifest = parse(files['MANIFEST/manifest.xml'])
  expect(manifest.documentElement?.nodeName).toBe('MissionPackageManifest')
  const content = Array.from(manifest.getElementsByTagName('Content'))
  expect(content).toHaveLength(3)
  expect(Object.keys(files)).toHaveLength(4)
  const events = content.map((entry, i) => {
    const path = entry.getAttribute('zipEntry')!
    const event = parse(files[path])
    const uid = event.documentElement!.getAttribute('uid')
    expect(path).toBe(`${uid}/${uid}.cot`)
    const params = Array.from(entry.getElementsByTagName('Parameter'))
    expect(params.find(p => p.getAttribute('name') === 'uid')?.getAttribute('value')).toBe(uid)
    expect(event.getElementsByTagName('remarks')[0].textContent).toContain(features[i].sidc)
    return event
  })
  expect(events.map(e => e.documentElement!.getAttribute('type'))).toEqual(['a-f-G-U-C-I-Z', 'u-d-f', 'u-d-f'])
  const point = events[0].getElementsByTagName('point')[0]
  expect(Number(point.getAttribute('lat'))).toBeCloseTo(50.4)
  expect(Number(point.getAttribute('lon'))).toBeCloseTo(18.5)
  expect(events[0].getElementsByTagName('contact')[0].getAttribute('callsign')).toBe(text.uniqueDesignation)
  const paths = events.slice(1).map(e => Array.from(e.getElementsByTagName('link'), l => l.getAttribute('point')))
  const path = ['50.8,18.25', '50.8,19', '50.2,19']
  expect(paths).toEqual([[...path, path[0]], path])
})

it('packages a local PNG for each distinct icon and uses lon,lat with a closed CCW outer ring', async () => {
  const other = { ...features[0], mark: { ...mark, icon: pointIcon(sidc) } }
  const png = Uint8Array.of(137, 80, 78, 71)
  const blob = await kmz([...features, other, features[0]], async () => png)
  const files = unzipSync(new Uint8Array(await blob.arrayBuffer()))
  const doc = parse(files['doc.kml'])
  expect(doc.documentElement?.namespaceURI).toBe('http://www.opengis.net/kml/2.2')
  expect(doc.getElementsByTagName('name')[0].textContent).toBe(text.uniqueDesignation)
  for (const [tag, value] of Object.entries({
    Point: '18.5,50.4', LineString: '18.25,50.8 19,50.8 19,50.2',
    LinearRing: '19,50.2 19,50.8 18.25,50.8 19,50.2',
  })) expect(doc.getElementsByTagName(tag)[0].getElementsByTagName('coordinates')[0].textContent).toBe(value)
  const paths = Array.from(doc.getElementsByTagName('href'), h => h.textContent!)
  expect(paths).toEqual(['icons/1.png', 'icons/2.png', 'icons/1.png'])
  for (const path of paths) expect(files[path]).toEqual(png)
})
