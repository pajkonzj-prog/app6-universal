import { useState } from 'react'
import { convertSidc } from '../core/sidcConverter'
import type { Labels } from '../i18n/ui'

const button = 'rounded border border-teal-700 px-3 py-2 text-sm font-semibold text-teal-900'

export default function SidcConverter({ code, labels, onCode }: {
  code: string
  labels: Labels
  onCode: (code: string) => void
}) {
  const t = labels.converter
  const [draft, setDraft] = useState<string>()
  const value = draft ?? code
  const result = convertSidc(value)
  return <div className="mt-3 grid gap-3 text-sm">
    <p className="text-slate-600">{t.scope}</p>
    <div className="flex flex-wrap items-end gap-2">
      <label className="min-w-0 flex-auto font-semibold">{t.input}
        <input value={value} onChange={event => setDraft(event.target.value)}
          autoComplete="off" spellCheck={false} autoCapitalize="characters"
          aria-invalid={!!value && 'error' in result}
          className="mt-1 block w-full rounded border border-slate-300 p-2 font-mono text-base" />
      </label>
      <button type="button" className={button} onClick={() => setDraft(undefined)}>{t.current}</button>
    </div>
    <div aria-live="polite">
      {'error' in result
        ? value && <p className="text-red-800">{t[result.error]}</p>
        : <div className="flex flex-wrap items-center gap-2 rounded bg-teal-50 p-3">
          <div className="mr-auto min-w-0">{t[result.target]}
            <output className="block break-all font-mono text-lg font-bold text-teal-900">{result.code}</output>
          </div>
          <CopyCode key={result.code} code={result.code} labels={labels} />
          {result.target === 'd' && <button type="button" className={button}
            onClick={() => onCode(result.code)}>{t.apply}</button>}
        </div>}
    </div>
  </div>
}

function CopyCode({ code, labels }: { code: string, labels: Labels }) {
  const [message, setMessage] = useState<'copied' | 'copyFailed'>()
  return <button type="button" className={button} onClick={async () => {
    try {
      await navigator.clipboard.writeText(code)
      setMessage('copied')
    } catch {
      setMessage('copyFailed')
    }
  }}>{message ? labels.converter[message] : labels.converter.copy}</button>
}
