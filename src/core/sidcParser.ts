function splitFields(code: string) {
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

export type SidcFields = ReturnType<typeof splitFields>

export type SidcParseResult =
  | { ok: true, data: SidcFields }
  | { ok: false, error: 'SIDC_TYPE' | 'SIDC_LENGTH' | 'SIDC_CHARACTERS' }

/** Structural validation only. See docs/SIDC_REFERENCE.md, positions 1–20. */
export function safeParseSidc(code: unknown): SidcParseResult {
  if (typeof code !== 'string') return { ok: false, error: 'SIDC_TYPE' }
  if (code.length !== 20) return { ok: false, error: 'SIDC_LENGTH' }
  if (/[^0-9]/.test(code)) return { ok: false, error: 'SIDC_CHARACTERS' }
  return { ok: true, data: splitFields(code) }
}

export function parseSidc(code: string): SidcFields {
  const result = safeParseSidc(code)
  if (result.ok) return result.data

  switch (result.error) {
    case 'SIDC_TYPE': throw new TypeError(result.error)
    case 'SIDC_LENGTH': throw new RangeError(result.error)
    case 'SIDC_CHARACTERS': throw new SyntaxError(result.error)
  }
}
