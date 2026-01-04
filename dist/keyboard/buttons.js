/**
 * Главная клавиатура бота
 */
export function mainKeyboard(language = 'ru') {
    const referralButtonText = language === 'ru' ? 'Реферальное меню' : 'Referral Menu';
    const switchLanguageText = language === 'ru' ? 'Сменить язык 🌐' : 'Change Language 🌐';
    return {
        keyboard: [
            [{ text: referralButtonText }],
            [{ text: switchLanguageText }]
        ],
        resize_keyboard: true
    };
}
/**
 * Клавиатура раздела "Рефералы"
 */
export function getReferralKeyboard(language = 'ru') {
    const myReferralsText = language === 'ru' ? 'Мои рефералы' : 'My Referrals';
    const referralLinkText = language === 'ru' ? 'Реферальная ссылка' : 'Referral Link';
    const backText = language === 'ru' ? 'Назад' : 'Back';
    return {
        keyboard: [
            [{ text: myReferralsText }],
            [{ text: referralLinkText }],
            [{ text: backText }]
        ],
        resize_keyboard: true
    };
}
/**
 * Кнопка "Назад"
 */
export function backButton(language = 'ru') {
    const backText = language === 'ru' ? 'Назад' : 'Back';
    return {
        keyboard: [
            [{ text: backText }]
        ],
        resize_keyboard: true
    };
}
//# sourceMappingURL=buttons.js.map