import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { advance, answer, startRound } from '../core/quiz'
import { parseSidc } from '../core/sidcParser'
import { languages, loadLocale } from '../i18n/ui'
import { renderSymbolSvg } from '../render/milsymbolRenderer'
import SymbolQuiz, { QuizQuestion, quizDeck } from './SymbolQuiz'

const defaultCode = '10031000141211020000'
const deck = quizDeck(defaultCode)

it('uses distinct rendered land units with unique names in both dictionaries', () => {
  expect(deck.length).toBeGreaterThanOrEqual(10)
  for (const key of ['sidc', 'svg', 'pl', 'en'] as const) {
    expect(new Set(deck.map(card => card[key])).size).toBe(deck.length)
  }
  for (const card of deck) {
    expect(parseSidc(card.sidc).symbolSet).toBe(parseSidc(defaultCode).symbolSet)
    expect(renderSymbolSvg(card.sidc)).toBe(card.svg)
  }
})

it('offers one correct option and three distinct alternatives per question without repeating targets', () => {
  const { questions } = startRound(deck)
  expect(questions).toHaveLength(10)
  expect(new Set(questions.map(q => q.target.sidc)).size).toBe(10)
  for (const { target, options } of questions) {
    expect(options).toHaveLength(4)
    expect(new Set(options.map(card => card.sidc)).size).toBe(4)
    expect(options).toContain(target)
  }
  expect(startRound(deck.slice(0, 3)).questions).toHaveLength(0)
})

it('locks answers, prevents skipping and retries just the missed symbol with four options', () => {
  let round = startRound(deck)
  const { target, options } = round.questions[0]
  expect(advance(round)).toBe(round)
  expect(answer(round, '')).toBe(round)
  round = answer(round, options.find(card => card !== target)!.sidc)
  expect(answer(round, target.sidc)).toBe(round)
  for (const question of round.questions.slice(1)) {
    round = answer(advance(round), question.target.sidc)
  }
  expect(advance(round)).toBe(round)
  expect(round.missed).toEqual([target])
  const retry = startRound(deck, round.missed)
  expect(retry.questions).toHaveLength(1)
  expect(retry.questions[0].target).toBe(target)
  expect(retry.questions[0].options).toHaveLength(4)
  expect(answer(retry, target.sidc).missed).toEqual([])
})

it.each(languages)('shows localized controls and a local image without revealing the code in %s', async lang => {
  const locale = await loadLocale(lang)
  const html = renderToStaticMarkup(<SymbolQuiz {...locale} defaultCode={defaultCode} />)
  expect(html).toContain(locale.labels.quiz.prompt)
  expect(html).toContain('src="data:image/svg+xml')
  expect(html).not.toContain('<code')
  expect(html.match(new RegExp('<span lang="' + (lang === 'pl' ? 'pl' : 'en') + '">', 'g'))).toHaveLength(4)
})

it.each(languages)('asks for a symbol and reveals the names only after selection in %s', async lang => {
  const { labels } = await loadLocale(lang)
  const language = lang === 'pl' ? 'pl' : 'en'
  const options = deck.slice(0, 4)
  const target = options[2]
  const render = (picked?: string) => renderToStaticMarkup(
    <QuizQuestion mode="chooseSymbol" question={{ target, options }} picked={picked}
      language={language} labels={labels} onPick={() => {}} />,
  )
  const before = render()
  expect(before).toContain(labels.quiz.symbolPrompt)
  expect(before).toContain('>' + target[language] + '</strong>')
  expect(before.match(/<img /g)).toHaveLength(4)
  expect(before).not.toContain('<span')
  expect(before).not.toContain('disabled')
  const after = render(options[0].sidc)
  expect(after.match(/disabled=""/g)).toHaveLength(4)
  for (const [i, card] of options.entries()) {
    expect(before).toContain('alt="' + labels.quiz.option + ' ' + (i + 1) + '"')
    expect(before).toContain(encodeURIComponent(card.svg))
    expect(before).not.toContain(card.sidc)
    const mark = card === target ? '✓ ' : i === 0 ? '✗ ' : ''
    expect(after).toContain(mark + '<span lang="' + language + '">' + card[language] + '</span>')
  }
})
