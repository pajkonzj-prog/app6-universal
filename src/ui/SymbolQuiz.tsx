import { useEffect, useRef, useState } from 'react'
import { advance, answer, startRound, type Card } from '../core/quiz'
import { parseSidc } from '../core/sidcParser'
import { loadDictionary, lookupSymbol } from '../i18n/loader'
import type { Labels, Language } from '../i18n/ui'
import { previewMatch } from './SymbolSearch'

// Use the same sample and renderer as the visual identifier. A language switch
// must preserve both the question and the meaning of every answer.
export function quizDeck(defaultCode: string) {
  const base = parseSidc(defaultCode)
  const { symbolSet, version } = base
  const { meta, symbolSets } = loadDictionary('en')
  const deck: Card[] = []
  for (const [code, entry] of Object.entries(symbolSets[symbolSet]?.entities ?? {})) {
    const local = lookupSymbol('pl', meta.standard, version, symbolSet, 'entities', code)
    if (local?.language !== 'pl') continue
    const pl = local.entry.name.trim()
    const en = entry.name.trim()
    if (!pl || !en || deck.some(card => card.pl === pl || card.en === en)) continue
    const preview = previewMatch(base, { symbolSet, section: 'entities', code, entry })
    if (!preview || deck.some(card => card.svg === preview.svg || card.sidc === preview.sidc)) continue
    deck.push({ ...preview, pl, en })
  }
  return deck
}

const action = 'rounded-lg bg-teal-800 px-4 py-2 font-semibold text-white hover:bg-teal-900'

export default function SymbolQuiz({ defaultCode, lang, labels }: {
  defaultCode: string, lang: Language, labels: Labels
}) {
  const [deck] = useState(() => quizDeck(defaultCode))
  const [round, setRound] = useState(() => startRound(deck))
  const { index, questions, picked, missed } = round
  const panel = useRef<HTMLElement>(null)
  const previous = useRef(round)
  useEffect(() => {
    if (previous.current !== round) {
      panel.current?.querySelector<HTMLButtonElement>('button:enabled')?.focus()
      previous.current = round
    }
  }, [round])

  const t = labels.quiz
  const language = lang === 'pl' ? 'pl' : 'en'
  if (!questions.length) return <p role="status">{labels.unavailable}</p>
  const { target, options } = questions[index]
  const last = index + 1 === questions.length
  const answered = index + (picked ? 1 : 0)
  const score = answered - missed.length

  return <section ref={panel} aria-label={t.title} className="mt-4 grid gap-3 text-sm">
    <div className="flex flex-wrap justify-between gap-2 font-semibold tabular-nums">
      <span>{t.question} {index + 1} / {questions.length}</span>
      <span className="text-teal-800">{t.score} {score} / {questions.length}</span>
    </div>
    <div className="h-1 overflow-hidden rounded bg-slate-100">
      <div className="h-full bg-teal-600" style={{ width: answered / questions.length * 100 + '%' }} />
    </div>
    <div className="grid items-center gap-4 sm:grid-cols-[1fr_2fr]">
      <img alt={labels.preview} className="h-28 w-full object-contain sm:h-32"
        src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(target.svg)} />
      <fieldset key={target.sidc} className="min-w-0">
        <legend className="mb-2 font-semibold">{t.prompt}</legend>
        <div className="grid grid-cols-2 gap-2">
          {options.map(card => {
            const correct = picked && card.sidc === target.sidc
            const wrong = !correct && card.sidc === picked
            const style = correct ? 'border-teal-700 bg-teal-50 text-teal-900'
              : wrong ? 'border-red-700 bg-red-50 text-red-900'
              : 'border-slate-300 enabled:hover:bg-slate-50'
            return <button key={card.sidc} type="button" disabled={!!picked}
              onClick={() => setRound(current => answer(current, card.sidc))}
              className={'min-h-14 rounded-lg border p-2 wrap-anywhere ' + style}>
              {correct ? '✓ ' : wrong ? '✗ ' : ''}<span lang={language}>{card[language]}</span>
            </button>
          })}
        </div>
      </fieldset>
    </div>
    <div role="status">
      {picked && <p className="font-semibold">
        {picked === target.sidc ? t.correct : t.incorrect} <span lang={language}>{target[language]}</span>
        <code className="ml-2 inline-block font-normal">{target.sidc}</code>
      </p>}
    </div>
    {picked && <div className="flex flex-wrap items-center gap-2">
      {last ? <>
        <strong className="mr-auto">{t.result} {score} / {questions.length}</strong>
        {missed.length > 0 && <button type="button" className={action}
          onClick={() => setRound(startRound(deck, missed))}>{t.retry} ({missed.length})</button>}
        <button type="button" className="rounded-lg border border-teal-700 px-4 py-2 font-semibold text-teal-900"
          onClick={() => setRound(startRound(deck))}>{t.restart}</button>
      </> : <button type="button" className={action} onClick={() => setRound(advance)}>{t.next}</button>}
    </div>}
    <p className="text-xs text-slate-600">{language === 'pl' ? labels.dictionaryPL : labels.dictionaryEN}</p>
  </section>
}
