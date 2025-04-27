import { Telegraf } from 'telegraf';
import { getUserById } from '../db/connection.js';
import { mainKeyboard } from '../keyboard/buttons.js';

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
      { reply_markup: mainKeyboard(ctx.i18n.language) }
    );
  });

  bot.hears('zalupa', ctx =>
        {
            ctx.reply('These are our products.')
        })

  bot.on('message', async (ctx) => {
    if (ctx.message && 'text' in ctx.message && ctx.message.text.startsWith('/')) {
      await ctx.reply(ctx.i18n.t('unknown_command'));
    }
  });
} 