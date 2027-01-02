// JMSML set 25. Only single-path entries tested with the web renderer.
export const catalog = {
  line: ['1101', '1102', '1403', '1407', '1409', '1410', '1414', '1416'],
  area: ['1201', '1202', '1502', '1506', '1507', '1508', '1509'],
} as const

export type Kind = keyof typeof catalog
export type DrawingCode = typeof catalog[Kind][number]

export function supports<K extends Kind>(kind: K, code: unknown): code is typeof catalog[K][number] {
  return typeof code === 'string' && catalog[kind].some(value => value === code)
}
