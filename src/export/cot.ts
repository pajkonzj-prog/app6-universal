import { strToU8, zipSync } from 'fflate'
import { safeParseSidc } from '../core/sidcParser'
import types from '../data/cot-types.json'
import { degrees, xml, type Feature } from './sztab'

const functions: Record<string, string> = types
const identities: Record<string, string> = { 0: 'p', 1: 'u', 2: 'a', 3: 'f', 4: 'n', 5: 's', 6: 'h' }

// See docs/SZTAB-EXPORT.md. Never turn exercise or planned symbols into real present units.
export function cotType({ mark, sidc }: Feature) {
  if (mark.kind !== 'point') return 'u-d-f'
  const parsed = safeParseSidc(sidc)
  if (!parsed.ok) return
  const f = parsed.data
  if (f.version !== '10' || f.context !== '0' || f.status !== '0') return
  const identity = identities[f.standardIdentity]
  const suffix = functions[f.symbolSet + f.entity + f.entityType + f.entitySubtype + f.modifier1 + f.modifier2]
  if (identity && suffix) return `a-${identity}-${suffix}`
}

export function cotPackage(features: Feature[], now = new Date()) {
  if (!features.length) throw new Error('Empty')
  const time = now.toISOString()
  const stale = new Date(now.getTime() + 86400000).toISOString()
  const files: Record<string, Uint8Array> = {}
  const contents = features.map(feature => {
    const { mark, positions, name, sidc } = feature
    const type = cotType(feature)
    if (!type) throw new Error(sidc)
    // Project IDs can be arbitrary imported text. Never use them as paths or TAK UIDs.
    const uid = crypto.randomUUID()
    const path = `${uid}/${uid}.cot`
    const { lat, lon } = positions[0]
    const vertices = mark.kind === 'area' ? [...positions, positions[0]] : positions
    const shape = mark.kind === 'point' ? '' :
      vertices.map(p => `<link point="${degrees(p.lat)},${degrees(p.lon)}"/>`).join('') +
      '<strokeColor value="-15719112"/><strokeWeight value="3"/>' +
      (mark.kind === 'area' ? '<fillColor value="1717496532"/>' : '')
    const remarks = [sidc]
    if (mark.kind === 'point') remarks.push(mark.text.higherFormation ?? '', mark.text.additionalInformation ?? '')
    files[path] = strToU8(`<event version="2.0" uid="${uid}" type="${type}" how="h-e"
      time="${time}" start="${time}" stale="${stale}">
      <point lat="${degrees(lat)}" lon="${degrees(lon)}" hae="9999999" ce="9999999" le="9999999"/>
      <detail><contact callsign="${xml(name)}"/><remarks>${xml(remarks.filter(Boolean).join('\n'))}</remarks>${shape}</detail>
    </event>`)
    return `<Content ignore="false" zipEntry="${path}">
      <Parameter name="uid" value="${uid}"/><Parameter name="isCoT" value="true"/>
    </Content>`
  })
  files['MANIFEST/manifest.xml'] = strToU8(`<MissionPackageManifest version="2">
    <Configuration><Parameter name="uid" value="${crypto.randomUUID()}"/>
      <Parameter name="name" value="APP-6"/></Configuration>
    <Contents>${contents.join('')}</Contents>
  </MissionPackageManifest>`)
  return new Blob([new Uint8Array(zipSync(files))], { type: 'application/zip' })
}
