import { getUserById } from '../db/connection';
import { mainKeyboard } from '../keyboard/buttons';
export function setupCommands(bot) {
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
        await ctx.reply(ctx.i18n.t('welcome'), {
            reply_markup: mainKeyboard(ctx.i18n.language)
        });
    });
}
//# sourceMappingURL=commands.js.map