import 'dotenv/config';
import { Telegraf } from 'telegraf';
import { setupCommands } from './handlers/commands';
import { setupReferralHandlers } from './handlers/referrals';
import { setupLanguageHandlers } from './handlers/language';
import { initializeDatabase, getUserLanguage } from './db/connection';
import { initializeI18n, getTranslation } from './i18n/index';

// Проверка наличия токена
if (!process.env.BOT_TOKEN) {
  console.error('BOT_TOKEN не указан в .env файле');
  process.exit(1);
}

// Инициализация бота
const bot = new Telegraf(process.env.BOT_TOKEN);

async function start() {
  try {
    // Инициализация базы данных
    await initializeDatabase();
    console.log('База данных успешно подключена');
    
    // Инициализация i18n
    await initializeI18n();
    console.log('Система локализации инициализирована');
    
    // Настройка middleware для добавления языка в контекст
    bot.use(async (ctx, next) => {
      if (ctx.from) {
        // Получаем предпочтительный язык пользователя из базы данных
        const { getUserLanguage } = await import('./db/connection');
        const { getTranslation } = await import('./i18n/index');
        const language = await getUserLanguage(ctx.from.id);
        
        ctx.i18n = {
          language: language || 'ru', // По умолчанию используем русский
          t: (key: string, params?: Record<string, any>) => {
            return getTranslation(language || 'ru', key, params);
          }
        };
      }

      return next();
    });

    setupCommands(bot);
    setupReferralHandlers(bot);
    setupLanguageHandlers(bot);

    await bot.launch();
    console.log('Бот успешно запущен');
  } catch (error) {
    console.error('Ошибка при запуске бота:', error);
    process.exit(1);
  }
}

start();

// Включаем graceful shutdown
process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM')); 