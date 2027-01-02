import { useEffect, useState } from 'react'
import type { Exam } from '../core/exam'
import { historyKey, historyLimit, readScores, saveScore, type Score } from '../core/examHistory'
import type { Labels, Language } from '../i18n/ui'

export function ExamHistory({ exam, lang, labels }: { exam?: Exam, lang: Language, labels: Labels }) {
  const t = labels.quiz
  const [scores, setScores] = useState<Score[]>([])
  const [failed, setFailed] = useState(false)
  const saved = scores.some(score => score.startedAt === exam?.startedAt)

  function update(operation: (storage: Storage) => Score[]) {
    try {
      setScores(operation(window.localStorage))
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }

  useEffect(() => {
    update(readScores)
    function sync(event: StorageEvent) {
      if (event.key === historyKey || event.key === null) update(readScores)
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  const percentages = scores.map(score => score.correct * 100 / score.total)
  const average = Math.round(percentages.reduce((sum, value) => sum + value, 0) / Math.max(1, scores.length))
  const date = new Intl.DateTimeFormat(lang, { dateStyle: 'short', timeStyle: 'short' })
  return <div className="grid gap-2 rounded-lg border border-slate-200 p-3">
    {exam?.end && <button type="button" disabled={saved}
      className="justify-self-start rounded-lg border border-teal-700 px-3 py-2 font-semibold text-teal-900 disabled:border-transparent"
      onClick={() => update(storage => saveScore(storage, exam))}>
      {saved ? t.saved : t.saveScore}
    </button>}
    {failed && <p role="alert" className="text-red-800">{t.historyError}</p>}
    <details>
      <summary className="cursor-pointer font-semibold text-teal-800">{t.history} ({scores.length}/{historyLimit})</summary>
      <p className="my-2 text-xs text-slate-600">{t.historyInfo}</p>
      {scores.length > 0 && <>
        <p className="rounded-lg bg-teal-50 p-2 font-semibold text-teal-950">
          {t.average} {average}% · {t.best} {Math.round(Math.max(...percentages))}%
        </p>
        <ol className="divide-y divide-slate-200 tabular-nums">
          {scores.map(({ startedAt, minutes, correct, total }, i) =>
            <li key={startedAt} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div>
                <time dateTime={new Date(startedAt).toISOString()}>{date.format(startedAt)}</time>
                <p className="text-xs text-slate-600">{t.limit} {minutes}</p>
              </div>
              <strong>{Math.round(percentages[i])}% · {correct}/{total}</strong>
            </li>)}
        </ol>
        <button type="button" className="rounded-lg border px-3 py-2 text-red-800" onClick={() => {
          if (window.confirm(t.confirmClear)) update(storage => {
            storage.removeItem(historyKey)
            return []
          })
        }}>{t.clearHistory}</button>
      </>}
    </details>
  </div>
}
