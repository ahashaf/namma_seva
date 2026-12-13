import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from '../locales/en.json'
import ta from '../locales/ta.json'
import tanglish from '../locales/tanglish.json'

/**
 * The workspace store is persisted under this key. Reading the saved language
 * here means the first render already uses the user's choice, with no flash of
 * English before `AppEffects` runs.
 */
const STORAGE_KEY = 'namma-seva-workspace-v1'

function initialLanguage(): 'en' | 'ta' | 'tanglish' {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return 'en'
    const language = (JSON.parse(raw) as { state?: { language?: string } })?.state?.language
    return language === 'ta' || language === 'tanglish' || language === 'en' ? language : 'en'
  } catch {
    return 'en'
  }
}

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    ta: { translation: ta },
    tanglish: { translation: tanglish },
  },
  lng: initialLanguage(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnNull: false,
})

export default i18n
