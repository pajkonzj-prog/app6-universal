import { expect, it } from 'vitest'
import db from '../src/data/symbols-master.json'
import en from '../locales/en/symbols.json'
import pl from '../locales/pl/symbols.json'
import { report } from './coverage'

it('counts raw keys without fallback and separates SVG failures from translation gaps', () => {
  const result = report(db, en, { ...pl, symbolSets: {} })
  expect(result.en.missing).toBe(0)
  expect(result.sourceGaps).toEqual([])
  expect(result.pl.present).toBe(0)
  const row = result.rows.find(r => r.id === '10' && r.section === 'modifiers1')!
  expect(row.pl.codes).toContain('24')
  expect(row.en.codes).not.toContain('24')
  expect(result.pl.missing).toBe(result.rows.reduce((n, r) => n + r.pl.codes.length, 0))
  expect(result.builder.present).toBe(result.renderer.total)
  expect(result.renderer.noSvg).toHaveLength(result.renderer.missing)
  expect(result.renderer.present).toBeGreaterThan(0)
}, 30000)

it('reports missing source sections and uses null for an empty denominator', () => {
  const subset = { ...db, symbolSets: { '10': db.symbolSets['10'] }, modifiers1: {} }
  const empty = { ...en, symbolSets: {} }
  const result = report(subset, empty, { ...pl, symbolSets: {} })
  expect(result.sourceGaps).toContain('10/modifiers1')
  expect(result.rows.find(r => r.section === 'modifiers1')?.pl.percent).toBeNull()
})
