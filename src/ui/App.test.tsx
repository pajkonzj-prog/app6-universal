import { renderToStaticMarkup } from 'react-dom/server'
import ms from 'milsymbol'
import { expect, it, vi } from 'vitest'
import pl from '../../locales/pl/ui.json'
import { safeParseSidc } from '../core/sidcParser'
import { Decoder } from './App'

const sample = '10031000141211020000'
const decode = (code: string) => renderToStaticMarkup(
  <Decoder code={code} result={safeParseSidc(code)} lang="pl" />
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
    <Decoder code={code} result={safeParseSidc(code)} lang="pl" onCode={() => {}} />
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
