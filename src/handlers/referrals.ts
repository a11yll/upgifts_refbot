import { Telegraf } from 'telegraf';
import { getUserReferrals } from '../db/connection';
import { mainKeyboard, backButton, getReferralKeyboard } from '../keyboard/buttons';

export function setupReferralHandlers(bot: Telegraf): void {
  // Добавляем логгер для отладки первым, до любого другого обработчика
  bot.use((ctx, next) => {
    if (ctx.message && 'text' in ctx.message) {
      console.log('Received message text:', ctx.message.text);
    }
    return next(); // Важно вызвать next() чтобы обработка продолжилась
  });

  // Обработчик кнопки "Referal menu"
  bot.hears(['Referal menu', 'Referral Menu'], async (ctx) => {
    console.log('Referal menu button pressed');
    const userId = ctx.from?.id;
    if (!userId) return;
    
    const referrals = await getUserReferrals(userId);
    
    await ctx.reply(
      ctx.i18n.t('referral_menu', { count: referrals.length }),
      {
        parse_mode: 'Markdown',
        reply_markup: getReferralKeyboard(ctx.i18n.language)
      }
    );
  });
  
  // Обработка нажатия на кнопку "Мои рефералы/My Referrals"
  bot.hears(['Мои рефералы', 'My Referrals'], async (ctx) => {
    console.log('My Referrals button pressed');
    const userId = ctx.from?.id;
    if (!userId) return;
    
    const referrals = await getUserReferrals(userId);
    
    if (referrals.length === 0) {
      await ctx.reply(
        ctx.i18n.t('no_referrals'),
        { reply_markup: backButton(ctx.i18n.language) }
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
        reply_markup: backButton(ctx.i18n.language)
      }
    );
  });

  // Обработка нажатия на кнопку "Реферальная ссылка/Referral Link"
  bot.hears(['Реферальная ссылка', 'Referral Link'], async (ctx) => {
    console.log('Referral Link button pressed');
    const userId = ctx.from?.id;
    if (!userId) return;
    
    const botInfo = await ctx.telegram.getMe();
    const botUsername = botInfo.username;
    // Заменяем btoa на Buffer
    const encryptedRefId = Buffer.from(userId + '|' + Math.floor(Date.now() / 1000)).toString('base64');
    
    await ctx.reply(
      ctx.i18n.t('your_link', { 
        link: `https://t.me/${botUsername}?startapp=ref_${encryptedRefId}`
      }),
      { 
        parse_mode: 'Markdown',
        reply_markup: backButton(ctx.i18n.language)
      }
    );
  });
  
  // Обработка нажатия на кнопку "Назад/Back"
  bot.hears(['Назад', 'Back'], async (ctx) => {
    console.log('Back button pressed');
    await ctx.reply(
      ctx.i18n.t('main_menu'),
      { reply_markup: mainKeyboard(ctx.i18n.language) }
    );
  });
  
  // ВАЖНО: этот обработчик должен быть ПОСЛЕДНИМ в цепочке обработчиков
  // Он будет вызван только если ни один из других обработчиков не сработал
  bot.on('text', (ctx) => {
    console.log('Обработчик fallback для текстовых сообщений. Сообщение:', ctx.message.text);
  });
} 