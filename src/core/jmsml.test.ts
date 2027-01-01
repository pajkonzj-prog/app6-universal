import { expect, it } from 'vitest'
import reference from '../../docs/SIDC_REFERENCE.md?raw'
import db from '../data/symbols-master.json'
import { parseSidc } from './sidcParser'

function lookup<T>(table: Record<string, T>, key: string, field: string): T {
  expect(Object.hasOwn(table, key), `Brak w JMSML: ${field} = ${key}`).toBe(true)
  return table[key]
}

it('includes MIL-STD-2525D in the imported standards', () => {
  expect(db.meta.standards).toContain('MIL-STD-2525D')
})

it('has exactly one specialSubtypes key per symbol set', () => {
  expect(Object.keys(db.specialSubtypes).sort()).toEqual(Object.keys(db.symbolSets).sort())
})

const samples = reference.match(/\b[0-9]{20}\b/g) ?? []
it('includes the documented mechanized infantry example', () => {
  expect(samples).toContain('10031000141211020000')
})

for (const sample of samples) {
  it(`checks SIDC_REFERENCE fields against Esri JMSML: ${sample}`, () => {
    const f = parseSidc(sample)
    const set = f.symbolSet
    const entities = lookup<Record<string, string>>(db.entities, set, 'entities')
    const type = f.entity + f.entityType
    const labels = [
      lookup(db.versions, f.version, 'version'),
      lookup(db.contexts, f.context, 'context'),
      lookup(db.identities, f.standardIdentity, 'identity'),
      lookup(db.symbolSets, set, 'symbolSet'),
      lookup(db.statuses, f.status, 'status'),
      lookup(db.hqTaskForceDummy, f.hqTaskForceDummy, 'HQ/TF/Dummy'),
      lookup(db.amplifiers, f.amplifier, 'amplifier'),
      lookup(entities, f.entity, 'entity'),
      lookup(entities, type, 'entityType'),
      lookup(entities, type + f.entitySubtype, 'entitySubtype'),
      lookup(lookup<Record<string, string>>(db.modifiers1, set, 'sector1'), f.modifier1, 'modifier1'),
      lookup(lookup<Record<string, string>>(db.modifiers2, set, 'sector2'), f.modifier2, 'modifier2'),
    ]
    if (sample === '10031000141211020000') {
      expect(labels).toEqual([
        'Base', 'Reality', 'Friend', 'Land Units', 'Present', 'Unknown',
        'Platoon/Detachment', 'Movement and Maneuver', 'Infantry',
        'Armored/Mechanized/Tracked', 'Unspecified', 'Unspecified',
      ])
    }
  })
}
