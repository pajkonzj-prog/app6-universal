import { startRound, type Card, type Question } from './quiz'

export const limits = [2, 5, 10] as const
export type Minutes = typeof limits[number]
export type Exam = {
  questions: Question[]
  answers: Card[]
  index: number
  startedAt: number
  minutes: Minutes
  deadline: number
  end?: 'timeout' | 'submitted'
}

export function startExam(deck: Card[], minutes: Minutes, now: number): Exam {
  const { questions } = startRound(deck)
  return { questions, answers: [], index: 0, startedAt: now, minutes, deadline: now + minutes * 60_000 }
}

export type ExamAction = { type: 'pick', sidc: string } | { type: 'tick' | 'next' | 'submit' }

// A throttled background tab can deliver a click before the next timer tick.
export function updateExam(exam: Exam, action: ExamAction, now: number): Exam {
  if (exam.end) return exam
  if (now >= exam.deadline) return { ...exam, end: 'timeout' }
  const { questions, index, answers } = exam
  if (action.type === 'submit') return { ...exam, end: 'submitted' }
  if (action.type === 'pick') {
    const card = questions[index]?.options.find(option => option.sidc === action.sidc)
    if (card) return { ...exam, answers: [...answers.slice(0, index), card] }
  }
  if (action.type === 'next' && answers[index] && index + 1 < questions.length) {
    return { ...exam, index: index + 1 }
  }
  return exam
}

export function examResult({ questions, answers }: Exam) {
  const errors = questions.flatMap(({ target }, index) => {
    const picked = answers[index]
    return picked?.sidc === target.sidc ? [] : [{ index, target, picked }]
  })
  const total = questions.length
  const correct = total - errors.length
  const percent = total ? Math.round(correct * 100 / total) : 0
  return { correct, total, percent, errors, unanswered: total - answers.length }
}

export const examMode = (index: number) => index % 2 ? 'chooseSymbol' : 'chooseName'

// A retry shuffles the targets, so use the position in the original exam.
export function practiceMode(exam: Exam | undefined, target: Card | undefined) {
  if (!exam?.end || !target) return
  const index = exam.questions.findIndex(question => question.target.sidc === target.sidc)
  if (index >= 0) return examMode(index)
}
