import { expect, it } from 'vitest'
import { parseSidc } from '../core/sidcParser'
import master from '../data/symbols-master.json'
import { describeFields, sourcesForVersion } from './fieldDescriptions'

const fields = parseSidc('10031000141211020000')
const fixture = {
  ...master,
  meta: { standards: ['test-only'] },
  versions: { [fields.version]: 'Test version' },
}

it('keeps labels and translations scoped to the requested standard', () => {
  const sources = sourcesForVersion(fields.version, [fixture, master])
  const test = describeFields(fields, 'pl', 'test-only', sources)
  expect(test.version?.source).toBe('Test version')
  expect(test.entitySubtype?.translation).toBeUndefined()
  const mil = describeFields(fields, 'pl', 'MIL-STD-2525D', sources)
  expect(mil.version?.source).toBe('Base')
  expect(mil.entitySubtype?.translation?.language).toBe('pl')
  expect(describeFields(fields, 'pl', 'missing', sources)).toEqual({})
})

it('rejects conflicting catalogs without dropping unrelated sources', () => {
  const sources = sourcesForVersion(fields.version, [master, fixture, { ...fixture }])
  expect([...sources.keys()]).toEqual(master.meta.standards)
  expect(sourcesForVersion('unsupported').size).toBe(0)
})
