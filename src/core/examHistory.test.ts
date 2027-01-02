import { expect, it, vi } from 'vitest'
import { startExam, updateExam } from './exam'
import { historyKey, readScores, saveScore } from './examHistory'
import { quizDeck } from '../ui/SymbolQuiz'

const deck = quizDeck('10031000141211020000')
function memory(raw: string | null = null) {
  return {
    getItem: () => raw,
    setItem: vi.fn((key: string, value: string) => {
      expect(key).toBe(historyKey)
      raw = value
    }),
  }
}

it('only stores aggregate scores for completed exams, once per attempt', () => {
  const storage = memory()
  const exam = startExam(deck, 5, 123)
  const picked = updateExam(exam, { type: 'pick', sidc: exam.questions[0].target.sidc }, 456)
  expect(saveScore(storage, picked)).toEqual([])
  expect(storage.setItem).not.toHaveBeenCalled()
  const done = updateExam(picked, { type: 'submit' }, 789)
  const scores = saveScore(storage, done)
  expect(scores).toEqual([{ startedAt: 123, minutes: 5, correct: 1, total: 10 }])
  expect(storage.getItem()).toBe(JSON.stringify(scores))
  expect(saveScore(storage, done)).toEqual(scores)
  expect(storage.setItem).toHaveBeenCalledTimes(1)
})

it('keeps the last ten saved exams, including timeouts and perfect scores', () => {
  const storage = memory()
  for (let i = 1; i <= 10; i++) {
    const exam = startExam(deck, 2, i)
    saveScore(storage, updateExam(exam, { type: 'tick' }, exam.deadline))
  }
  const exam = startExam(deck, 10, 11)
  const answers = exam.questions.map(q => q.target)
  saveScore(storage, updateExam({ ...exam, answers }, { type: 'submit' }, 100))
  const scores = readScores(storage)
  expect(scores.map(s => s.startedAt)).toEqual([11, 10, 9, 8, 7, 6, 5, 4, 3, 2])
  expect(scores[0]).toMatchObject({ correct: 10, minutes: 10 })
  expect(scores[1]).toMatchObject({ correct: 0, minutes: 2 })
})

it('filters malformed, duplicated or oversized data and drops unknown fields', () => {
  const row = { startedAt: 100, minutes: 5, correct: 5, total: 10 }
  const rows = [null, 1, {}, { ...row, correct: 11 }, { ...row, minutes: 3 },
    { ...row, startedAt: 9e15 }, { ...row, total: 0 }, { ...row, correct: '1' },
    { ...row, answers: ['unexpected'] }, row]
  expect(readScores(memory(JSON.stringify(rows)))).toEqual([row])
  for (const raw of ['{', 'null', '{}', ' '.repeat(4096) + JSON.stringify([row])]) {
    expect(readScores(memory(raw))).toEqual([])
  }
})
