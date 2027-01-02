import { expect, it } from 'vitest'
import db from '../src/data/symbols-master.json'
import { parseSidc } from '../src/core/sidcParser'
import { boundaryProbe, multipointReport } from './report-multipoint.mjs'

it('accounts for every JMSML control measure, including unresolved keys', () => {
  const { rows, counts } = multipointReport()
  expect(rows.map(row => row.code)).toEqual(Object.keys(db.entities['25']).sort())
  expect(counts).toEqual({ line: 112, area: 156, point: 309, unresolved: 26 })
  expect(rows.filter(row => row.geometry === null)).toHaveLength(counts.unresolved)
  for (const row of rows) {
    const fields = parseSidc(row.sidc)
    expect(fields.symbolSet).toBe('25')
    expect(fields.entity + fields.entityType + fields.entitySubtype).toBe(row.code.padEnd(6, '0'))
  }
})

it('renders a three-vertex boundary through the real web renderer', () => {
  expect(boundaryProbe()).toEqual({
    type: 'MultiLineString', coordinates: [[[0, 0], [1, 1], [2, 0]]],
  })
})
