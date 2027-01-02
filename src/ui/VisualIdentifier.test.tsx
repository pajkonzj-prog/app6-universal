import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import pl from '../../locales/pl/ui.json'
import { parseSidc } from '../core/sidcParser'
import { choices } from '../core/sidcBuilder'
import { renderSymbolSvg } from '../render/milsymbolRenderer'
import { Gallery, VisualIdentifier, visualPage } from './VisualIdentifier'

const defaultCode = '10031000141211020000'
const base = parseSidc(defaultCode)
const props = { defaultCode, lang: 'pl', labels: pl, onCode: vi.fn() }

it('keeps the gallery closed on startup and embeds only local images when open', () => {
  expect(renderToStaticMarkup(<VisualIdentifier {...props} />)).not.toContain('<img')
  const html = renderToStaticMarkup(<Gallery {...props} />)
  expect(html.match(/src="data:image\/svg\+xml/g)).toHaveLength(12)
  expect(html).toContain(pl.visualHint)
  expect(props.onCode).not.toHaveBeenCalled()
})

it('pages through distinct renderable candidates in the requested identity and set', () => {
  const identity = Object.keys(choices(base, 'standardIdentity')).find(id => id !== base.standardIdentity)!
  const page = (start: number) => visualPage('en', defaultCode, identity, base.symbolSet, start)
  const first = page(0)
  expect(first.next).not.toBeNull()
  const items = [...first.items, ...page(first.next!).items]
  expect(new Set(items.map(item => item.sidc)).size).toBe(24)
  for (const { sidc, svg } of items) {
    expect(parseSidc(sidc)).toMatchObject({ standardIdentity: identity, symbolSet: base.symbolSet })
    expect(svg).toBe(renderSymbolSvg(sidc))
  }
})

it('returns no next page when no candidates remain', () => {
  expect(visualPage('pl', defaultCode, base.standardIdentity, base.symbolSet, Infinity))
    .toEqual({ items: [], next: null })
})
