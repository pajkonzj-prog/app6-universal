import { loadLocale } from '../i18n/ui'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import de from '../../locales/de/ui.json'
import fr from '../../locales/fr/ui.json'
import en from '../../locales/en/ui.json'
import { loadDictionary } from '../i18n/loader'
import { safeParseSidc } from '../core/sidcParser'
import { Decoder } from './App'

it.each([['de', de], ['fr', fr]] as const)('provides every English UI key in %s', (_, labels) => {
  function check(reference: unknown, value: unknown) {
    if (typeof reference === 'string') {
      expect(value).toMatch(/\S/)
      return
    }
    const labels = value as Record<string, unknown>
    expect(Object.keys(labels).sort()).toEqual(Object.keys(reference as object).sort())
    for (const [key, child] of Object.entries(reference as object)) check(child, labels[key])
  }
  check(en, labels)
})

it.each([['de', de], ['fr', fr]] as const)('uses %s controls with English symbol names and language attributes', async (lang, labels) => {
  const locale = await loadLocale(lang)
  expect(locale).toEqual({ lang, labels })
  const code = '10031000141211020000'
  const html = renderToStaticMarkup(<Decoder labels={locale.labels} lang={locale.lang} code={code} result={safeParseSidc(code)} />)
  expect(html).toContain(labels.preview)
  expect(html).toContain(labels.exportSvg)
  expect(html).toContain(labels.dictionaryEN)
  expect(html).toContain('<strong lang="en">Armored/Mechanized/Tracked Infantry')
  expect(loadDictionary(lang)).toBe(loadDictionary('en'))
})
