import { useEffect, useState } from 'react'
import { parseSidc, type SidcFields } from '../core/sidcParser'
import pl from '../../locales/pl/ui.json'
import en from '../../locales/en/ui.json'

const languages = { pl, en }

export function App() {
  const [lang, setLang] = useState<'pl' | 'en'>('pl')
  const [code, setCode] = useState('10031000141211020000')
  const t = languages[lang]
  useEffect(() => {
    document.title = t.brand
    document.documentElement.lang = lang
  }, [lang, t])

  let fields: SidcFields | undefined
  try {
    fields = parseSidc(code)
  } catch (error) {
    if (!(error instanceof RangeError || error instanceof SyntaxError)) throw error
  }

  return <main className="min-h-screen bg-slate-100 text-slate-900">
    <header className="bg-[#102538] text-white">
      <div className="mx-auto flex max-w-4xl items-center gap-2 p-5">
        <strong className="mr-auto">{t.brand}</strong>
        {(['pl', 'en'] as const).map(key =>
          <button key={key} aria-pressed={lang === key} onClick={() => setLang(key)}
            className="rounded px-3 py-2 aria-pressed:bg-teal-300 aria-pressed:text-slate-950">
            {key.toUpperCase()}
          </button>)}
      </div>
    </header>
    <section className="mx-auto max-w-4xl p-5">
      <h1 className="my-6 text-3xl font-semibold">{t.title}</h1>
      <label className="text-sm font-semibold">{t.label}
        <input value={code} onChange={event => setCode(event.target.value)}
          aria-invalid={!fields} autoComplete="off" inputMode="numeric"
          className="mt-2 block w-full rounded-lg border border-slate-300 bg-white p-3 font-mono text-lg tracking-wide focus:outline-teal-600 sm:text-2xl" />
      </label>
      {fields ? <dl className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3">
        {(Object.keys(fields) as (keyof SidcFields)[]).map(key =>
          <div className="rounded-lg bg-white p-4" key={key}>
            <dt className="text-sm text-slate-600">{t.fields[key]}</dt>
            <dd className="mt-1 font-mono text-xl font-bold text-teal-800">{fields[key]}</dd>
          </div>)}
      </dl> : <p role="alert" className="mt-3 text-red-800">{t.hint}</p>}
    </section>
  </main>
}
