/** Structural validation only. See docs/SIDC_REFERENCE.md, positions 1–20. */
export function parseSidc(code: string) {
  if (typeof code !== 'string') throw new TypeError('SIDC_TYPE')
  if (code.length !== 20) throw new RangeError('SIDC_LENGTH')
  if (/[^0-9]/.test(code)) throw new SyntaxError('SIDC_CHARACTERS')

  return {
    version: code.slice(0, 2),
    context: code.slice(2, 3),
    standardIdentity: code.slice(3, 4),
    symbolSet: code.slice(4, 6),
    status: code.slice(6, 7),
    hqTaskForceDummy: code.slice(7, 8),
    amplifier: code.slice(8, 10),
    entity: code.slice(10, 12),
    entityType: code.slice(12, 14),
    entitySubtype: code.slice(14, 16),
    modifier1: code.slice(16, 18),
    modifier2: code.slice(18, 20),
  }
}

export type SidcFields = ReturnType<typeof parseSidc>
