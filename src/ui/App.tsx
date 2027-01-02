import { Activity, lazy, Suspense } from 'react'
import { DrawingEditor } from './DrawingEditor'
import { VisualIdentifier } from './VisualIdentifier'
import { useEffect, useRef, useState } from 'react'
import { SymbolSearch } from './SymbolSearch'
import { describeFields, sourcesForVersion } from './fieldDescriptions'
import { copyPng } from '../export/clipboard'
import { prepareSymbol, downloadSymbol, type PreparedSymbol } from '../export/exportSymbol'
import { textKeys, type SymbolText, type RenderMode } from '../render/milsymbolRenderer'
import { safeParseSidc, type SidcFields, type SidcParseResult } from '../core/sidcParser'
import { changeField, choices, editable } from '../core/sidcBuilder'
import { parseSymbolHash, symbolHash, textLimit } from '../core/symbolUrl'
import master from '../data/symbols-master.json'
import { initialLocale, languages, loadLocale, type Labels, type Language } from '../i18n/ui'

const SymbolQuiz = lazy(() => import('./SymbolQuiz'))
const SidcConverter = lazy(() => import('./SidcConverter'))
const MapCanvas = lazy(() => import('../sztab/MapCanvas'))
const defaultCode = '10031000141211020000'

export function App() {
  const [{ lang, labels: t }, setLocale] = useState(initialLocale)
  const [quizLoaded, setQuizLoaded] = useState(false)
  const [convert, setConvert] = useState(false)
  const [workspace, setWorkspace] = useState<boolean>()
  const request = useRef(0)
  async function setLang(key: Language) {
    const id = ++request.current
    const locale = await loadLocale(key)
    if (id === request.current) setLocale(locale)
  }

  const [initial, setInitial] = useState(() => parseSymbolHash(globalThis.location?.hash ?? ''))
  const [code, setCode] = useState(initial?.sidc ?? defaultCode)
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    const restore = () => {
      const next = parseSymbolHash(window.location.hash)
      setInitial(next)
      setCode(next?.sidc ?? defaultCode)
      // Only reset point-specific fields. The sketch is independent of the URL.
      setRevision(value => value + 1)
    }
    window.addEventListener('hashchange', restore)
    return () => window.removeEventListener('hashchange', restore)
  }, [])
  useEffect(() => {
    document.title = t.brand
    document.documentElement.lang = lang
  }, [lang, t])

  const result = safeParseSidc(code)

  return <main className={workspace ? "flex h-dvh flex-col overflow-hidden" : "min-h-screen bg-slate-100 text-slate-900"}>
    <header className="bg-[#102538] text-white">
      <div className="flex flex-wrap items-center gap-1 px-3 py-2">
        <strong className="mr-auto hidden sm:block">{t.brand}</strong>
        {[false, true].map(active =>
          <button key={String(active)} aria-pressed={!!workspace === active} onClick={() => { if (active || workspace) setWorkspace(active) }}
            className="rounded px-2 py-2 font-semibold aria-pressed:bg-teal-800">
            {active ? t.map.title : t.map.decoder}
          </button>)}
        {languages.map(key =>
          <button key={key} aria-pressed={lang === key} onClick={() => setLang(key)}
            className="rounded px-1 py-2 text-sm sm:px-3 aria-pressed:bg-teal-300 aria-pressed:text-slate-950">
            {key.toUpperCase()}
          </button>)}
      </div>
    </header>
    {workspace !== undefined && <div hidden={!workspace} className="min-h-0 flex-1">
      <Suspense fallback={t.drawing.busy}>
        <MapCanvas active={workspace} lang={lang} labels={t} code={code} />
      </Suspense>
    </div>}
    <Activity mode={workspace ? 'hidden' : 'visible'}>
      <section className="mx-auto max-w-4xl p-5">
        <h1 className="my-6 text-3xl font-semibold">{t.title}</h1>
        <SymbolSearch lang={lang} labels={t} code={code} defaultCode={defaultCode} onCode={setCode} />
        <VisualIdentifier lang={lang} labels={t} defaultCode={defaultCode} onCode={setCode} />
        <details className="mb-4 rounded-lg bg-white p-4 print:hidden"
          onToggle={event => { if (event.currentTarget.open) setQuizLoaded(true) }}>
          <summary className="cursor-pointer font-semibold text-teal-800">{t.quiz.title}</summary>
          {quizLoaded && <Suspense fallback={t.quiz.loading}>
            <SymbolQuiz defaultCode={defaultCode} lang={lang} labels={t} />
          </Suspense>}
        </details>
        <DrawingEditor lang={lang} labels={t.drawing} />
        <details className="mb-4 rounded-lg bg-white p-4 print:hidden"
          onToggle={event => setConvert(event.currentTarget.open)}>
          <summary className="cursor-pointer font-semibold text-teal-800">{t.converter.title}</summary>
          {convert && <Suspense fallback={t.converter.loading}>
            <SidcConverter labels={t} code={code} onCode={setCode} />
          </Suspense>}
        </details>
        <label className="text-sm font-semibold">{t.label}
          <input value={code} onChange={event => setCode(event.target.value)}
            aria-invalid={!result.ok} autoComplete="off" inputMode="numeric"
            className="mt-2 block w-full rounded-lg border border-slate-300 bg-white p-3 font-mono text-lg tracking-wide focus:outline-teal-600 sm:text-2xl" />
        </label>
        <Decoder labels={t} key={revision} code={code} result={result} lang={lang} onCode={setCode} initialText={initial?.text} />
      </section>
    </Activity>
  </main>
}

export function Decoder({ labels: t, code, result, lang, onCode, initialText }: {
  initialText?: SymbolText
  onCode?: (code: string) => void
  code: string
  result: SidcParseResult
  lang: Language
  labels: Labels
}) {
  const [text, setText] = useState<SymbolText>(initialText ?? {})
  const [preferred, setPreferred] = useState('')
  const [mode, setMode] = useState<RenderMode>('color')
  if (!result.ok) return <p role="alert" className="mt-3 text-red-800">{t.hint}</p>

  const fields = result.data
  const sources = sourcesForVersion(fields.version)
  const standards = [...sources.keys()].sort()
  const standard = sources.has(preferred) ? preferred : standards.length === 1 ? standards[0] : ''
  const canEdit = sources.get(standard) === master
  const previewText = canEdit ? text : {}
  const symbols = {
    color: prepareSymbol(code, 'color', previewText),
    monochrome: prepareSymbol(code, 'monochrome', previewText),
  }
  const active = symbols[mode]
  const canShare = canEdit && Boolean(symbols.color)
  const descriptions = describeFields(fields, lang, standard, sources)
  const hash = symbolHash(code, text)
  const modes = ['color', 'monochrome'] as const
  return <div className="mt-6 grid items-start gap-4 md:grid-cols-[15rem_1fr]">
    <section className="rounded-lg bg-white p-4 md:sticky md:top-4 print:static">
      {standards.length > 1 && <label className="mb-4 block text-sm">{t.source}
        <select className="block w-full rounded border p-2" value={standard}
          onChange={event => setPreferred(event.target.value)}>
          <option value="">{t.selectStandard}</option>
          {standards.map(name => <option key={name} value={name}>{name}</option>)}
        </select>
      </label>}
      <h2 className="font-semibold">{t.preview}</h2>
      <div className="my-3 flex flex-wrap gap-2 print:hidden">
        {modes.map(key =>
          <button key={key} aria-pressed={mode === key} onClick={() => setMode(key)}
            className="rounded border px-2 py-1 text-sm aria-pressed:bg-teal-800 aria-pressed:text-white">
            {t[key]}
          </button>)}
      </div>
      {modes.map(key => {
        const svg = symbols[key]?.svg
        const print = key === 'monochrome' ? 'print:block' : 'print:hidden'
        return <div key={key} className={`${mode === key ? 'block' : 'hidden'} ${print}`}>
          {svg ? <img className="mx-auto h-36 w-full object-contain" alt={t.preview + ' · ' + t[key]}
            src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)} />
            : <p role="status">{t.unavailable}</p>}
        </div>
      })}
      {active && <ExportButtons key={active.svg} symbol={active} labels={t} />}
      {canShare && <CopyLink key={hash} hash={hash} labels={t} />}
    </section>
    <div className="grid min-w-0 gap-4">
      {canEdit && onCode && <Builder labels={t} fields={fields} standard={standard} lang={lang}
        onCode={onCode} text={text} setText={setText} />}
      <dl className="grid gap-3 sm:grid-cols-2">
      {(Object.keys(fields) as (keyof SidcFields)[]).map(key => {
        const description = descriptions[key]
        const translation = description?.translation
        const entry = translation?.entry
        return <div className="break-inside-avoid rounded-lg bg-white p-4" key={key}>
          <dt className="text-sm text-slate-600">{t.fields[key]}</dt>
          <dd className="mt-1 font-mono text-xl font-bold text-teal-800">{fields[key]}</dd>
          <dd className="mt-1 text-sm">
            {description?.source ? <>
              <span className="block text-xs text-slate-500">{t.source} · {standard}</span>
              <span lang="en">{description.source}</span>
            </> : t.unknown}
          </dd>
          {translation && entry && <dd className="mt-2 border-t border-slate-200 pt-2 text-sm">
            <span className="block text-xs text-slate-600">
              {translation.language === 'pl' ? t.dictionaryPL : t.dictionaryEN}
            </span>
            <strong lang={translation.language}>{entry.name}{entry.short && ' (' + entry.short + ')'}</strong>
            {entry.tags.length > 0 && <p>{t.synonyms} · <span lang={translation.language}>{entry.tags.join(', ')}</span></p>}
          </dd>}
        </div>
      })}
      </dl>
    </div>
  </div>
}

function Builder({ labels: t, fields, standard, lang, onCode, text, setText }: {
  fields: SidcFields
  standard: string
  lang: Language
  labels: Labels
  onCode: (code: string) => void
  text: SymbolText
  setText: (text: SymbolText) => void
}) {
  return <details className="rounded-lg bg-white p-4 print:hidden">
    <summary className="cursor-pointer font-semibold text-teal-800">{t.builder} · {standard}</summary>
    <p className="my-3 text-sm text-slate-600">{t.builderHint}</p>
    <div className="grid gap-3 sm:grid-cols-2">
      {editable.map(key => {
        const options = choices(fields, key)
        const values = new Map(Object.entries(options))
        if (['entityType', 'entitySubtype', 'modifier1', 'modifier2'].includes(key)
          && !values.has('00')) values.set('00', t.none)
        if (!values.has(fields[key])) values.set(fields[key], t.unknown)
        return <label key={key} className="min-w-0 text-sm">{t.fields[key]}
          <select className="mt-1 block w-full rounded border p-2" value={fields[key]}
            disabled={values.size === 1}
            onChange={event => onCode(changeField(fields, key, event.target.value))}>
            {[...values.keys()].sort().map(value =>
              <option key={value} value={value} lang={Object.hasOwn(options, value) ? 'en' : lang}>
                {value} · {values.get(value)}
              </option>)}
          </select>
        </label>
      })}
    </div>
    <p className="my-3 text-sm text-slate-600">{t.textHint}</p>
    <div className="grid gap-3 sm:grid-cols-2">
      {textKeys.map(key => <label key={key} className="text-sm">{t[key]}
        <input maxLength={textLimit} autoComplete="off" className="mt-1 block w-full rounded border p-2"
          value={text[key] ?? ''} onChange={event => setText({ ...text, [key]: event.target.value })} />
      </label>)}
    </div>
  </details>
}

function ExportButtons({ symbol, labels: t }: {
  symbol: PreparedSymbol
  labels: Labels
}) {
  const [copy, setCopy] = useState<'pending' | 'pngCopied' | 'pngFailed'>()
  const [failed, setFailed] = useState(false)
  return <div className="mt-3 flex flex-wrap gap-2 text-sm print:hidden">
    {(['svg', 'png'] as const).map(format =>
      <button key={format} type="button" className="rounded border border-teal-800 px-2 py-1 text-teal-800"
        onClick={() => {
          setFailed(false)
          downloadSymbol(symbol, format).catch(() => setFailed(true))
        }}>
        {format === 'svg' ? t.exportSvg : t.exportPng}
      </button>)}
    <button type="button" disabled={copy === 'pending'} className="rounded border border-teal-800 px-2 py-1 text-teal-800 disabled:opacity-40"
      onClick={() => {
        setCopy('pending')
        copyPng(symbol.svg).then(() => setCopy('pngCopied'), () => setCopy('pngFailed'))
      }}>{t.copyPng}</button>
    {copy && copy !== 'pending' && <p role={copy === 'pngFailed' ? 'alert' : 'status'}>{t[copy]}</p>}
    {failed && <p role="alert">{t.exportFailed}</p>}
  </div>
}

function CopyLink({ hash, labels: t }: { hash: string, labels: Labels }) {
  const [status, setStatus] = useState<'copied' | 'copyFailed'>()
  async function copy() {
    try {
      await navigator.clipboard.writeText(location.origin + location.pathname + hash)
      setStatus('copied')
    } catch {
      setStatus('copyFailed')
    }
  }
  return <div className="mt-3 text-sm print:hidden">
    <button type="button" className="rounded bg-teal-800 px-3 py-2 text-white" onClick={copy}>
      {t.copyLink}
    </button>
    <p role="status">{status && t[status]}</p>
  </div>
}
