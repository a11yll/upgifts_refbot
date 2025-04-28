import { ReplyKeyboardMarkup } from "telegraf/types";

/**
 * Главная клавиатура бота
 */
export function mainKeyboard(language: string = 'ru'): ReplyKeyboardMarkup {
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
export function getReferralKeyboard(language: string = 'ru'): ReplyKeyboardMarkup {
  const myReferralsText = language === 'ru' ? 'Мои рефералы' : 'My Referrals';
  const referralLinkText = language === 'ru' ? 'Реферальная ссылка' : 'Referral Link';
  const referralHistoryText = language === 'ru' ? 'История вознаграждений' : 'Rewards History';
  const backText = language === 'ru' ? 'Назад' : 'Back';
  
  return {
    keyboard: [
      [{ text: myReferralsText }],
      [{ text: referralHistoryText }],
      [{ text: referralLinkText }],
      [{ text: backText }]
    ],
    resize_keyboard: true
  };
}

/**
 * Кнопка "Назад"
 */
export function backButton(language: string = 'ru'): ReplyKeyboardMarkup {
  const backText = language === 'ru' ? 'Назад' : 'Back';
  
  return {
    keyboard: [
      [{ text: backText }]
    ],
    resize_keyboard: true
  };
} 