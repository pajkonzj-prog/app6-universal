import { expect, it } from 'vitest'
import ms from 'milsymbol'
import master from '../data/symbols-master.json'
import units from '../data/legacy-units.json'
import { convertSidc } from './sidcConverter'

it.each([
  ['SFGPUCIZ---D---', '10031000141211020000'], // reference, platoon
  ['SPGPUCIZ-------', '10001000001211020000'], // Esri sample
  ['SPGPUUSA-------', '10001000001110000200'], // modifier 1
  ['SFGPUCIA-------', '10031000001211000001'], // modifier 2
  ['SPGPUSAC-------', '10001000001601970000'], // special subtype
  ['SDGAUCI---AE---', '10131012151211000000'], // exercise, planned, HQ
])('converts %s both ways', (c, d) => {
  expect(convertSidc(' ' + c.toLowerCase() + ' ')).toEqual({ target: 'd', code: d })
  expect(convertSidc(d)).toEqual({ target: 'c', code: c })
})

it('round-trips every function against the pinned catalog and both milsymbol parsers', () => {
  expect(units.sha).toBe(master.meta.sha)
  expect(Object.keys(units.functions)).toHaveLength(250)
  for (const [key, value] of Object.entries(units.functions)) {
    const c = 'SFGP' + key + '-----'
    const d = '1003100000' + value
    expect(convertSidc(c)).toEqual({ target: 'd', code: d })
    expect(convertSidc(d)).toEqual({ target: 'c', code: c })
    expect(new ms.Symbol(c).isValid()).toBe(true)
    expect(new ms.Symbol(d).isValid()).toBe(true)
  }
})

it('preserves affiliation, status, command indicators and echelon in milsymbol', () => {
  const cases = [
    ...Object.keys(units.affiliation).flatMap(id =>
      Object.keys(units.status).map(state => 'S' + id + 'G' + state + 'UCIZ-------')),
    ...Object.keys(units.hq).map(hq => 'SFGPUCIZ--' + hq + 'D---'),
    ...Object.keys(units.echelon).map(size => 'SFGPUCIZ--A' + size + '---'),
  ]
  for (const c of cases) {
    const result = convertSidc(c)
    if ('error' in result) throw new Error(c)
    expect(convertSidc(result.code)).toEqual({ target: 'c', code: c })
    const before = new ms.Symbol(c).getMetadata()
    const after = new ms.Symbol(result.code).getMetadata()
    // milsymbol encodes an absent echelon as an empty string in C and undefined in D.
    expect(after.echelon ?? '', c).toEqual(before.echelon)
    for (const key of ['affiliation', 'context', 'joker', 'faker', 'notpresent',
      'headquarters', 'taskForce', 'feintDummy'] as const) {
      expect(after[key], c + ' ' + key).toEqual(before[key])
    }
  }
})

it('rejects ambiguity, retired entries, unsupported fields and data loss', () => {
  for (const code of ['SFGPUCRVG------', 'SFGPUCR--------', '10031000001213000000',
    'SFGPUUSCL------', 'SFGPUCIZ--PD---', '10231000141211020000', '10031000141211029999',
    '10031500141211020000', '99031000141211020000', '9'.repeat(20)]) {
    expect(convertSidc(code), code).toEqual({ error: 'unsupported' })
  }
  expect(convertSidc('SJGPUCIZ-------')).toEqual({ error: 'unsupported' })
  expect(convertSidc('10151000001211020000')).toEqual({ error: 'unsupported' })
  expect(convertSidc('SFGPUCIZ---DPL-')).toEqual({ error: 'tail' })
  for (const code of ['S*GPUCIZ--*****', 'SFGPUCIZ---D---0', 'SFGPÜCIZ---D---', '0'.repeat(30), '']) {
    expect(convertSidc(code), code).toEqual({ error: 'format' })
  }
})
