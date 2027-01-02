import units from '../data/legacy-units.json'
import { safeParseSidc } from './sidcParser'

function mapping(data: Record<string, string>) {
  const pairs = Object.entries(data)
  return { toD: new Map(pairs), toC: new Map(pairs.map(([c, d]) => [d, c])) }
}

const affiliation = mapping(units.affiliation)
const status = mapping(units.status)
const hq = mapping(units.hq)
const echelon = mapping(units.echelon)
const functions = mapping(units.functions)

type Result = { target: 'c' | 'd', code: string } | { error: 'format' | 'unsupported' | 'tail' }

// Only the reversible land-unit subset documented in docs/SIDC_REFERENCE.md.
export function convertSidc(input: string): Result {
  const code = input.trim()
  if (/^[A-Za-z0-9-]{15}$/.test(code)) {
    const legacy = code.toUpperCase()
    if (!legacy.endsWith('---')) return { error: 'tail' }
    if (legacy[0] !== 'S' || legacy[2] !== 'G') return { error: 'unsupported' }
    const identity = affiliation.toD.get(legacy[1])
    const state = status.toD.get(legacy[3])
    const entity = functions.toD.get(legacy.slice(4, 10))
    const command = hq.toD.get(legacy[10])
    const size = echelon.toD.get(legacy[11])
    if (!identity || !state || !entity || !command || !size) return { error: 'unsupported' }
    return { target: 'd', code: units.version + identity + units.symbolSet + state + command + size + entity }
  }

  const parsed = safeParseSidc(code)
  if (!parsed.ok) return { error: 'format' }
  const f = parsed.data
  if (f.version !== units.version || f.symbolSet !== units.symbolSet) return { error: 'unsupported' }
  const identity = affiliation.toC.get(f.context + f.standardIdentity)
  const state = status.toC.get(f.status)
  const entity = functions.toC.get(f.entity + f.entityType + f.entitySubtype + f.modifier1 + f.modifier2)
  const command = hq.toC.get(f.hqTaskForceDummy)
  const size = echelon.toC.get(f.amplifier)
  if (!identity || !state || !entity || !command || !size) return { error: 'unsupported' }
  return { target: 'c', code: 'S' + identity + 'G' + state + entity + command + size + '---' }
}
