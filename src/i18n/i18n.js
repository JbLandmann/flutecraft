import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { KEYS, readText } from '../storage/storage'
import en from './locales/en.json'
import fr from './locales/fr.json'

const savedLanguage = readText(KEYS.language) || 'fr'

i18n
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      fr: { translation: fr }
    },
    lng: savedLanguage,
    fallbackLng: 'fr',
    interpolation: {
      escapeValue: false
    }
  })

export default i18n
