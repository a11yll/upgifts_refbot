import i18next from 'i18next';
import { translations } from './translations';
export async function initializeI18n() {
    await i18next.init({
        lng: 'ru',
        fallbackLng: 'ru',
        resources: translations,
        interpolation: {
            escapeValue: false
        }
    });
}
export function getTranslation(lang, key, params) {
    return i18next.t(key, { lng: lang, ...params });
}
//# sourceMappingURL=index.js.map