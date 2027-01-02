import { examResult, limits, type Exam, type Minutes } from './exam'
import { roundSize } from './quiz'

export const historyKey = 'app6-universal:exam-history:v1'
export const historyLimit = 10
export type Score = { startedAt: number, minutes: Minutes, correct: number, total: number }

export function readScores(storage: Pick<Storage, 'getItem'>): Score[] {
  const raw = storage.getItem(historyKey)
  if (!raw || raw.length > 4096) return []
  let rows: unknown
  try {
    rows = JSON.parse(raw)
  } catch {
    return []
  }
  if (!Array.isArray(rows)) return []
  const scores: Score[] = []
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue
    const { startedAt, minutes, correct, total } = row
    if (!Number.isSafeInteger(startedAt) || startedAt < 0 || startedAt > 8.64e15 ||
        !limits.includes(minutes) || !Number.isInteger(total) || total < 1 || total > roundSize ||
        !Number.isInteger(correct) || correct < 0 || correct > total ||
        scores.some(score => score.startedAt === startedAt)) continue
    // Rebuild each entry so unexpected fields never survive the next write.
    scores.push({ startedAt, minutes, correct, total })
    if (scores.length === historyLimit) break
  }
  return scores
}

export function saveScore(storage: Pick<Storage, 'getItem' | 'setItem'>, exam: Exam) {
  const scores = readScores(storage)
  const { startedAt, minutes } = exam
  if (!exam.end || !exam.questions.length || scores.some(score => score.startedAt === startedAt)) return scores
  const { correct, total } = examResult(exam)
  const next = [{ startedAt, minutes, correct, total }, ...scores].slice(0, historyLimit)
  storage.setItem(historyKey, JSON.stringify(next))
  return next
}
