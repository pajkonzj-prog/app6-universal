import { examResult, practiceMode, startExam, updateExam } from '../core/exam'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { advance, answer, startRound } from '../core/quiz'
import { parseSidc } from '../core/sidcParser'
import { languages, loadLocale } from '../i18n/ui'
import { renderSymbolSvg } from '../render/milsymbolRenderer'
import SymbolQuiz, { ExamReview, QuizQuestion, quizDeck } from './SymbolQuiz'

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

it('accepts only offered answers, counts the latest selection and freezes at the deadline', () => {
  const exam = startExam(deck, 2, 1000)
  expect(exam.deadline).toBe(121000)
  const { target, options } = exam.questions[0]
  expect(updateExam(exam, { type: 'next' }, 1001)).toBe(exam)
  expect(updateExam(exam, { type: 'pick', sidc: '' }, 1002)).toBe(exam)
  const wrong = options.find(card => card !== target)!
  const first = updateExam(exam, { type: 'pick', sidc: wrong.sidc }, 1003)
  const changed = updateExam(first, { type: 'pick', sidc: target.sidc }, exam.deadline - 1)
  const expired = updateExam(changed, { type: 'pick', sidc: wrong.sidc }, exam.deadline)
  expect(expired.end).toBe('timeout')
  expect(expired.answers).toEqual([target])
  expect(examResult(expired)).toMatchObject({ correct: 1, total: 10, percent: 10, unanswered: 9 })
  expect(updateExam(expired, { type: 'submit' }, exam.deadline + 1)).toBe(expired)
})

it('grades the full exam once, including a perfect run and a timeout with no answers', () => {
  let exam = startExam(deck, 5, 0)
  const empty = updateExam(exam, { type: 'tick' }, 300001)
  expect(empty.end).toBe('timeout')
  expect(examResult(empty)).toMatchObject({ percent: 0, unanswered: 10 })
  for (const { target } of exam.questions) {
    exam = updateExam(exam, { type: 'pick', sidc: target.sidc }, 5000)
    exam = updateExam(exam, { type: 'next' }, 5010)
  }
  expect(exam.index).toBe(9)
  const done = updateExam(exam, { type: 'submit' }, 6000)
  expect(examResult(done)).toEqual({ correct: 10, total: 10, percent: 100, unanswered: 0, errors: [] })
  expect(updateExam(done, { type: 'tick' }, done.deadline)).toBe(done)
})

it.each(languages)('hides feedback until submission and compares mistakes with local images in %s', async lang => {
  const { labels } = await loadLocale(lang)
  const language = lang === 'pl' ? 'pl' : 'en'
  const exam = startExam(deck, 10, 0)
  const question = exam.questions[0]
  const wrong = question.options.find(card => card !== question.target)!
  const active = renderToStaticMarkup(<QuizQuestion mode="chooseSymbol" question={question}
    selected={wrong.sidc} language={language} labels={labels} onPick={() => {}} />)
  expect(active.match(/aria-pressed="true"/g)).toHaveLength(1)
  expect(active).not.toMatch(/disabled|✓|✗|<code|<span/)
  const picked = updateExam(exam, { type: 'pick', sidc: wrong.sidc }, 1000)
  const done = updateExam(picked, { type: 'submit' }, 2000)
  expect(examResult(done)).toMatchObject({ percent: 0, unanswered: 9 })
  const html = renderToStaticMarkup(<ExamReview exam={done} language={language} labels={labels} onPractice={() => {}} />)
  expect(html).toContain(labels.quiz.practiceErrors + ' (10)')
  expect(html).toContain(labels.quiz.review)
  expect(html).toContain(labels.quiz.unanswered)
  expect(html.match(/<article /g)).toHaveLength(10)
  const first = html.split('</article>')[0]
  for (const card of [wrong, question.target]) {
    expect(first).toContain(encodeURIComponent(card.svg))
    expect(first).toContain(card[language])
    expect(first).toContain(card.sidc)
  }
})

it('practices only missed and unanswered targets in their original modes without changing the grade', () => {
  let exam = startExam(deck, 2, 0)
  const [, wrong, skipped] = exam.questions
  expect(practiceMode(exam, wrong.target)).toBeUndefined()
  for (const [i, { target, options }] of exam.questions.slice(0, 2).entries()) {
    const picked = i === 1 ? options.find(card => card !== target)! : target
    exam = updateExam(exam, { type: 'pick', sidc: picked.sidc }, 1)
    exam = updateExam(exam, { type: 'next' }, 2)
  }
  const done = updateExam(exam, { type: 'tick' }, exam.deadline)
  const grade = examResult(done)
  expect(grade).toMatchObject({ correct: 1, unanswered: 8 })
  let round = startRound(deck, grade.errors.map(error => error.target))
  expect(round.questions).toHaveLength(9)
  expect(round.questions.map(q => q.target)).not.toContain(exam.questions[0].target)
  for (const { target, options } of round.questions) {
    const picked = target === wrong.target ? options.find(card => card !== target)! : target
    round = advance(answer(round, picked.sidc))
  }
  expect(practiceMode(done, skipped.target)).toBe('chooseName')
  const retry = startRound(deck, round.missed)
  expect(retry.questions).toHaveLength(1)
  expect(practiceMode(done, retry.questions[0].target)).toBe('chooseSymbol')
  expect(answer(retry, wrong.target.sidc).missed).toEqual([])
  expect(examResult(done)).toEqual(grade)
})

it('offers no practice for a perfect exam', async () => {
  const { labels } = await loadLocale('pl')
  const exam = startExam(deck, 5, 0)
  const done = updateExam({ ...exam, answers: exam.questions.map(q => q.target) }, { type: 'submit' }, 1)
  const html = renderToStaticMarkup(
    <ExamReview exam={done} language="pl" labels={labels} onPractice={() => {}} />,
  )
  expect(html).toContain(labels.quiz.perfect)
  expect(html).not.toContain(labels.quiz.practiceErrors)
})
