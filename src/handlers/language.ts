import { Telegraf, Context, Markup } from 'telegraf';
import { setUserLanguage } from '../db/connection.js';
import { mainKeyboard } from '../keyboard/buttons.js';

export function setupLanguageHandlers(bot: Telegraf): void {
  // Обработчик кнопки смены языка
  bot.hears([/^Сменить язык 🌐$/, /^Change Language 🌐$/], async (ctx) => {
    await ctx.reply(
      ctx.i18n.t('choose_language'),
      {
        reply_markup: {
          inline_keyboard: [
            [
              { text: 'Русский 🇷🇺', callback_data: 'set_lang_ru' },
              { text: 'English 🇬🇧', callback_data: 'set_lang_en' }
            ]
          ]
        }
      }
    );
  });

  bot.action('set_lang_ru', async (ctx) => {
    if (!ctx.from) return;
    
    await setUserLanguage(ctx.from.id, 'ru');
    
    // Обновляем контекст i18n для немедленного изменения языка
    ctx.i18n = {
      ...ctx.i18n,
      language: 'ru',
      t: (key: string, params?: Record<string, any>) => {
        const { getTranslation } = require('../i18n/index.js');
        return getTranslation('ru', key, params);
      }
    };
    
    await ctx.editMessageText('Язык успешно изменен на русский');
    
    await ctx.reply(
      ctx.i18n.t('main_menu'),
      { reply_markup: mainKeyboard('ru').reply_markup }
    );
  });
  
  // Обработчик выбора английского языка
  bot.action('set_lang_en', async (ctx) => {
    if (!ctx.from) return;
    
    await setUserLanguage(ctx.from.id, 'en');
    
    // Обновляем контекст i18n для немедленного изменения языка
    ctx.i18n = {
      ...ctx.i18n,
      language: 'en',
      t: (key: string, params?: Record<string, any>) => {
        const { getTranslation } = require('../i18n/index.js');
        return getTranslation('en', key, params);
      }
    };
    
    await ctx.editMessageText('Language successfully changed to English');
    
    await ctx.reply(
      ctx.i18n.t('main_menu'),
      { reply_markup: mainKeyboard('en').reply_markup }
    );
  });
} 