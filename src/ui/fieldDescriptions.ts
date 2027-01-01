import type { SidcFields } from '../core/sidcParser'
import master from '../data/symbols-master.json'
import { lookupSymbol } from '../i18n/loader'

type Labels = Record<string, string>
type Description = { source?: string, translation?: ReturnType<typeof lookupSymbol> }

type Catalog = {
  meta: { standards: string[] }
  versions: Labels
  contexts: Labels
  identities: Labels
  symbolSets: Labels
  statuses: Labels
  hqTaskForceDummy: Labels
  amplifiers: Labels
  entities: Record<string, Labels>
  modifiers1: Record<string, Labels>
  modifiers2: Record<string, Labels>
  specialSubtypes: Record<string, Labels>
}

// Only register sources whose tables apply to all standards in their metadata.
export function sourcesForVersion(version: string, catalogs: Catalog[] = [master]) {
  const sources = new Map<string, Catalog>()
  const ambiguous = new Set<string>()
  for (const catalog of catalogs) {
    if (!Object.hasOwn(catalog.versions, version)) continue
    for (const standard of new Set(catalog.meta.standards)) {
      if (sources.has(standard)) ambiguous.add(standard)
      sources.set(standard, catalog)
    }
  }
  for (const standard of ambiguous) sources.delete(standard)
  return sources
}

export function describeFields(f: SidcFields, locale: string, standard: string,
  sources = sourcesForVersion(f.version)): Partial<Record<keyof SidcFields, Description>> {
  const db = sources.get(standard)
  if (!db || !Object.hasOwn(db.versions, f.version)) return {}

  const label = (table: Labels, code: string) => ({ source: table[code] })
  const describe = (section: 'entities' | 'modifiers1' | 'modifiers2', code: string): Description => {
    const source = db[section][f.symbolSet]?.[code]
    return source ? {
      source,
      translation: lookupSymbol(locale, standard, f.version, f.symbolSet, section, code),
    } : {}
  }

  const type = f.entity + f.entityType
  const subtype = describe('entities', type + f.entitySubtype)
  subtype.source ??= db.specialSubtypes[f.symbolSet]?.[f.entitySubtype]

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
