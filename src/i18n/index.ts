import i18next from 'i18next';
import { translations } from './translations';

export async function initializeI18n(): Promise<void> {
  await i18next.init({
    lng: 'ru',
    fallbackLng: 'ru',
    resources: translations,
    interpolation: {
      escapeValue: false
    }
  });
}

export function getTranslation(
  lang: string, 
  key: string, 
  params?: Record<string, any>
): string {
  return i18next.t(key, { lng: lang, ...params });
} 