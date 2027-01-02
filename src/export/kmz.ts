import { strToU8, zipSync } from 'fflate'
import type { Position } from '../sztab/coordinates'
import { degrees, xml, type Feature } from './sztab'

async function iconPng(icon: string) {
  if (!icon.startsWith('data:image/svg+xml;')) throw new Error('Icon')
  const image = new Image()
  image.src = icon
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas')
  const scale = 128 / Math.max(image.naturalWidth, image.naturalHeight)
  const w = image.naturalWidth * scale, h = image.naturalHeight * scale
  ctx.drawImage(image, (128 - w) / 2, (128 - h) / 2, w, h)
  const png = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(b => b ? resolve(b) : reject(new Error('PNG')), 'image/png'))
  canvas.width = canvas.height = 0
  return new Uint8Array(await png.arrayBuffer())
}

// KML outer rings run counterclockwise. Use local longitude differences across ±180°.
function ring(points: Position[]) {
  const winding = points.reduce((sum, p, i) => {
    const next = points[(i + 1) % points.length]
    const dx = next.lon - p.lon
    return sum + (dx - 360 * Math.round(dx / 360)) * (p.lat + next.lat)
  }, 0)
  const ccw = winding > 0 ? [...points].reverse() : points
  return [...ccw, ccw[0]]
}

export async function kmz(features: Feature[], png = iconPng) {
  if (!features.length) throw new Error('Empty')
  const files: Record<string, Uint8Array> = {}
  const icons = new Map<string, string>()
  const placemarks: string[] = []
  for (const { mark, positions, sidc, name } of features) {
    const points = mark.kind === 'area' ? ring(positions) : positions
    const coords = '<coordinates>' + points.map(p => `${degrees(p.lon)},${degrees(p.lat)}`).join(' ') + '</coordinates>'
    let style: string, geometry: string
    if (mark.kind === 'point') {
      let path = icons.get(mark.icon)
      if (!path) {
        path = `icons/${icons.size + 1}.png`
        files[path] = await png(mark.icon)
        icons.set(mark.icon, path)
      }
      style = `<IconStyle><scale>${mark.size / 100}</scale><Icon><href>${path}</href></Icon>
        <hotSpot x="0.5" y="0.5" xunits="fraction" yunits="fraction"/></IconStyle>`
      geometry = `<Point>${coords}</Point>`
    } else {
      style = '<LineStyle><color>ff382510</color><width>3</width></LineStyle>'
      if (mark.kind === 'area') {
        style += '<PolyStyle><color>66d4ea5e</color></PolyStyle>'
        geometry = `<Polygon><outerBoundaryIs><LinearRing>${coords}</LinearRing></outerBoundaryIs></Polygon>`
      } else geometry = `<LineString>${coords}</LineString>`
    }
    placemarks.push(`<Placemark><name>${xml(name)}</name><Style>${style}</Style>
      <ExtendedData><Data name="SIDC"><value>${xml(sidc)}</value></Data></ExtendedData>${geometry}</Placemark>`)
  }
  const doc = `<kml xmlns="http://www.opengis.net/kml/2.2"><Document>${placemarks.join('')}</Document></kml>`
  const zip = zipSync({ 'doc.kml': strToU8(doc), ...files })
  return new Blob([new Uint8Array(zip)], { type: 'application/vnd.google-earth.kmz' })
}
