import { MSLookup, SymbolID, WebRenderer } from '@armyc2.c5isr.renderer/mil-sym-ts-web'
import db from '../src/data/symbols-master.json' with { type: 'json' }
import { parseSidc } from '../src/core/sidcParser.ts'

// docs/SIDC_REFERENCE.md: reference context, identity, status and HQ.
// Control Measure, unspecified amplifier and unused modifier pairs.
const base = parseSidc('10031000141211020000')
const set = '25'
const prefix = base.version + base.context + base.standardIdentity + set +
  base.status + base.hqTaskForceDummy + '00'

export function multipointReport() {
  const keys = Object.keys(db.entities[set]).sort()
  if (!keys.length || !Object.hasOwn(db.versions, base.version) ||
      Number(base.version) !== SymbolID.Version_2525D) throw new Error('Unsupported JMSML input')

  const lookup = MSLookup.getInstance()
  const counts = { line: 0, area: 0, point: 0, unresolved: 0 }
  const rows = keys.map(code => {
    if (!/^(?:[0-9]{2}){1,3}$/.test(code)) throw new Error('Invalid entity key ' + code)
    const entity = code.padEnd(6, '0')
    const sidc = prefix + entity + '0000'
    const info = lookup.getMSLInfo(sidc)
    const geometry = info?.getGeometry()?.toLowerCase()
    if (!info || info.getVersion() !== Number(base.version) || info.getSymbolSet() !== Number(set) ||
        info.getEntityCode() !== Number(entity) || !['line', 'area', 'point'].includes(geometry)) {
      counts.unresolved++
      return { code, sidc, geometry: null }
    }
    counts[geometry]++
    return { code, sidc, geometry, minPoints: info.getMinPointCount() }
  })
  return { jmsml: db.meta.sha, set, total: keys.length, counts, rows }
}

// A synthetic fixture, independent of user input and map services.
export function boundaryProbe() {
  const boundary = multipointReport().rows.find(row => row.code === '1101')
  if (boundary?.geometry !== 'line' || boundary.minPoints !== 2) throw new Error('Boundary mismatch')
  const result = JSON.parse(WebRenderer.RenderSymbol2D('', '', '', boundary.sidc,
    '0,0 1,1 2,0', 640, 480, '-1,-1,3,2', new Map(), new Map(), WebRenderer.OUTPUT_FORMAT_GEOJSON))
  const line = result.features?.find(feature => feature.geometry?.type === 'MultiLineString')
  if (result.type !== 'FeatureCollection' || !line?.geometry.coordinates?.[0]?.length) {
    throw new Error('No boundary geometry')
  }
  return line.geometry
}

if (import.meta.main) {
  console.log(JSON.stringify({ ...multipointReport(), probe: boundaryProbe() }, null, 2))
}
