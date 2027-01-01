import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const [directory, configFile, mode, ...extra] = process.argv.slice(2)
if (!directory || !configFile || extra.length || (mode && mode !== '--validate')) {
  throw Error('Usage: node scripts/parse-jmsml.mjs <JMSML checkout> <config.json> [--validate]')
}
const config = JSON.parse(readFileSync(configFile, 'utf8'))
assert.deepEqual(config, { standards: ['MIL-STD-2525D'] }, 'Unsupported standards')
const cwd = resolve(directory)
const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
assert.equal(git('rev-parse', '--show-prefix'), '', 'Expected JMSML repository root')
assert.equal(git('status', '--porcelain', '--', 'instance', 'schema'), '', 'Dirty JMSML input')
const sha = git('rev-parse', 'HEAD')
const date = new Date(git('show', '-s', '--format=%cI', sha)).toISOString()
assert.match(sha, /^[a-f0-9]{40}$/)
const helper = fileURLToPath(new URL('./jmsml_xml.py', import.meta.url))
const data = JSON.parse(execFileSync(process.env.PYTHON || 'python3', [helper, cwd], {
  encoding: 'utf8', maxBuffer: 16 * 1024 * 1024,
}))
const meta = {
  source: 'https://github.com/Esri/joint-military-symbology-xml',
  sha, date, standards: config.standards, coverage: {
    "APP-6(D)": "claimed in dev README, not separately verified in XML",
    "APP-6(E)": "no dedicated dataset",
    "MIL-STD-2525E": "no dedicated dataset"
  },
  license: 'Apache-2.0', attribution: 'Copyright 2014 Esri. XML converted to JSON.',
}

// Minimum counts from the reviewed dev snapshot. Require review for data loss.
function check(table, pattern, minimum, name) {
  assert(Object.keys(table).length >= minimum, 'Incomplete JMSML table: ' + name)
  for (const [key, label] of Object.entries(table)) {
    assert.match(key, pattern, name)
    assert(typeof label === 'string' && label.trim(), name + '/' + key)
  }
}
function validate(db) {
  assert.deepEqual(db.meta, meta)
  const pair = /^[0-9]{2}$/
  for (const [name, min] of Object.entries({
    versions: 1, contexts: 4, identities: 8, statuses: 7,
    hqTaskForceDummy: 9, amplifiers: 35, symbolSets: 24,
  })) {
    check(db[name], ['versions','amplifiers','symbolSets'].includes(name) ? pair : /^[0-9]$/, min, name)
  }
  for (const [name, min] of Object.entries({
    entities: 2083, modifiers1: 479, modifiers2: 149, specialSubtypes: 4,
  })) {
    const entities = name === 'entities'
    assert.deepEqual(Object.keys(db[name]).sort(), Object.keys(db.symbolSets).sort())
    let count = 0
    for (const [set, values] of Object.entries(db[name])) {
      check(values, entities ? /^(?:[0-9]{2}){1,3}$/ : pair, entities ? 1 : 0, name + '/' + set)
      for (const key of Object.keys(values)) {
        if (entities && key.length > 2) assert(Object.hasOwn(values, key.slice(0, -2)))
        count++
      }
    }
    assert(count >= min, 'Incomplete JMSML data: ' + name)
  }
}

const expected = { meta, ...data }
validate(expected)
const output = fileURLToPath(new URL('../src/data/symbols-master.json', import.meta.url))
if (mode === '--validate') {
  const db = JSON.parse(readFileSync(output, 'utf8'))
  validate(db)
  assert.deepEqual(db, expected, 'Dictionary does not match JMSML checkout')
} else {
  mkdirSync(dirname(output), { recursive: true })
  const tmp = output + '.' + process.pid + '.tmp'
  try {
    writeFileSync(tmp, JSON.stringify(expected, null, 2) + '\n', { flag: 'wx' })
    renameSync(tmp, output)
  } finally {
    rmSync(tmp, { force: true })
  }
}
console.log(sha, mode || 'generated', output)
