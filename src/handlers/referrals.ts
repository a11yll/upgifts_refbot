import { Telegraf } from 'telegraf';
import { getUserReferrals, getReferralHistory, getReferralEarnings } from '../db/connection';
import { mainKeyboard, backButton, getReferralKeyboard } from '../keyboard/buttons';
import { Context } from 'telegraf';

// Константа для количества элементов на странице
const ITEMS_PER_PAGE = 10;

// Определение интерфейса
interface ExtendedContext extends Context {
  scene?: {
    state: {
      waitingForUid?: boolean;
    };
  };
}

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

  // Обработка нажатия на кнопку "История вознаграждений"
  bot.hears(['История вознаграждений', 'Rewards History'], async (ctx) => {
    console.log('Rewards History button pressed');
    const userId = ctx.from?.id;
    if (!userId) return;
    
    // Получаем историю вознаграждений без фильтра
    const rewards = await getReferralHistory(userId);
    
    if (rewards.length === 0) {
      await ctx.reply(
        ctx.i18n.t('no_rewards'),
        { reply_markup: backButton(ctx.i18n.language) }
      );
      return;
    }
    
    // Добавляем кнопку поиска по ID
    const keyboard = [
      [{
        text: ctx.i18n.t('search_uid_button'),
        callback_data: 'search_uid'
      }]
    ];
    
    await ctx.reply(
      ctx.i18n.t('rewards_history'),
      {
        reply_markup: {
          inline_keyboard: keyboard
        }
      }
    );
    
    // Отображаем первую страницу истории вознаграждений
    await showRewardsPage(ctx, rewards, 0);
  });
  
  // Обработчик кнопки "Поиск по ID"
  bot.action('search_uid', async (ctx) => {
    await ctx.answerCbQuery();
    
    // Переводим пользователя в режим ожидания ввода ID
    await ctx.reply(
      ctx.i18n.t('search_prompt'),
      {
        reply_markup: {
          inline_keyboard: [
            [{
              text: ctx.i18n.t('back_to_menu'),
              callback_data: 'back_to_rewards'
            }]
          ]
        }
      }
    );
    
    // Установим флаг ожидания ввода ID используя утверждение типа
    (ctx as ExtendedContext).scene = {
      state: {
        waitingForUid: true
      }
    };
  });
  
  // Обработчик кнопки "Вернуться к истории"
  bot.action('back_to_rewards', async (ctx) => {
    await ctx.answerCbQuery();
    
    const userId = ctx.from?.id;
    if (!userId) return;
    
    // Сбрасываем флаг ожидания ввода
    const extendedCtx = ctx as ExtendedContext;
    if (extendedCtx.scene?.state) {
      extendedCtx.scene.state.waitingForUid = false;
    }
    
    // Получаем историю вознаграждений без фильтра
    const rewards = await getReferralHistory(userId);
    
    // Добавляем кнопку поиска по ID
    const keyboard = [
      [{
        text: ctx.i18n.t('search_uid_button'),
        callback_data: 'search_uid'
      }]
    ];
    
    await ctx.reply(
      ctx.i18n.t('rewards_history'),
      {
        reply_markup: {
          inline_keyboard: keyboard
        }
      }
    );
    
    // Отображаем первую страницу истории вознаграждений
    await showRewardsPage(ctx, rewards, 0);
  });
  
  // Обработчик кнопки "Очистить поиск"
  bot.action('clear_search', async (ctx) => {
    await ctx.answerCbQuery();
    
    const userId = ctx.from?.id;
    if (!userId) return;
    
    // Получаем историю вознаграждений без фильтра
    const rewards = await getReferralHistory(userId);
    
    // Отображаем первую страницу истории вознаграждений
    await showRewardsPage(ctx, rewards, 0, true);
  });
  
  // Обработчик ввода текста
  bot.on('text', async (ctx) => {
    // Проверяем, ожидаем ли мы ввода ID
    const extendedCtx = ctx as ExtendedContext;
    if (extendedCtx.scene?.state?.waitingForUid) {
      // Получаем введенный ID
      const searchUid = parseInt(ctx.message.text, 10);
      
      // Проверяем, является ли ввод числом
      if (isNaN(searchUid)) {
        await ctx.reply(
          '❌ ID должен быть числом. Попробуйте снова:'
        );
        return;
      }
      
      // Сбрасываем флаг
      extendedCtx.scene.state.waitingForUid = false;
      
      const userId = ctx.from?.id;
      if (!userId) return;
      
      // Получаем историю вознаграждений с фильтром по ID
      const rewards = await getReferralHistory(userId, searchUid);
      
      if (rewards.length === 0) {
        await ctx.reply(
          `❌ Вознаграждения с рефералом ID: ${searchUid} не найдены`,
          {
            reply_markup: {
              inline_keyboard: [
                [{
                  text: ctx.i18n.t('back_to_menu'),
                  callback_data: 'back_to_rewards'
                }]
              ]
            }
          }
        );
        return;
      }
      
      // Отображаем результаты поиска
      await ctx.reply(
        ctx.i18n.t('search_results', { uid: searchUid })
      );
      
      // Отображаем первую страницу истории с результатами поиска
      await showRewardsPage(ctx, rewards, 0, true);
      
      // Перестаем обрабатывать сообщение, чтобы не попало в неизвестные сообщения
      return;
    }
    
    // Если не ожидаем ввода ID, пропускаем к следующему обработчику
    console.log('Received text but no handler matched:', ctx.message.text);
  });

  // Обработчик для кнопок навигации по страницам вознаграждений
  bot.action(/rewards_page_(\d+)_(\d+)/, async (ctx) => {
    const userId = ctx.from?.id;
    if (!userId) return;
    
    // Получаем номер страницы и searchUserId из callback_data
    const pageNum = parseInt(ctx.match[1], 10);
    const searchUserId = parseInt(ctx.match[2], 10) || undefined;
    
    // Получаем историю вознаграждений с фильтром (если указан)
    const rewards = await getReferralHistory(userId, searchUserId);
    
    // Отображаем страницу истории
    await showRewardsPage(ctx, rewards, pageNum, !!searchUserId);
    
    // Отвечаем на callback, чтобы убрать часы загрузки
    await ctx.answerCbQuery();
  });

  // Обработка нажатия на кнопку "Мой заработок/My Earnings"
  bot.hears(['Мой заработок', 'My Earnings'], async (ctx) => {
    console.log('My Earnings button pressed');
    const userId = ctx.from?.id;
    if (!userId) return;
    
    const earnings = await getReferralEarnings(userId);
    
    // Добавляем кнопку для просмотра истории вознаграждений
    await ctx.reply(
      ctx.i18n.t('earnings', { amount: earnings.toFixed(2) }),
      { 
        parse_mode: 'HTML',
        reply_markup: {
          inline_keyboard: [
            [{
              text: ctx.i18n.t('rewards_history'),
              callback_data: 'show_rewards_history'
            }],
            [{
              text: ctx.i18n.language === 'ru' ? 'Назад' : 'Back',
              callback_data: 'back_to_referral_menu'
            }]
          ]
        }
      }
    );
  });

  // Обработчик кнопки "История вознаграждений" из экрана заработка
  bot.action('show_rewards_history', async (ctx) => {
    await ctx.answerCbQuery();
    
    const userId = ctx.from?.id;
    if (!userId) return;
    
    // Получаем историю вознаграждений без фильтра
    const rewards = await getReferralHistory(userId);
    
    if (rewards.length === 0) {
      await ctx.reply(
        ctx.i18n.t('no_rewards'),
        { reply_markup: backButton(ctx.i18n.language) }
      );
      return;
    }
    
    // Добавляем кнопку поиска по ID
    const keyboard = [
      [{
        text: ctx.i18n.t('search_uid_button'),
        callback_data: 'search_uid'
      }]
    ];
    
    await ctx.reply(
      ctx.i18n.t('rewards_history'),
      {
        reply_markup: {
          inline_keyboard: keyboard
        }
      }
    );
    
    // Отображаем первую страницу истории вознаграждений
    await showRewardsPage(ctx, rewards, 0);
  });

  // Обработчик кнопки "Назад" из экрана заработка
  bot.action('back_to_referral_menu', async (ctx) => {
    await ctx.answerCbQuery();
    
    await ctx.reply(
      ctx.i18n.t('referral_menu'),
      { reply_markup: getReferralKeyboard(ctx.i18n.language) }
    );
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
    return `${globalIndex}. ${ref.firstName} ${ref.lastName || ''} ${ref.username ? `(@${ref.username})` : ''}`;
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

/**
 * Функция для отображения страницы истории вознаграждений
 * @param ctx - контекст телеграм
 * @param rewards - полный список вознаграждений
 * @param page - номер страницы (начиная с 0)
 * @param isSearchResult - флаг, указывающий, является ли это результатом поиска
 */
async function showRewardsPage(ctx: any, rewards: any[], page: number, isSearchResult: boolean = false) {
  // Вычисляем общее количество страниц
  const totalPages = Math.ceil(rewards.length / ITEMS_PER_PAGE);
  
  // Проверяем валидность номера страницы
  if (page < 0) page = 0;
  if (page >= totalPages) page = totalPages - 1;
  
  // Вычисляем диапазон элементов для текущей страницы
  const startIdx = page * ITEMS_PER_PAGE;
  const endIdx = Math.min(startIdx + ITEMS_PER_PAGE, rewards.length);
  
  // Формируем список вознаграждений для текущей страницы
  const pageRewards = rewards.slice(startIdx, endIdx);
  
  // Получаем searchUserId из первой записи, если это результат поиска
  const searchUserId = isSearchResult && rewards.length > 0 ? rewards[0].referralUserId : 0;
  
  const rewardsList = pageRewards.map((reward) => {
    // Форматируем дату
    const date = new Date(reward.createdAt);
    const formattedDate = `${date.toLocaleDateString()} ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    
    // Определяем тип действия
    let actionTypeText = reward.actionType;
    if (reward.actionType === 'gift_sell') {
      actionTypeText = ctx.i18n.t('gift_sell');
    }
    
    // Форматируем запись о вознаграждении
    let rewardText = ctx.i18n.t('reward_record', {
      date: formattedDate,
      amount: reward.amount.toFixed(2),
      type: actionTypeText
    });
    
    // Добавляем детали, если они есть
    if (reward.details) {
      rewardText += `\n${ctx.i18n.t('reward_details', { details: reward.details })}`;
    }
    
    return rewardText;
  }).join('\n\n');
  
  // Создаем навигационные кнопки
  const keyboard = [];
  
  // Кнопки навигации: Назад, Текущая/Всего, Вперед
  const navRow = [];
  
  // Кнопка "Назад" (если не на первой странице)
  if (page > 0) {
    navRow.push({
      text: '« Назад',
      callback_data: `rewards_page_${page - 1}_${searchUserId}`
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
      callback_data: `rewards_page_${page + 1}_${searchUserId}`
    });
  }
  
  keyboard.push(navRow);
  
  // Если результат поиска, добавляем кнопку очистки поиска
  if (isSearchResult) {
    keyboard.push([{
      text: ctx.i18n.t('clear_search'),
      callback_data: 'clear_search'
    }]);
  } else {
    // Иначе добавляем кнопку поиска по ID
    keyboard.push([{
      text: ctx.i18n.t('search_uid_button'),
      callback_data: 'search_uid'
    }]);
  }
  
  // Кнопка "Вернуться назад"
  keyboard.push([{
    text: ctx.i18n.language === 'ru' ? 'Вернуться в меню' : 'Back to menu',
    callback_data: 'back_to_menu'
  }]);
  
  // Заголовок с информацией о количестве вознаграждений
  const header = ctx.i18n.t('rewards_history');
  const countInfo = `${ctx.i18n.t('total_rewards')}: ${rewards.length}`;
  const pageInfo = `${ctx.i18n.t('page')}: ${page + 1}/${totalPages}`;
  
  // Добавляем информацию о поиске, если это результат поиска
  let searchInfo = '';
  if (isSearchResult) {
    searchInfo = `\n${ctx.i18n.t('search_results', { uid: searchUserId })}`;
  }
  
  // Полное сообщение
  const message = `${header}${searchInfo}\n${countInfo}\n${pageInfo}\n\n${rewardsList}`;
  
  // Определяем, новое сообщение отправлять или редактировать существующее
  if (ctx.callbackQuery) {
    // Редактируем существующее сообщение
    await ctx.editMessageText(message, {
      parse_mode: 'HTML',
      reply_markup: {
        inline_keyboard: keyboard
      }
    });
  } else {
    // Отправляем новое сообщение
    await ctx.reply(message, {
      parse_mode: 'HTML',
      reply_markup: {
        inline_keyboard: keyboard
      }
    });
  }
}

