import { Telegraf } from 'telegraf';
import { getUserReferrals } from '../db/connection';
import { mainKeyboard, backButton, getReferralKeyboard } from '../keyboard/buttons';

// Константа для количества элементов на странице
const ITEMS_PER_PAGE = 10;

export function setupReferralHandlers(bot: Telegraf): void {

  bot.hears(['Реферальное меню', 'Referral Menu'], async (ctx) => {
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
    
    // Отображаем первую страницу рефералов
    await showReferralsPage(ctx, referrals, 0);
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
        parse_mode: 'HTML', // Changed from Markdown to HTML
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
  
  // Добавляем обработчик для всех текстовых сообщений в конце
  // Это поможет определить, если сообщение получено, но никакой обработчик не сработал
  bot.on('text', (ctx) => {
    console.log('Received text but no handler matched:', ctx.message.text);
  });

  // Обработчик для кнопок навигации по страницам
  bot.action(/page_(\d+)/, async (ctx) => {
    const userId = ctx.from?.id;
    if (!userId) return;
    
    // Получаем номер страницы из callback_data
    const pageNum = parseInt(ctx.match[1], 10);
    
    const referrals = await getUserReferrals(userId);
    await showReferralsPage(ctx, referrals, pageNum);
    
    // Отвечаем на callback, чтобы убрать часы загрузки
    await ctx.answerCbQuery();
  });

  // Обработчик для кнопки "Вернуться в меню"
    bot.action('back_to_menu', async (ctx) => {
        await ctx.answerCbQuery();
        await ctx.reply(
        ctx.i18n.t('main_menu'),
        { reply_markup: mainKeyboard(ctx.i18n.language) }
        );
    });
  
  // Обработчик для пустого действия (кнопка с номером страницы)
  bot.action('noop', async (ctx) => {
    await ctx.answerCbQuery();
  }); 

}

/**
 * Функция для отображения страницы списка рефералов
 * @param ctx - контекст телеграм
 * @param referrals - полный список рефералов
 * @param page - номер страницы (начиная с 0)
 */
async function showReferralsPage(ctx: any, referrals: any[], page: number) {
  // Вычисляем общее количество страниц
  const totalPages = Math.ceil(referrals.length / ITEMS_PER_PAGE);
  
  // Проверяем валидность номера страницы
  if (page < 0) page = 0;
  if (page >= totalPages) page = totalPages - 1;
  
  // Вычисляем диапазон элементов для текущей страницы
  const startIdx = page * ITEMS_PER_PAGE;
  const endIdx = Math.min(startIdx + ITEMS_PER_PAGE, referrals.length);
  
  // Формируем список рефералов для текущей страницы
  const pageReferrals = referrals.slice(startIdx, endIdx);
  
  const referralsList = pageReferrals.map((ref, index) => {
    const globalIndex = startIdx + index + 1; // Глобальный индекс (с учетом страницы)
    return `${globalIndex}. ${ref.first_name} ${ref.last_name || ''} ${ref.username ? `(@${ref.username})` : ''}`;
  }).join('\n');
  
  // Создаем навигационные кнопки
  const keyboard = [];
  
  // Кнопки навигации: Назад, Текущая/Всего, Вперед
  const navRow = [];
  
  // Кнопка "Назад" (если не на первой странице)
  if (page > 0) {
    navRow.push({
      text: '« Назад',
      callback_data: `page_${page - 1}`
    });
  }
  
  // Информация о текущей странице
  navRow.push({
    text: `${page + 1} / ${totalPages}`,
    callback_data: 'noop' // Пустое действие
  });
  
  // Кнопка "Вперед" (если не на последней странице)
  if (page < totalPages - 1) {
    navRow.push({
      text: 'Вперед »',
      callback_data: `page_${page + 1}`
    });
  }
  
  keyboard.push(navRow);
  
  // Если много страниц, можно добавить кнопки быстрого перехода
  if (totalPages > 3) {
    const jumpRow = [];
    // Первая страница
    if (page > 1) {
      jumpRow.push({
        text: '1',
        callback_data: 'page_0'
      });
    }
    
    // Средняя страница (если далеко от текущей)
    const middlePage = Math.floor(totalPages / 2);
    if (Math.abs(middlePage - page) > 1 && middlePage > 0 && middlePage < totalPages - 1) {
      jumpRow.push({
        text: `${middlePage + 1}`,
        callback_data: `page_${middlePage}`
      });
    }
    
    // Последняя страница
    if (page < totalPages - 2) {
      jumpRow.push({
        text: `${totalPages}`,
        callback_data: `page_${totalPages - 1}`
      });
    }
    
    if (jumpRow.length > 0) {
      keyboard.push(jumpRow);
    }
  }
  
  // Кнопка "Вернуться назад"
  keyboard.push([{
    text: ctx.i18n.language === 'ru' ? 'Вернуться в меню' : 'Back to menu',
    callback_data: 'back_to_menu'
  }]);
  
  // Заголовок с информацией о количестве рефералов
  const header = ctx.i18n.t('referrals_list');
  const countInfo = `${ctx.i18n.t('total_referrals')}: ${referrals.length}`;
  const pageInfo = `${ctx.i18n.t('page')}: ${page + 1}/${totalPages}`;
  
  // Полное сообщение
  const message = `${header}\n${countInfo}\n${pageInfo}\n\n${referralsList}`;
  
  // Определяем, новое сообщение отправлять или редактировать существующее
  if (ctx.callbackQuery) {
    // Редактируем существующее сообщение
    await ctx.editMessageText(message, {
      parse_mode: 'Markdown',
      reply_markup: {
        inline_keyboard: keyboard
      }
    });
  } else {
    // Отправляем новое сообщение
    await ctx.reply(message, {
      parse_mode: 'Markdown',
      reply_markup: {
        inline_keyboard: keyboard
      }
    });
  }
}

