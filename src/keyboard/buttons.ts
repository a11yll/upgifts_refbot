import { Markup } from 'telegraf';

/**
 * Главная клавиатура бота
 */
export function mainKeyboard(language: string = 'ru') {
  const referralButtonText = language === 'ru' ? 'Referal menu' : 'Referral Menu';
  const switchLanguageText = language === 'ru' ? 'Сменить язык 🌐' : 'Change Language 🌐';
  
  return Markup.keyboard([
    [referralButtonText],
    [switchLanguageText]
  ]).resize();
}

export function getReferralKeyboard(language: string = 'ru') {
  const myReferralsText = language === 'ru' ? 'Мои рефералы' : 'My Referrals';
  const myEarningsText = language === 'ru' ? 'Мой заработок' : 'My Earnings';
  const referralLinkText = language === 'ru' ? 'Реферальная ссылка' : 'Referral Link';
  const backText = language === 'ru' ? 'Назад' : 'Back';
  
  return Markup.keyboard([
    [{ text: myReferralsText }],
    [{ text: myEarningsText }],
    [{ text: referralLinkText }],
    [{ text: backText }]
  ]).resize();
}

export function backButton(language: string = 'ru') {
  const backText = language === 'ru' ? 'Назад' : 'Back';
  
  return Markup.keyboard([
    [{ text: backText }]
  ]).resize();
} 