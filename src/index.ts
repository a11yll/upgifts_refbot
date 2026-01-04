import 'dotenv/config';
import { Telegraf } from 'telegraf';
import { setupCommands } from './handlers/commands';
import { setupReferralHandlers } from './handlers/referrals';
import { setupLanguageHandlers } from './handlers/language';
import { initializeDatabase, getUserLanguage, getUserById, addStarsBalance } from './db/connection';
import { initializeI18n, getTranslation } from './i18n/index';
import bodyParser from 'body-parser';
import axios from 'axios';
import express from 'express';

// Проверка наличия токена
if (!process.env.BOT_TOKEN) {
  console.error('BOT_TOKEN не указан в .env файле');
  process.exit(1);
}

// Инициализация бота
const bot = new Telegraf(process.env.BOT_TOKEN);

const app = express();
app.use(bodyParser.json());

app.post('/create-invoice', async (req, res) => {
  console.log('create-invoice', req.body);
  try {
    const { userId, amount } = req.body;

    if (!userId || !amount || amount <= 0) {
      return res.status(400).json({ error: 'Invalid data' });
    }

    const invoiceLink = await bot.telegram.callApi('createInvoiceLink', {
      title: "top up balance in up!",
      description: `top up balance in up! ${amount} stars`,
      payload: JSON.stringify({
        userId,
        amount,
        ts: Date.now(),
      }),
      provider_token: "",
      currency: "XTR",
      prices: [{ label: "stars", amount }],
    });
  
    return res.status(200).json({ invoiceLink });
  } catch (err) {
    console.error('Error creating invoice:', err);
    res.status(500).json({ error: 'Failed to create invoice' });
  }
});


async function start() {
  try {
    // Включаем отладку Telegraf
    process.env.DEBUG = 'telegraf:*';
    
    // Инициализация базы данных
    await initializeDatabase();
    console.log('База данных успешно подключена');
    
    // Инициализация i18n
    await initializeI18n();
    console.log('Система локализации инициализирована');
    
    // Глобальный логгер для отладки всех сообщений
    bot.use(async (ctx, next) => {
      if (ctx.message && 'text' in ctx.message) {
        console.log('Получено сообщение:', ctx.message.text);
      }
      return next();
    });
  
    bot.use(async (ctx, next) => {
      if (ctx.from) {
        const language = await getUserLanguage(ctx.from.id);
        
        ctx.i18n = {
          language: language || 'en',
          t: (key: string, params?: Record<string, any>) => {
            return getTranslation(language || 'en', key, params);
          }
        };
      }
      return next();
    });

    // Установка обработчиков в правильном порядке:
    // 1. Команды - они должны обрабатываться первыми
    setupCommands(bot);
    
    // 2. Обработчики языка - они имеют специфические hears
    setupLanguageHandlers(bot);
    
    // 3. Обработчики реферальной системы
    setupReferralHandlers(bot);

    bot.on('pre_checkout_query', async (ctx) => {
      console.log('🧾 pre_checkout_query received');
    
      await ctx.answerPreCheckoutQuery(true);
    });
    
    // 4. Обработчик неизвестных команд - должен быть последним!
    bot.on('message', async (ctx) => {
      console.log('Получено сообщение:', ctx)
      if(ctx.message && 'successful_payment' in ctx.message) {
        console.log('💰 successful_payment received');
   
        const payload = ctx.message.successful_payment.invoice_payload;
        const { userId, amount } = JSON.parse(payload);
        const user = await getUserById(userId);
        if(user) {
          await addStarsBalance(userId, amount);
          await ctx.reply(ctx.i18n.t('stars_added', { amount: amount }));
          const message = `Уведомление!\nНовое пополнение: ${amount} звезд\nUser: @${user.username}`;
          const {data} = await axios.get(`https://api.telegram.org/bot${process.env.BOT_TOKEN}/sendMessage?chat_id=1049327469&text=${encodeURIComponent(message)}`);
        } else {
          await ctx.reply(ctx.i18n.t('user_not_found'));
        }
      }
      if (ctx.message && 'text' in ctx.message && ctx.message.text.startsWith('/')) {
        await ctx.reply(ctx.i18n.t('unknown_command'));
      }
    });

    await bot.launch();

    console.log('Бот успешно запущен');
  } catch (error) {
    console.error('Ошибка при запуске бота:', error);
    process.exit(1);
  }
}

start();

app.listen(1111, () => {
  console.log('Express сервер запущен на :1111');
});

// Включаем graceful shutdown
process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM')); 