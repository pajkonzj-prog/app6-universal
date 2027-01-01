import { expect, it } from 'vitest'
import { changeField, choices, editable } from './sidcBuilder'
import { parseSidc } from './sidcParser'

const sample = '10031000141211020000'
const fields = parseSidc(sample)

it('round trips every field of the documented sample', () => {
  for (const key of editable) expect(changeField(fields, key, fields[key])).toBe(sample)
})

it('scopes options to JMSML hierarchy and includes special subtypes', () => {
  expect(choices(fields, 'entitySubtype')).toMatchObject({
    '02': 'Armored/Mechanized/Tracked', '95': 'Headquarters Element',
  })
  expect(choices({ ...fields, entityType: '00' }, 'entitySubtype')['02']).toBeUndefined()
  expect(() => changeField(fields, 'entityType', '1211')).toThrow('SIDC_OPTION')
})

it('clears only dependent fields when editing a parent', () => {
  const withMods = { ...fields, modifier1: '10', modifier2: '15' }
  expect(parseSidc(changeField(withMods, 'entity', '13'))).toEqual({
    ...withMods, entity: '13', entityType: '00', entitySubtype: '00',
  })
  expect(parseSidc(changeField(withMods, 'symbolSet', '15'))).toEqual({
    ...fields, symbolSet: '15', entity: '00', entityType: '00', entitySubtype: '00',
  })
})

it('does not apply the master catalog to unknown versions', () => {
  expect(() => changeField({ ...fields, version: '99' }, 'status', '0')).toThrow('SIDC_OPTION')
})
