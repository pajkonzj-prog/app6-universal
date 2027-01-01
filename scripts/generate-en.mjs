import { readFileSync, writeFileSync } from 'node:fs'
import { deepStrictEqual, ok } from 'node:assert/strict'
import db from '../src/data/symbols-master.json' with { type: 'json' }
import overrides from '../locales/en/overrides.json' with { type: 'json' }

const target = new URL('../locales/en/symbols.json', import.meta.url)
const { meta } = overrides
deepStrictEqual(db.meta.standards, [meta.standard])
deepStrictEqual(Object.keys(db.versions), [meta.sidcVersion])
ok(meta.language === 'en' && meta.schemaVersion === 1)
const sections = ['entities', 'modifiers1', 'modifiers2']
const ids = Object.keys(db.symbolSets)
ok(ids.length)
for (const section of sections) deepStrictEqual(Object.keys(db[section]).sort(), [...ids].sort())

for (const [id, set] of Object.entries(overrides.symbolSets)) {
  ok(ids.includes(id), id)
  for (const [section, entries] of Object.entries(set)) {
    ok(sections.includes(section), section)
    for (const code of Object.keys(entries)) {
      ok(Object.hasOwn(db[section][id], code), 'Orphan override ' + [id, section, code].join('/'))
    }
  }
}

const symbolSets = {}
for (const id of ids) {
  const set = symbolSets[id] = {}
  for (const section of sections) {
    const entries = set[section] = {}
    for (const [code, name] of Object.entries(db[section][id])) {
      ok(typeof name === 'string' && name.trim(), [id, section, code].join('/'))
      entries[code] = overrides.symbolSets[id]?.[section]?.[code] ?? { name, short: '', tags: [] }
    }
  }
}

const output = JSON.stringify({ meta: { ...meta, sourceSha: db.meta.sha }, symbolSets }, null, 2) + '\n'
if (process.argv[2] === '--check') {
  ok(readFileSync(target, 'utf8') === output, 'Stale EN dictionary. Run npm run generate:en')
} else {
  writeFileSync(target, output)
}
