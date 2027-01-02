export type Card = { sidc: string, svg: string, pl: string, en: string }
export type Question = { target: Card, options: Card[] }
type Round = { questions: Question[], index: number, picked?: string, missed: Card[] }

function shuffle<T>(values: T[]) {
  const result = values.slice()
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const previous = result[i]
    result[i] = result[j]
    result[j] = previous
  }
  return result
}

export const roundSize = 10

// Retry only missed targets, but keep the entire deck available as alternatives.
export function startRound(deck: Card[], targets = deck): Round {
  const questions = deck.length < 4 ? [] : shuffle(targets).slice(0, roundSize).map(target => {
    const other = shuffle(deck.filter(card => card.sidc !== target.sidc)).slice(0, 3)
    return { target, options: shuffle([target, ...other]) }
  })
  return { questions, index: 0, missed: [] }
}

export function answer(round: Round, picked: string): Round {
  const question = round.questions[round.index]
  if (round.picked || !question?.options.some(card => card.sidc === picked)) return round
  const missed = picked === question.target.sidc ? round.missed : [...round.missed, question.target]
  return { ...round, picked, missed }
}

export function advance(round: Round): Round {
  if (!round.picked || round.index + 1 >= round.questions.length) return round
  return { ...round, picked: undefined, index: round.index + 1 }
}
