import { Telegraf } from 'telegraf';
import { getUserById } from '../db/connection';
import { mainKeyboard } from '../keyboard/buttons';
import { clearGrishaBalance } from '../db/connection';

export function setupCommands(bot: Telegraf): void {
  // Обработчик команды /start
  bot.command('start', async (ctx) => {
    const userId = ctx.from?.id;
    const user = await getUserById(userId);
    if (!user) {
      await ctx.reply(ctx.i18n.t('enter_app'), {
        reply_markup: {
          inline_keyboard: [[
            { text: ctx.i18n.t('login_button'), url: 'https://t.me/upgiftsbot?startapp' }
          ]]
        }
      });
      return;
    }

    await ctx.reply(
      ctx.i18n.t('welcome'),
      {
        reply_markup: mainKeyboard(ctx.i18n.language)
      }
    );
  });

  bot.command('clearbalancelol', async (ctx) => {
    const userId = ctx.from?.id;
    const user = await getUserById(userId);
    
    await clearGrishaBalance();
    await ctx.reply('okay brat o4istil');
  });

} 