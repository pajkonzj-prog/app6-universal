import master from '../data/symbols-master.json'
import type { SidcFields } from './sidcParser'

export const editable = [
  'context', 'standardIdentity', 'symbolSet', 'status', 'hqTaskForceDummy', 'amplifier',
  'entity', 'entityType', 'entitySubtype', 'modifier1', 'modifier2',
] as const
type Field = typeof editable[number]
type Labels = Record<string, string>
const tables: Record<string, Record<string, Labels>> = {
  entities: master.entities, special: master.specialSubtypes,
  modifier1: master.modifiers1, modifier2: master.modifiers2,
}
const common = {
  context: master.contexts, standardIdentity: master.identities, symbolSet: master.symbolSets,
  status: master.statuses, hqTaskForceDummy: master.hqTaskForceDummy, amplifier: master.amplifiers,
}

// JMSML stores hierarchical keys at lengths 2, 4 and 6. The unused
// pairs are zero-filled in the numeric SIDC (docs/SIDC_REFERENCE.md).
export function choices(f: SidcFields, key: Field): Labels {
  const set = f.symbolSet
  if (key === 'modifier1' || key === 'modifier2') return tables[key][set] ?? {}
  if (key !== 'entity' && key !== 'entityType' && key !== 'entitySubtype') return common[key]

  const prefix = key === 'entity' ? '' : key === 'entityType' ? f.entity : f.entity + f.entityType
  const result: Labels = key === 'entitySubtype' ? { ...tables.special[set] } : {}
  for (const [path, label] of Object.entries(tables.entities[set] ?? {})) {
    if (path.length === prefix.length + 2 && path.startsWith(prefix)) {
      result[path.slice(prefix.length)] = label
    }
  }
  return result
}

export function changeField(f: SidcFields, key: Field, value: string): string {
  const options = choices(f, key)
  const unused = ['entityType', 'entitySubtype', 'modifier1', 'modifier2'].includes(key)
  if (!Object.hasOwn(master.versions, f.version) ||
      !(Object.hasOwn(options, value) || (unused && value === '00'))) {
    throw new RangeError('SIDC_OPTION')
  }
  const next = { ...f, [key]: value }
  if (value !== f[key]) {
    if (key === 'symbolSet') {
      next.entity = next.modifier1 = next.modifier2 = '00'
    }
    if (key === 'symbolSet' || key === 'entity') next.entityType = '00'
    if (key === 'symbolSet' || key === 'entity' || key === 'entityType') next.entitySubtype = '00'
  }
  return next.version + editable.map(field => next[field]).join('')
}
