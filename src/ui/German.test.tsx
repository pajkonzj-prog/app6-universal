import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import de from '../../locales/de/ui.json'
import en from '../../locales/en/ui.json'
import { loadDictionary } from '../i18n/loader'
import { safeParseSidc } from '../core/sidcParser'
import { Decoder } from './App'

it('provides every English UI key in German', () => {
  function check(reference: unknown, value: unknown) {
    if (typeof reference === 'string') {
      expect(value).toMatch(/\S/)
      return
    }
    const labels = value as Record<string, unknown>
    expect(Object.keys(labels).sort()).toEqual(Object.keys(reference as object).sort())
    for (const [key, child] of Object.entries(reference as object)) check(child, labels[key])
  }
  check(en, de)
})

it('uses German controls with English symbol names and language attributes', () => {
  const code = '10031000141211020000'
  const html = renderToStaticMarkup(<Decoder lang="de" code={code} result={safeParseSidc(code)} />)
  expect(html).toContain(de.preview)
  expect(html).toContain(de.exportSvg)
  expect(html).toContain(de.dictionaryEN)
  expect(html).toContain('<strong lang="en">Armored/Mechanized/Tracked Infantry')
  expect(loadDictionary('de-DE')).toBe(loadDictionary('en'))
})
