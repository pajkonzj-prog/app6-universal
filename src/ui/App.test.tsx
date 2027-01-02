import { selectMatch } from './SymbolSearch'
import { loadDictionary, searchSymbols } from '../i18n/loader'
import { parseSidc } from '../core/sidcParser'
import { renderToStaticMarkup } from 'react-dom/server'
import ms from 'milsymbol'
import { expect, it, vi } from 'vitest'
import pl from '../../locales/pl/ui.json'
import { safeParseSidc } from '../core/sidcParser'
import { Decoder } from './App'

const sample = '10031000141211020000'
const decode = (code: string) => renderToStaticMarkup(
  <Decoder labels={pl} code={code} result={safeParseSidc(code)} lang="pl" />
)

it('renders both SVG modes and distinguishes source labels from Polish dictionary entries', () => {
  const html = decode(sample)
  const images = [...html.matchAll(/src="data:image\/svg\+xml;charset=utf-8,([^"]+)"/g)]
  expect(images).toHaveLength(2)
  expect(html).toContain(pl.exportSvg)
  expect(html).toContain(pl.exportPng)
  expect(decodeURIComponent(images[0][1])).toContain('fill="rgb(')
  expect(decodeURIComponent(images[1][1])).toContain('stroke="black"')
  for (const text of ['MIL-STD-2525D', 'Armored/Mechanized/Tracked', pl.dictionaryPL,
    'Piechota zmechanizowana', 'pzmech', 'zmech', 'Platoon/Detachment']) {
    expect(html).toContain(text)
  }
})

it('marks a missing PL modifier as English', () => {
  const html = decode(sample.slice(0, 16) + '24' + sample.slice(18))
  expect(html).toContain(pl.dictionaryEN)
  expect(html).toContain('<span lang="en">bomb disposal</span>')
})

it('retains the fields without an image for unsupported input', () => {
  const html = decode('9'.repeat(20))
  expect(html).toContain(pl.unavailable)
  expect(html).toContain(pl.fields.entity)
  expect(html).not.toContain('<img')
  expect(html).not.toContain(pl.copyLink)
  expect(html).not.toContain(pl.exportSvg)
  expect(html).not.toContain(pl.exportPng)
  expect(html).not.toContain('MIL-STD-2525D')
})

it('shows only validation feedback for malformed input', () => {
  const html = decode('abc')
  expect(html).toContain(pl.hint)
  expect(html).not.toMatch(/<img|<dl/)
})

it('offers the builder only for a supported source with a writable SIDC', () => {
  const build = (code: string) => renderToStaticMarkup(
    <Decoder labels={pl} code={code} result={safeParseSidc(code)} lang="pl" onCode={() => {}} />
  )
  const html = build(sample)
  expect(html).toContain(pl.builder)
  expect(html).toContain(pl.copyLink)
  expect(html).toContain(pl.uniqueDesignation)
  expect(html.match(/<select/g)).toHaveLength(11)
  expect(build('9'.repeat(20))).not.toContain(pl.builder)
})

it('hides the copy link when the renderer rejects an editable SIDC', () => {
  const svg = vi.spyOn(ms.Symbol.prototype, 'asSVG').mockReturnValueOnce('')
  try {
    const html = decode(sample)
    expect(html).toContain(pl.unavailable)
    expect(html).not.toContain(pl.copyLink)
    expect(html).not.toContain(pl.exportSvg)
    expect(html).not.toContain(pl.exportPng)
  } finally {
    svg.mockRestore()
  }
})

it.each([
  ['pl', 'ZMOTORYZ', '10', '121104'],
  ['en', 'FOOT soldiers', '10', '1211'],
  ['pl', 'zolnierze piesi', '10', '1211'],
  ['pl', 'CZOLG CIEZKI', '15', '120203'],
  ['en', 'armour', '15', '1202'],
])('selects a dictionary match for %s / %s', (lang, query, symbolSet, path) => {
  const matches = searchSymbols(loadDictionary(lang), query)
  expect(matches).toHaveLength(1)
  const fields = parseSidc(selectMatch(parseSidc(sample), matches[0])!)
  expect(fields.symbolSet).toBe(symbolSet)
  expect(fields.entity + fields.entityType + fields.entitySubtype).toBe(path.padEnd(6, '0'))
  expect(fields.standardIdentity).toBe(parseSidc(sample).standardIdentity)
})

it('applies only modifiers belonging to the active set', () => {
  const dictionary = loadDictionary('pl')
  const fields = parseSidc(sample)
  const [local] = searchSymbols(dictionary, 'dowodztwo')
  expect(parseSidc(selectMatch(fields, local)!)).toEqual({ ...fields, modifier1: local.code })
  expect(selectMatch(fields, searchSymbols(dictionary, 'chemiczny')[0])).toBeNull()
})

it('returns no matches for a missing term', () => {
  expect(searchSymbols(loadDictionary('pl'), 'xyz987')).toEqual([])
})

it('rejects invalid paths and unrenderable search candidates without changing the SIDC', () => {
  const fields = parseSidc(sample)
  const [match] = searchSymbols(loadDictionary('pl'), 'pzmot')
  expect(selectMatch(fields, { ...match, code: 'invalid' })).toBeNull()
  const svg = vi.spyOn(ms.Symbol.prototype, 'asSVG').mockReturnValueOnce('')
  try {
    expect(selectMatch(fields, match)).toBeNull()
    expect(fields).toEqual(parseSidc(sample))
  } finally {
    svg.mockRestore()
  }
})
