import type { SidcFields } from '../core/sidcParser'
import db from '../data/symbols-master.json'
import { lookupSymbol } from '../i18n/loader'

type Labels = Record<string, string>
type Description = { source?: string, translation?: ReturnType<typeof lookupSymbol> }

export const standard = db.meta.standards[0]

export function describeFields(f: SidcFields, locale: string): Partial<Record<keyof SidcFields, Description>> {
  if (!Object.hasOwn(db.versions, f.version)) return {}

  const label = (table: Labels, code: string) => ({ source: table[code] })
  function describe(section: 'entities' | 'modifiers1' | 'modifiers2', code: string): Description {
    const sets: Record<string, Labels> = db[section]
    const source = sets[f.symbolSet]?.[code]
    return source ? {
      source,
      translation: lookupSymbol(locale, standard, f.version, f.symbolSet, section, code),
    } : {}
  }

  const type = f.entity + f.entityType
  const subtype = describe('entities', type + f.entitySubtype)
  const special: Record<string, Labels> = db.specialSubtypes
  subtype.source ??= special[f.symbolSet]?.[f.entitySubtype]

  return {
    version: label(db.versions, f.version),
    context: label(db.contexts, f.context),
    standardIdentity: label(db.identities, f.standardIdentity),
    symbolSet: label(db.symbolSets, f.symbolSet),
    status: label(db.statuses, f.status),
    hqTaskForceDummy: label(db.hqTaskForceDummy, f.hqTaskForceDummy),
    amplifier: label(db.amplifiers, f.amplifier),
    entity: describe('entities', f.entity),
    entityType: describe('entities', type),
    entitySubtype: subtype,
    modifier1: describe('modifiers1', f.modifier1),
    modifier2: describe('modifiers2', f.modifier2),
  }
}
