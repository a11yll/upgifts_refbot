import { Telegraf, Context } from 'telegraf';
import { getUserReferrals } from '../db/connection.js';
import { mainKeyboard, backButton, getReferralKeyboard } from '../keyboard/buttons.js';

export function setupReferralHandlers(bot: Telegraf): void {
  // Обработчик кнопки "Referal menu"
  bot.hears(['Referal menu', 'Referral Menu'], async (ctx) => {
    const userId = ctx.from?.id;
    if (!userId) return;
    
    const referrals = await getUserReferrals(userId);
    
    await ctx.reply(
      ctx.i18n.t('referral_menu', { count: referrals.length }),
      {
        parse_mode: 'Markdown',
        reply_markup: getReferralKeyboard(ctx.i18n.language).reply_markup
      }
    );
  });
  // Обработка нажатия на кнопку "Мои рефералы/My Referrals"
  bot.hears([/^Мои рефералы$/, /^My Referrals$/], async (ctx) => {
    const userId = ctx.from?.id;
    if (!userId) return;
    
    const referrals = await getUserReferrals(userId);
    
    if (referrals.length === 0) {
      await ctx.reply(
        ctx.i18n.t('no_referrals'),
        { reply_markup: backButton(ctx.i18n.language).reply_markup }
      );
      return;
    }
    const referralsList = referrals.map((ref, index) => {
      return `${index + 1}. ${ref.first_name} ${ref.last_name || ''} ${ref.username ? `(@${ref.username})` : ''}`;
    }).join('\n');
    
    await ctx.reply(
      `${ctx.i18n.t('referrals_list')}\n\n${referralsList}`,
      { 
        parse_mode: 'Markdown',
        reply_markup: backButton(ctx.i18n.language).reply_markup
      }
    );
  });
//  
//   bot.hears([/^Мой заработок$/, /^My Earnings$/], async (ctx) => {
//     const userId = ctx.from?.id;
//     if (!userId) return;
    
//     const earnings = await getReferralEarnings(userId);
    
//     await ctx.reply(
//       ctx.i18n.t('earnings', { amount: earnings.toFixed(2) }),
//       { 
//         parse_mode: 'Markdown',
//         reply_markup: backButton(ctx.i18n.language).reply_markup
//       }
//     );
//   });
  // Обработка нажатия на кнопку "Реферальная ссылка/Referral Link"
  bot.hears([/^Реферальная ссылка$/, /^Referral Link$/], async (ctx) => {
    const userId = ctx.from?.id;
    if (!userId) return;
    
    const botInfo = await ctx.telegram.getMe();
    const botUsername = botInfo.username;
    const encryptedRefId = btoa(userId + '|' + Math.floor(Date.now() / 1000));
    await ctx.reply(
      ctx.i18n.t('your_link', { 
        link: `https://t.me/${botUsername}?startapp=ref_${encryptedRefId}`
      }),
      { 
        parse_mode: 'Markdown',
        reply_markup: backButton(ctx.i18n.language).reply_markup 
      }
    );
  });
  // Обработка нажатия на кнопку "Назад/Back"
  bot.hears([/^Назад$/, /^Back$/], async (ctx) => {
    await ctx.reply(
      ctx.i18n.t('main_menu'),
      { reply_markup: mainKeyboard(ctx.i18n.language).reply_markup }
    );
  });
} 