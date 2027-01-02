import { useCallback, useEffect, useRef, useState } from 'react'
import { examMode, examResult, limits, practiceMode, startExam, updateExam, type Exam, type ExamAction, type Minutes } from '../core/exam'
import { advance, answer, roundSize, startRound, type Card, type Question } from '../core/quiz'
import { parseSidc } from '../core/sidcParser'
import { loadDictionary, lookupSymbol } from '../i18n/loader'
import type { Labels, Language } from '../i18n/ui'
import { ExamHistory } from './ExamHistory'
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

type Mode = 'chooseName' | 'chooseSymbol'

export function QuizQuestion({ mode, question, picked, selected, language, labels, onPick }: {
  mode: Mode, question: Question, picked?: string, selected?: string, language: 'pl' | 'en', labels: Labels
  onPick: (sidc: string) => void
}) {
  const { target, options } = question
  const t = labels.quiz
  const symbols = mode === 'chooseSymbol'
  return <div className="grid items-center gap-4 sm:grid-cols-[1fr_2fr]">
    {symbols
      ? <strong lang={language} className="text-center text-xl text-slate-900 wrap-anywhere">{target[language]}</strong>
      : <img alt={labels.preview} className="h-28 w-full object-contain sm:h-32"
          src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(target.svg)} />}
    <fieldset key={target.sidc} className="min-w-0">
      <legend className="mb-2 font-semibold">{symbols ? t.symbolPrompt : t.prompt}</legend>
      <div className="grid grid-cols-2 gap-2">
        {options.map((card, i) => {
          const correct = picked && card.sidc === target.sidc
          const wrong = !correct && card.sidc === picked
          const style = correct ? 'border-teal-700 bg-teal-50 text-teal-900'
            : wrong ? 'border-red-700 bg-red-50 text-red-900'
            : card.sidc === selected ? 'border-teal-800 bg-teal-50 ring-2 ring-teal-800'
            : 'border-slate-300 enabled:hover:bg-slate-50'
          return <button key={card.sidc} type="button" disabled={!!picked}
            aria-pressed={selected === undefined ? undefined : card.sidc === selected}
            onClick={() => onPick(card.sidc)}
            className={'min-h-14 rounded-lg border p-2 wrap-anywhere ' + style}>
            {symbols && <img className="mx-auto h-20 w-full object-contain sm:h-24"
              alt={t.option + ' ' + (i + 1)}
              src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(card.svg)} />}
            {correct ? '✓ ' : wrong ? '✗ ' : ''}
            {(!symbols || picked) && <span lang={language}>{card[language]}</span>}
          </button>
        })}
      </div>
    </fieldset>
  </div>
}

function ExamTimer({ deadline, onTimeout, label }: {
  deadline: number, onTimeout: () => void, label: string
}) {
  const [seconds, setSeconds] = useState(() => Math.max(0, Math.ceil((deadline - Date.now()) / 1000)))
  useEffect(() => {
    function tick() {
      const remaining = Math.ceil((deadline - Date.now()) / 1000)
      setSeconds(Math.max(0, remaining))
      if (remaining <= 0) onTimeout()
    }
    tick()
    const timer = window.setInterval(tick, 250)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [deadline, onTimeout])
  return <span role="timer" className={seconds <= 30 ? 'text-red-800' : 'text-teal-800'}>
    {label} {String(Math.floor(seconds / 60)).padStart(2, '0')}:{String(seconds % 60).padStart(2, '0')}
  </span>
}

type ExamProps = { exam: Exam, language: 'pl' | 'en', labels: Labels }

function ExamQuestions({ exam, language, labels, dispatch }: ExamProps & { dispatch: (action: ExamAction) => void }) {
  const t = labels.quiz
  const current = exam.index
  const selected = exam.answers[current]?.sidc ?? ''
  const final = current + 1 === exam.questions.length
  const expire = useCallback(() => dispatch({ type: 'tick' }), [dispatch])
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    panel.current?.querySelector<HTMLButtonElement>('fieldset button')?.focus()
  }, [current])
  return <div ref={panel} className="grid gap-3">
    <div className="flex flex-wrap justify-between gap-2 font-semibold tabular-nums">
      <span>{t.question} {current + 1} / {exam.questions.length}</span>
      <ExamTimer deadline={exam.deadline} label={t.remaining} onTimeout={expire} />
    </div>
    <QuizQuestion mode={examMode(current)} question={exam.questions[current]}
      language={language} labels={labels} selected={selected}
      onPick={sidc => dispatch({ type: 'pick', sidc })} />
    <div className="flex flex-wrap justify-between gap-2">
      {!final && <button type="button" disabled={!selected} className={action + ' disabled:opacity-50'}
        onClick={() => dispatch({ type: 'next' })}>{t.next}</button>}
      <button type="button" className={final ? action : 'rounded-lg border px-3 py-2'}
        onClick={() => {
          if ((final && selected) || window.confirm(t.confirm)) dispatch({ type: 'submit' })
        }}>{t.submit}</button>
    </div>
  </div>
}

export function ExamReview({ exam, language, labels, onPractice, lang = language }: ExamProps & {
  lang?: Language
  onPractice: (targets: Card[]) => void
}) {
  const t = labels.quiz
  const { correct, total, percent, errors, unanswered } = examResult(exam)
  function comparison(title: string, card?: Card) {
    return <div className="grid min-w-0 content-start gap-1 text-center wrap-anywhere">
      <span className="text-xs text-slate-600">{title}</span>
      {card ? <>
        <img alt="" className="h-20 w-full object-contain" src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(card.svg)} />
        <strong lang={language}>{card[language]}</strong>
        <code className="text-[11px] sm:text-xs">{card.sidc}</code>
      </> : <strong>{t.unanswered}</strong>}
    </div>
  }
  return <>
    <div role="status" className="rounded-lg bg-teal-50 p-3 text-teal-950">
      {exam.end === 'timeout' && <p>{t.timeout}</p>}
      <h3 className="text-xl font-bold">{t.result} {percent}% · {correct} / {total}</h3>
      <p>{errors.length ? t.unanswered + ' · ' + unanswered : t.perfect}</p>
    </div>
    {errors.length > 0 && <button type="button" className={action + ' justify-self-start'}
      onClick={() => onPractice(errors.map(error => error.target))}>
      {t.practiceErrors} ({errors.length})
    </button>}
    <ExamHistory exam={exam} lang={lang} labels={labels} />
    {errors.length > 0 && <h3 className="font-semibold">{t.review} ({errors.length})</h3>}
    {errors.map(({ index, target, picked }) =>
      <article key={index} className="rounded-lg border border-slate-200 p-3">
        <h4 className="mb-2 font-semibold">{t.question} {index + 1} · {t[examMode(index)]}</h4>
        <div className="grid gap-3 min-[380px]:grid-cols-2">
          {comparison(t.chosen, picked)}
          {comparison(t.expected, target)}
        </div>
      </article>)}
  </>
}

export default function SymbolQuiz({ defaultCode, lang, labels }: {
  defaultCode: string, lang: Language, labels: Labels
}) {
  const [deck] = useState(() => quizDeck(defaultCode))
  const [mode, setMode] = useState<Mode | 'exam'>('chooseName')
  const [minutes, setMinutes] = useState<Minutes>(5)
  const [exam, setExam] = useState<Exam>()
  const running = !!exam && !exam.end
  const dispatch = useCallback((action: ExamAction) => {
    const now = Date.now()
    setExam(current => current && updateExam(current, action, now))
  }, [])
  const nameRound = useState(() => startRound(deck))
  const symbolRound = useState(() => startRound(deck))
  // An empty practice round shows the exam setup, timer or original result.
  const examPractice = useState(() => startRound(deck, []))
  const [round, setRound] = mode === 'chooseName' ? nameRound : mode === 'chooseSymbol' ? symbolRound : examPractice
  const { index, questions, picked, missed } = round
  const panel = useRef<HTMLElement>(null)
  const previous = useRef({ mode, round })
  useEffect(() => {
    if (previous.current.mode === mode && previous.current.round !== round) {
      panel.current?.querySelector<HTMLButtonElement>('button:enabled:not([aria-pressed])')?.focus()
    }
    previous.current = { mode, round }
  }, [mode, round])

  const t = labels.quiz
  const language = lang === 'pl' ? 'pl' : 'en'
  if (!nameRound[0].questions.length) return <p role="status">{labels.unavailable}</p>
  const tabs = (
    <div role="group" aria-label={t.mode} className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
      {(['chooseName', 'chooseSymbol', 'exam'] as const).map(key =>
        <button key={key} type="button" disabled={running} aria-pressed={mode === key} onClick={() => setMode(key)}
          className="min-h-11 rounded-lg px-1 wrap-anywhere disabled:opacity-60 py-2 font-semibold text-slate-700 aria-pressed:bg-teal-800 aria-pressed:text-white">
          {t[key]}
        </button>)}
    </div>
  )
  const dictionary = <p className="text-xs text-slate-600">{language === 'pl' ? labels.dictionaryPL : labels.dictionaryEN}</p>
  const prompt = mode === 'exam' ? practiceMode(exam, questions[index]?.target) : mode
  if (!prompt) {
    return <section ref={panel} aria-label={t.title} className="mt-4 grid gap-3 text-sm">
      {tabs}
      {exam && running ? <ExamQuestions exam={exam} language={language} labels={labels} dispatch={dispatch} /> : <>
        {exam ? <ExamReview exam={exam} lang={lang} language={language} labels={labels}
          onPractice={targets => setRound(startRound(deck, targets))} /> :
          <p><strong>{t.count} {Math.min(roundSize, deck.length)} · </strong>{t.rules}</p>}
        <div className="flex flex-wrap items-center gap-3">
          <label>{t.limit}
            <select className="ml-2 rounded-lg border p-2" value={minutes}
              onChange={event => setMinutes(Number(event.target.value) as Minutes)}>
              {limits.map(value => <option key={value}>{value}</option>)}
            </select>
          </label>
          <button type="button" className={action} onClick={() => setExam(startExam(deck, minutes, Date.now()))}>
            {t.start}
          </button>
        </div>
        {!exam && <ExamHistory lang={lang} labels={labels} />}
      </>}
      {dictionary}
    </section>
  }

  const { target } = questions[index]
  const last = index + 1 === questions.length
  const answered = index + (picked ? 1 : 0)
  const score = answered - missed.length

  return <section ref={panel} aria-label={t.title} className="mt-4 grid gap-3 text-sm">
    {tabs}
    {mode === 'exam' && <p className="rounded-lg bg-teal-50 p-3 text-teal-950">{t.practiceInfo}</p>}
    <div className="flex flex-wrap justify-between gap-2 font-semibold tabular-nums">
      <span>{t.question} {index + 1} / {questions.length}</span>
      <span className="text-teal-800">{t.score} {score} / {questions.length}</span>
    </div>
    <div className="h-1 overflow-hidden rounded bg-slate-100">
      <div className="h-full bg-teal-600" style={{ width: answered / questions.length * 100 + '%' }} />
    </div>
    <QuizQuestion mode={prompt}
      question={questions[index]} picked={picked} language={language} labels={labels}
      onPick={sidc => setRound(current => answer(current, sidc))} />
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
        {mode !== 'exam' && <button type="button" className="rounded-lg border border-teal-700 px-4 py-2 font-semibold text-teal-900"
          onClick={() => setRound(startRound(deck))}>{t.restart}</button>}
      </> : <button type="button" className={action} onClick={() => setRound(advance)}>{t.next}</button>}
    </div>}
    {mode === 'exam' && <button type="button" className="justify-self-start rounded-lg border px-3 py-2"
      onClick={() => setRound(startRound(deck, []))}>{t.backToResult}</button>}
    {dictionary}
  </section>
}
