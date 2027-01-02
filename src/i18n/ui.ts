import pl from '../../locales/pl/ui.json'

export type Labels = typeof pl
export const languages = ['pl', 'en', 'de', 'fr'] as const
export type Language = typeof languages[number]
export const initialLocale = { lang: 'pl' as Language, labels: pl }

const loaders = {
  en: () => import('../../locales/en/ui.json'),
  de: () => import('../../locales/de/ui.json'),
  fr: () => import('../../locales/fr/ui.json'),
}

export async function loadLocale(lang: Language): Promise<typeof initialLocale> {
  if (lang === 'pl') return initialLocale
  try {
    return { lang, labels: (await loaders[lang]()).default }
  } catch {
    // A cached page may still reference a chunk from an older deployment.
    if (lang !== 'en') return loadLocale('en')
    return initialLocale
  }
}
