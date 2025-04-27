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

  // Вместо отдельных hears используем один обработчик для текстовых сообщений
  bot.on('text', async (ctx) => {
    const text = ctx.message.text;
    console.log('Received text:', text);
    
    const userId = ctx.from?.id;
    if (!userId) return;
    
    // Проверяем каждое сообщение на совпадение с определенным текстом
    if (text === 'Referal menu' || text === 'Referral Menu') {
      console.log('Referal menu button pressed');
      const referrals = await getUserReferrals(userId);
      
      await ctx.reply(
        ctx.i18n.t('referral_menu', { count: referrals.length }),
        {
          parse_mode: 'Markdown',
          reply_markup: getReferralKeyboard(ctx.i18n.language)
        }
      );
      return; // Важно добавить return, чтобы прекратить дальнейшую обработку
    }
    
    if (text === 'Мои рефералы' || text === 'My Referrals') {
      console.log('My Referrals button pressed');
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
      return;
    }
    
    if (text === 'Реферальная ссылка' || text === 'Referral Link') {
      console.log('Referral Link button pressed');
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
      return;
    }
    
    if (text === 'Назад' || text === 'Back') {
      console.log('Back button pressed');
      await ctx.reply(
        ctx.i18n.t('main_menu'),
        { reply_markup: mainKeyboard(ctx.i18n.language) }
      );
      return;
    }
    
    console.log('No handler matched for text:', text);
  });
} 