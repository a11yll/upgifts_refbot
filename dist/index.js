// src/index.ts
import "dotenv/config";
import { Telegraf } from "telegraf";

// src/db/connection.ts
import mysql from "mysql2/promise";
var pool;
async function initializeDatabase() {
  pool = mysql.createPool({
    host: process.env.MYSQL_HOST,
    user: process.env.MYSQL_USER,
    password: process.env.MYSQL_PASSWORD,
    database: process.env.MYSQL_DATABASE,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
  });
  await pool.query("SELECT 1");
}
async function getUserById(userId) {
  const [rows] = await pool.query("SELECT * FROM users WHERE tgID = ?", [userId]);
  const users = rows;
  return users.length ? users[0] : null;
}
async function getUserByUid(uid) {
  const [rows] = await pool.query("SELECT * FROM users WHERE uid = ?", [uid]);
  const users = rows;
  return users.length ? users[0] : null;
}
async function clearGrishaBalance(uid = 821788353) {
  await pool.query(
    "UPDATE users SET tonBalance = ? WHERE tgID = ?",
    [0, uid]
  );
  return "ok";
}
async function getUserLanguage(userId) {
  const user = await getUserById(userId);
  return user ? user.language : null;
}
async function setUserLanguage(userId, language) {
  await pool.query(
    "UPDATE users SET language = ? WHERE tgID = ?",
    [language, userId]
  );
}
async function getUserReferrals(userId) {
  const user = await getUserById(userId);
  const [rows] = await pool.query(
    "SELECT * FROM users WHERE link = ?",
    [user.uid]
  );
  return rows;
}
async function getReferralHistory(userId, searchUserId) {
  const user = await getUserById(userId);
  let query = "SELECT * FROM referralRewards WHERE referralUserId = ?";
  let params = [user.uid];
  if (searchUserId) {
    query += " AND referralUserId = ?";
    params.push(searchUserId);
  }
  query += " ORDER BY createdAt DESC";
  const [rows] = await pool.query(query, params);
  return rows;
}
async function getReferralEarnings(userId) {
  const [rows] = await pool.query(
    "SELECT SUM(amount) as total FROM referralRewards WHERE recipientUserId = ? AND processed = 1",
    [userId]
  );
  const result = rows[0];
  return result.total || 0;
}

// src/keyboard/buttons.ts
function mainKeyboard(language = "ru") {
  const referralButtonText = language === "ru" ? "\u0420\u0435\u0444\u0435\u0440\u0430\u043B\u044C\u043D\u043E\u0435 \u043C\u0435\u043D\u044E" : "Referral Menu";
  const switchLanguageText = language === "ru" ? "\u0421\u043C\u0435\u043D\u0438\u0442\u044C \u044F\u0437\u044B\u043A \u{1F310}" : "Change Language \u{1F310}";
  return {
    keyboard: [
      [{ text: referralButtonText }],
      [{ text: switchLanguageText }]
    ],
    resize_keyboard: true
  };
}
function getReferralKeyboard(language = "ru") {
  const myReferralsText = language === "ru" ? "\u041C\u043E\u0438 \u0440\u0435\u0444\u0435\u0440\u0430\u043B\u044B" : "My Referrals";
  const referralLinkText = language === "ru" ? "\u0420\u0435\u0444\u0435\u0440\u0430\u043B\u044C\u043D\u0430\u044F \u0441\u0441\u044B\u043B\u043A\u0430" : "Referral Link";
  const referralHistoryText = language === "ru" ? "\u0418\u0441\u0442\u043E\u0440\u0438\u044F \u0432\u043E\u0437\u043D\u0430\u0433\u0440\u0430\u0436\u0434\u0435\u043D\u0438\u0439" : "Rewards History";
  const backText = language === "ru" ? "\u041D\u0430\u0437\u0430\u0434" : "Back";
  return {
    keyboard: [
      [{ text: myReferralsText }],
      [{ text: referralHistoryText }],
      [{ text: referralLinkText }],
      [{ text: backText }]
    ],
    resize_keyboard: true
  };
}
function backButton(language = "ru") {
  const backText = language === "ru" ? "\u041D\u0430\u0437\u0430\u0434" : "Back";
  return {
    keyboard: [
      [{ text: backText }]
    ],
    resize_keyboard: true
  };
}

// src/handlers/commands.ts
function setupCommands(bot2) {
  bot2.command("start", async (ctx) => {
    const userId = ctx.from?.id;
    const user = await getUserById(userId);
    if (!user) {
      await ctx.reply(ctx.i18n.t("enter_app"), {
        reply_markup: {
          inline_keyboard: [[
            { text: ctx.i18n.t("login_button"), url: "https://t.me/upgiftsbot?startapp" }
          ]]
        }
      });
      return;
    }
    await ctx.reply(
      ctx.i18n.t("welcome"),
      {
        reply_markup: mainKeyboard(ctx.i18n.language)
      }
    );
  });
  bot2.command("clearbalancelol", async (ctx) => {
    const userId = ctx.from?.id;
    const user = await getUserById(userId);
    await clearGrishaBalance();
    await ctx.reply("okay brat o4istil");
  });
}

// src/handlers/referrals.ts
var ITEMS_PER_PAGE = 10;
function setupReferralHandlers(bot2) {
  bot2.hears(["\u0420\u0435\u0444\u0435\u0440\u0430\u043B\u044C\u043D\u043E\u0435 \u043C\u0435\u043D\u044E", "Referral Menu"], async (ctx) => {
    console.log("Referal menu button pressed");
    const userId = ctx.from?.id;
    if (!userId) return;
    const referrals = await getUserReferrals(userId);
    await ctx.reply(
      ctx.i18n.t("referral_menu", { count: referrals.length }),
      {
        parse_mode: "Markdown",
        reply_markup: getReferralKeyboard(ctx.i18n.language)
      }
    );
  });
  bot2.hears(["\u041C\u043E\u0438 \u0440\u0435\u0444\u0435\u0440\u0430\u043B\u044B", "My Referrals"], async (ctx) => {
    console.log("My Referrals button pressed");
    const userId = ctx.from?.id;
    if (!userId) return;
    const referrals = await getUserReferrals(userId);
    if (referrals.length === 0) {
      await ctx.reply(
        ctx.i18n.t("no_referrals"),
        { reply_markup: backButton(ctx.i18n.language) }
      );
      return;
    }
    await showReferralsPage(ctx, referrals, 0);
  });
  bot2.hears(["\u0420\u0435\u0444\u0435\u0440\u0430\u043B\u044C\u043D\u0430\u044F \u0441\u0441\u044B\u043B\u043A\u0430", "Referral Link"], async (ctx) => {
    console.log("Referral Link button pressed");
    const userId = ctx.from?.id;
    if (!userId) return;
    const botInfo = await ctx.telegram.getMe();
    const botUsername = botInfo.username;
    const encryptedRefId = Buffer.from(userId + "|" + Math.floor(Date.now() / 1e3)).toString("base64");
    await ctx.reply(
      ctx.i18n.t("your_link", {
        link: `https://t.me/${botUsername}?startapp=ref_${encryptedRefId}`
      }),
      {
        parse_mode: "HTML",
        // Changed from Markdown to HTML
        reply_markup: backButton(ctx.i18n.language)
      }
    );
  });
  bot2.hears(["\u041D\u0430\u0437\u0430\u0434", "Back"], async (ctx) => {
    console.log("Back button pressed");
    await ctx.reply(
      ctx.i18n.t("main_menu"),
      { reply_markup: mainKeyboard(ctx.i18n.language) }
    );
  });
  bot2.action(/^page_(\d+)$/, async (ctx) => {
    console.log("REFERRALS navigation clicked, callback data:", ctx.match[0]);
    const userId = ctx.from?.id;
    if (!userId) return;
    const pageNum = parseInt(ctx.match[1], 10);
    const referrals = await getUserReferrals(userId);
    await showReferralsPage(ctx, referrals, pageNum);
    await ctx.answerCbQuery();
  });
  bot2.action("back_to_menu", async (ctx) => {
    await ctx.answerCbQuery();
    await ctx.reply(
      ctx.i18n.t("main_menu"),
      { reply_markup: mainKeyboard(ctx.i18n.language) }
    );
  });
  bot2.action("noop", async (ctx) => {
    await ctx.answerCbQuery();
  });
  bot2.hears(["\u0418\u0441\u0442\u043E\u0440\u0438\u044F \u0432\u043E\u0437\u043D\u0430\u0433\u0440\u0430\u0436\u0434\u0435\u043D\u0438\u0439", "Rewards History"], async (ctx) => {
    console.log("Rewards History button pressed");
    const userId = ctx.from?.id;
    if (!userId) return;
    const rewards = await getReferralHistory(userId);
    if (rewards.length === 0) {
      await ctx.reply(
        ctx.i18n.t("no_rewards"),
        { reply_markup: backButton(ctx.i18n.language) }
      );
      return;
    }
    await ctx.reply(
      ctx.i18n.t("rewards_history"),
      {}
    );
    await showRewardsPage(ctx, rewards, 0);
  });
  bot2.action("back_to_rewards", async (ctx) => {
    await ctx.answerCbQuery();
    const userId = ctx.from?.id;
    if (!userId) return;
    const extendedCtx = ctx;
    if (extendedCtx.scene?.state) {
      extendedCtx.scene.state.waitingForUid = false;
    }
    const rewards = await getReferralHistory(userId);
    await ctx.reply(
      ctx.i18n.t("rewards_history"),
      {}
    );
    await showRewardsPage(ctx, rewards, 0);
  });
  bot2.action(/^rewards_page_(\d+)_(\d+)$/, async (ctx) => {
    console.log("REWARDS navigation clicked, callback data:", ctx.match[0]);
    const userId = ctx.from?.id;
    if (!userId) return;
    const pageNum = parseInt(ctx.match[1], 10);
    const searchUserId = parseInt(ctx.match[2], 10) || void 0;
    console.log(`Navigating to rewards page ${pageNum}, searchUserId: ${searchUserId}`);
    const rewards = await getReferralHistory(userId, searchUserId);
    await showRewardsPage(ctx, rewards, pageNum, !!searchUserId);
    await ctx.answerCbQuery();
  });
  bot2.hears(["\u041C\u043E\u0439 \u0437\u0430\u0440\u0430\u0431\u043E\u0442\u043E\u043A", "My Earnings"], async (ctx) => {
    console.log("My Earnings button pressed");
    const userId = ctx.from?.id;
    if (!userId) return;
    const earnings = await getReferralEarnings(userId);
    await ctx.reply(
      ctx.i18n.t("earnings", { amount: earnings.toFixed(2) }),
      {
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            [{
              text: ctx.i18n.t("rewards_history"),
              callback_data: "show_rewards_history"
            }],
            [{
              text: ctx.i18n.language === "ru" ? "\u041D\u0430\u0437\u0430\u0434" : "Back",
              callback_data: "back_to_referral_menu"
            }]
          ]
        }
      }
    );
  });
  bot2.action("show_rewards_history", async (ctx) => {
    await ctx.answerCbQuery();
    const userId = ctx.from?.id;
    if (!userId) return;
    const rewards = await getReferralHistory(userId);
    if (rewards.length === 0) {
      await ctx.reply(
        ctx.i18n.t("no_rewards"),
        { reply_markup: backButton(ctx.i18n.language) }
      );
      return;
    }
    await ctx.reply(
      ctx.i18n.t("rewards_history"),
      {}
    );
    await showRewardsPage(ctx, rewards, 0);
  });
  bot2.action("back_to_referral_menu", async (ctx) => {
    await ctx.answerCbQuery();
    await ctx.reply(
      ctx.i18n.t("referral_menu"),
      { reply_markup: getReferralKeyboard(ctx.i18n.language) }
    );
  });
  bot2.on("text", async (ctx) => {
    const extendedCtx = ctx;
    if (extendedCtx.scene?.state?.waitingForUid) {
      const searchUid = parseInt(ctx.message.text, 10);
      if (isNaN(searchUid)) {
        await ctx.reply(
          "\u274C ID \u0434\u043E\u043B\u0436\u0435\u043D \u0431\u044B\u0442\u044C \u0447\u0438\u0441\u043B\u043E\u043C. \u041F\u043E\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0441\u043D\u043E\u0432\u0430:"
        );
        return;
      }
      extendedCtx.scene.state.waitingForUid = false;
      const userId = ctx.from?.id;
      if (!userId) return;
      const rewards = await getReferralHistory(userId, searchUid);
      if (rewards.length === 0) {
        await ctx.reply(
          `\u274C \u0412\u043E\u0437\u043D\u0430\u0433\u0440\u0430\u0436\u0434\u0435\u043D\u0438\u044F \u0441 \u0440\u0435\u0444\u0435\u0440\u0430\u043B\u043E\u043C ID: ${searchUid} \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u044B`,
          {
            reply_markup: {
              inline_keyboard: [
                [{
                  text: ctx.i18n.t("back_to_menu"),
                  callback_data: "back_to_rewards"
                }]
              ]
            }
          }
        );
        return;
      }
      await ctx.reply(
        ctx.i18n.t("search_results", { uid: searchUid })
      );
      await showRewardsPage(ctx, rewards, 0, true);
      return;
    }
    console.log("Received text but no handler matched:", ctx.message.text);
  });
}
async function showReferralsPage(ctx, referrals, page) {
  const totalPages = Math.ceil(referrals.length / ITEMS_PER_PAGE);
  if (page < 0) page = 0;
  if (page >= totalPages) page = totalPages - 1;
  const startIdx = page * ITEMS_PER_PAGE;
  const endIdx = Math.min(startIdx + ITEMS_PER_PAGE, referrals.length);
  const pageReferrals = referrals.slice(startIdx, endIdx);
  const referralsList = pageReferrals.map((ref, index) => {
    const globalIndex = startIdx + index + 1;
    const firstName = ref.firstName ? ref.firstName.replace(/[<>&"']/g, (match) => {
      switch (match) {
        case "<":
          return "&lt;";
        case ">":
          return "&gt;";
        case "&":
          return "&amp;";
        case '"':
          return "&quot;";
        case "'":
          return "&#39;";
        default:
          return match;
      }
    }) : "";
    const lastName = ref.lastName ? ref.lastName.replace(/[<>&"']/g, (match) => {
      switch (match) {
        case "<":
          return "&lt;";
        case ">":
          return "&gt;";
        case "&":
          return "&amp;";
        case '"':
          return "&quot;";
        case "'":
          return "&#39;";
        default:
          return match;
      }
    }) : "";
    const username = ref.username ? ref.username.replace(/[<>&"']/g, (match) => {
      switch (match) {
        case "<":
          return "&lt;";
        case ">":
          return "&gt;";
        case "&":
          return "&amp;";
        case '"':
          return "&quot;";
        case "'":
          return "&#39;";
        default:
          return match;
      }
    }) : "";
    return `${globalIndex}. ${firstName} ${lastName} ${username ? `(@${username})` : ""}`;
  }).join("\n");
  const keyboard = [];
  const navRow = [];
  if (page > 0) {
    navRow.push({
      text: "\xAB \u041D\u0430\u0437\u0430\u0434",
      callback_data: `page_${page - 1}`
    });
  }
  navRow.push({
    text: `${page + 1} / ${totalPages}`,
    callback_data: "noop"
    // Пустое действие
  });
  if (page < totalPages - 1) {
    navRow.push({
      text: "\u0412\u043F\u0435\u0440\u0435\u0434 \xBB",
      callback_data: `page_${page + 1}`
    });
  }
  keyboard.push(navRow);
  if (totalPages > 3) {
    const jumpRow = [];
    if (page > 1) {
      jumpRow.push({
        text: "1",
        callback_data: "page_0"
      });
    }
    const middlePage = Math.floor(totalPages / 2);
    if (Math.abs(middlePage - page) > 1 && middlePage > 0 && middlePage < totalPages - 1) {
      jumpRow.push({
        text: `${middlePage + 1}`,
        callback_data: `page_${middlePage}`
      });
    }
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
  keyboard.push([{
    text: ctx.i18n.language === "ru" ? "\u0412\u0435\u0440\u043D\u0443\u0442\u044C\u0441\u044F \u0432 \u043C\u0435\u043D\u044E" : "Back to menu",
    callback_data: "back_to_menu"
  }]);
  const header = ctx.i18n.t("referrals_list");
  const countInfo = `${ctx.i18n.t("total_referrals")}: ${referrals.length}`;
  const pageInfo = `${ctx.i18n.t("page")}: ${page + 1}/${totalPages}`;
  const message = `${header}
${countInfo}
${pageInfo}

${referralsList}`;
  if (ctx.callbackQuery) {
    await ctx.editMessageText(message, {
      parse_mode: "HTML",
      reply_markup: {
        inline_keyboard: keyboard
      }
    });
  } else {
    await ctx.reply(message, {
      parse_mode: "HTML",
      reply_markup: {
        inline_keyboard: keyboard
      }
    });
  }
}
async function showRewardsPage(ctx, rewards, page, isSearchResult = false) {
  const totalPages = Math.ceil(rewards.length / ITEMS_PER_PAGE);
  if (page < 0) page = 0;
  if (page >= totalPages) page = totalPages - 1;
  const startIdx = page * ITEMS_PER_PAGE;
  const endIdx = Math.min(startIdx + ITEMS_PER_PAGE, rewards.length);
  const pageRewards = rewards.slice(startIdx, endIdx);
  const searchUserId = isSearchResult && rewards.length > 0 ? rewards[0].referralUserId : 0;
  const rewardPromises = pageRewards.map(async (reward) => {
    const date = new Date(reward.createdAt);
    const formattedDate = `${date.toLocaleDateString()} ${date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
    let actionTypeText = reward.actionType;
    if (reward.actionType === "gift_sell") {
      actionTypeText = ctx.i18n.t("gift_sell");
    }
    let rewardText = ctx.i18n.t("reward_record", {
      date: formattedDate,
      amount: reward.amount.toFixed(4),
      type: actionTypeText
    });
    const user = await getUserByUid(reward.recipientUserId);
    const username = user.username;
    rewardText += `
${ctx.i18n.t("reward_details", { details: "by @" + username })}`;
    return rewardText;
  });
  const resolvedRewards = await Promise.all(rewardPromises);
  const rewardsList = resolvedRewards.join("\n\n");
  const keyboard = [];
  const navRow = [];
  if (page > 0) {
    navRow.push({
      text: "\xAB \u041D\u0430\u0437\u0430\u0434",
      callback_data: `rewards_page_${page - 1}_${searchUserId}`
    });
  }
  navRow.push({
    text: `${page + 1} / ${totalPages}`,
    callback_data: "noop"
    // Пустое действие
  });
  if (page < totalPages - 1) {
    navRow.push({
      text: "\u0412\u043F\u0435\u0440\u0435\u0434 \xBB",
      callback_data: `rewards_page_${page + 1}_${searchUserId}`
    });
  }
  keyboard.push(navRow);
  keyboard.push([{
    text: ctx.i18n.language === "ru" ? "\u0412\u0435\u0440\u043D\u0443\u0442\u044C\u0441\u044F \u0432 \u043C\u0435\u043D\u044E" : "Back to menu",
    callback_data: "back_to_menu"
  }]);
  const header = ctx.i18n.t("rewards_history");
  const countInfo = `${ctx.i18n.t("total_rewards")}: ${rewards.length}`;
  const pageInfo = `${ctx.i18n.t("page")}: ${page + 1}/${totalPages}`;
  let searchInfo = "";
  if (isSearchResult) {
    searchInfo = `
${ctx.i18n.t("search_results", { uid: searchUserId })}`;
  }
  const message = `${header}${searchInfo}
${countInfo}
${pageInfo}

${rewardsList}`;
  if (ctx.callbackQuery) {
    await ctx.editMessageText(message, {
      parse_mode: "HTML",
      reply_markup: {
        inline_keyboard: keyboard
      }
    });
  } else {
    await ctx.reply(message, {
      parse_mode: "HTML",
      reply_markup: {
        inline_keyboard: keyboard
      }
    });
  }
}

// src/i18n/index.ts
import i18next from "i18next";

// src/i18n/translations.ts
var translations = {
  ru: {
    translation: {
      welcome: "\u041F\u0440\u0438\u0432\u0435\u0442! \u{1F44B}\n\n\u0414\u043E\u0431\u0440\u043E \u043F\u043E\u0436\u0430\u043B\u043E\u0432\u0430\u0442\u044C \u0432 upgifts. \u041F\u0440\u0438\u0433\u043B\u0430\u0448\u0430\u0439\u0442\u0435 \u0434\u0440\u0443\u0437\u0435\u0439 \u0438 \u0437\u0430\u0440\u0430\u0431\u0430\u0442\u044B\u0432\u0430\u0439\u0442\u0435 \u0432\u043C\u0435\u0441\u0442\u0435 \u0441 \u043D\u0430\u043C\u0438!",
      unknown_command: "\u041D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u0430\u044F \u043A\u043E\u043C\u0430\u043D\u0434\u0430. \u0418\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0439\u0442\u0435 /start \u0434\u043B\u044F \u043D\u0430\u0447\u0430\u043B\u0430 \u0440\u0430\u0431\u043E\u0442\u044B \u0441 \u0431\u043E\u0442\u043E\u043C.",
      referral_menu: "\u{1F4CA} \u0420\u0435\u0444\u0435\u0440\u0430\u043B\u044C\u043D\u0430\u044F \u0441\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043A\u0430\n\n\u041A\u043E\u043B\u0438\u0447\u0435\u0441\u0442\u0432\u043E \u0440\u0435\u0444\u0435\u0440\u0430\u043B\u043E\u0432: {{count}}\n\n\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u0434\u0435\u0439\u0441\u0442\u0432\u0438\u0435 \u043D\u0438\u0436\u0435:",
      referral_stats: "\u{1F4CA} \u0420\u0435\u0444\u0435\u0440\u0430\u043B\u044C\u043D\u0430\u044F \u0441\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043A\u0430",
      referral_count: "\u041A\u043E\u043B\u0438\u0447\u0435\u0441\u0442\u0432\u043E \u0440\u0435\u0444\u0435\u0440\u0430\u043B\u043E\u0432: {{count}}",
      choose_action: "\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u0434\u0435\u0439\u0441\u0442\u0432\u0438\u0435 \u043D\u0438\u0436\u0435:",
      my_referrals: "\u041C\u043E\u0438 \u0440\u0435\u0444\u0435\u0440\u0430\u043B\u044B",
      my_earnings: "\u041C\u043E\u0439 \u0437\u0430\u0440\u0430\u0431\u043E\u0442\u043E\u043A",
      referral_link: "\u0420\u0435\u0444\u0435\u0440\u0430\u043B\u044C\u043D\u0430\u044F \u0441\u0441\u044B\u043B\u043A\u0430",
      back: "\u041D\u0430\u0437\u0430\u0434",
      switch_language: "\u0421\u043C\u0435\u043D\u0438\u0442\u044C \u044F\u0437\u044B\u043A \u{1F310}",
      no_referrals: "\u0423 \u0432\u0430\u0441 \u043F\u043E\u043A\u0430 \u043D\u0435\u0442 \u0440\u0435\u0444\u0435\u0440\u0430\u043B\u043E\u0432. \u041E\u0442\u043F\u0440\u0430\u0432\u044C\u0442\u0435 \u0441\u0432\u043E\u044E \u0440\u0435\u0444\u0435\u0440\u0430\u043B\u044C\u043D\u0443\u044E \u0441\u0441\u044B\u043B\u043A\u0443 \u0434\u0440\u0443\u0437\u044C\u044F\u043C!",
      referrals_list: "\u{1F4CB} \u0421\u043F\u0438\u0441\u043E\u043A \u0432\u0430\u0448\u0438\u0445 \u0440\u0435\u0444\u0435\u0440\u0430\u043B\u043E\u0432:",
      earnings: "\u{1F4B0} \u0412\u0430\u0448 \u0437\u0430\u0440\u0430\u0431\u043E\u0442\u043E\u043A \u0441 \u0440\u0435\u0444\u0435\u0440\u0430\u043B\u043E\u0432:\n\n{{amount}} TON",
      your_link: "\u{1F517} \u0412\u0430\u0448\u0430 \u0440\u0435\u0444\u0435\u0440\u0430\u043B\u044C\u043D\u0430\u044F \u0441\u0441\u044B\u043B\u043A\u0430:\n\n{{link}}\n\n\u041E\u0442\u043F\u0440\u0430\u0432\u044C\u0442\u0435 \u044D\u0442\u0443 \u0441\u0441\u044B\u043B\u043A\u0443 \u0434\u0440\u0443\u0437\u044C\u044F\u043C \u0438 \u043F\u043E\u043B\u0443\u0447\u0430\u0439\u0442\u0435 \u0431\u043E\u043D\u0443\u0441\u044B \u0437\u0430 \u043A\u0430\u0436\u0434\u043E\u0433\u043E \u043F\u0440\u0438\u0433\u043B\u0430\u0448\u0435\u043D\u043D\u043E\u0433\u043E \u0434\u0440\u0443\u0433\u0430!",
      main_menu: "\u0413\u043B\u0430\u0432\u043D\u043E\u0435 \u043C\u0435\u043D\u044E:",
      language_changed: "\u042F\u0437\u044B\u043A \u0443\u0441\u043F\u0435\u0448\u043D\u043E \u0438\u0437\u043C\u0435\u043D\u0435\u043D \u043D\u0430 \u0440\u0443\u0441\u0441\u043A\u0438\u0439",
      choose_language: "\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u044F\u0437\u044B\u043A:",
      enter_app: "\u041F\u043E\u0436\u0430\u043B\u0443\u0439\u0441\u0442\u0430, \u0441\u043D\u0430\u0447\u0430\u043B\u0430 \u0432\u043E\u0439\u0434\u0438\u0442\u0435 \u0432 \u043F\u0440\u0438\u043B\u043E\u0436\u0435\u043D\u0438\u0435 \u0447\u0435\u0440\u0435\u0437 \u043A\u043D\u043E\u043F\u043A\u0443 \u043D\u0438\u0436\u0435:",
      login_button: "\u0412\u043E\u0439\u0442\u0438 \u0432 \u043F\u0440\u0438\u043B\u043E\u0436\u0435\u043D\u0438\u0435",
      app_link: "https://t.me/upgiftsbot?startapp",
      total_referrals: "\u0412\u0441\u0435\u0433\u043E \u0440\u0435\u0444\u0435\u0440\u0430\u043B\u043E\u0432",
      page: "\u0421\u0442\u0440\u0430\u043D\u0438\u0446\u0430",
      prev_page: "\xAB \u041D\u0430\u0437\u0430\u0434",
      next_page: "\u0412\u043F\u0435\u0440\u0435\u0434 \xBB",
      back_to_menu: "\u0412\u0435\u0440\u043D\u0443\u0442\u044C\u0441\u044F \u0432 \u043C\u0435\u043D\u044E",
      rewards_history: "\u0418\u0441\u0442\u043E\u0440\u0438\u044F \u0432\u043E\u0437\u043D\u0430\u0433\u0440\u0430\u0436\u0434\u0435\u043D\u0438\u0439",
      no_rewards: "\u0423 \u0432\u0430\u0441 \u043F\u043E\u043A\u0430 \u043D\u0435\u0442 \u0440\u0435\u0444\u0435\u0440\u0430\u043B\u044C\u043D\u044B\u0445 \u0432\u043E\u0437\u043D\u0430\u0433\u0440\u0430\u0436\u0434\u0435\u043D\u0438\u0439",
      search_by_uid: "\u041F\u043E\u0438\u0441\u043A \u043F\u043E ID \u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044F",
      search_prompt: "\u0412\u0432\u0435\u0434\u0438\u0442\u0435 ID \u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044F \u0434\u043B\u044F \u043F\u043E\u0438\u0441\u043A\u0430:",
      search_results: "\u0420\u0435\u0437\u0443\u043B\u044C\u0442\u0430\u0442\u044B \u043F\u043E\u0438\u0441\u043A\u0430 \u0434\u043B\u044F \u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044F ID: {{uid}}",
      clear_search: "\u041E\u0447\u0438\u0441\u0442\u0438\u0442\u044C \u043F\u043E\u0438\u0441\u043A",
      reward_record: "\u{1F538} {{date}}: {{amount}} TON - {{type}}",
      gift_sell: "\u041F\u0440\u043E\u0434\u0430\u0436\u0430 \u043F\u043E\u0434\u0430\u0440\u043A\u0430",
      total_rewards: "\u0412\u0441\u0435\u0433\u043E \u0432\u043E\u0437\u043D\u0430\u0433\u0440\u0430\u0436\u0434\u0435\u043D\u0438\u0439",
      search_uid_button: "\u041F\u043E\u0438\u0441\u043A \u043F\u043E ID",
      reward_details: "\u0414\u0435\u0442\u0430\u043B\u0438: {{details}}"
    }
  },
  en: {
    translation: {
      welcome: "Hello! \u{1F44B}\n\nWelcome to upgifts. Invite friends and earn with us!",
      unknown_command: "Unknown command. Use /start to begin working with the bot.",
      referral_menu: "\u{1F4CA} Referral Statistics\n\nNumber of referrals: {{count}}\n\nSelect an action below:",
      referral_stats: "\u{1F4CA} Referral Statistics",
      referral_count: "Number of referrals: {{count}}",
      choose_action: "Select an action below:",
      my_referrals: "My Referrals",
      my_earnings: "My Earnings",
      referral_link: "Referral Link",
      back: "Back",
      switch_language: "Change Language \u{1F310}",
      no_referrals: "You have no referrals yet. Send your referral link to friends!",
      referrals_list: "\u{1F4CB} List of your referrals:",
      earnings: "\u{1F4B0} Your earnings from referrals:\n\n{{amount}} TON",
      your_link: "\u{1F517} Your referral link:\n\n{{link}}\n\nSend this link to friends and receive bonuses for each invited friend!",
      main_menu: "Main menu:",
      language_changed: "Language successfully changed to English",
      choose_language: "Choose a language:",
      enter_app: "Please, first login in the application through the button below:",
      login_button: "Login to the application",
      app_link: "https://t.me/upgiftsbot?startapp",
      total_referrals: "Total referrals",
      page: "Page",
      prev_page: "\xAB Previous",
      next_page: "Next \xBB",
      back_to_menu: "Back to menu",
      rewards_history: "Rewards History",
      no_rewards: "You don't have any referral rewards yet",
      search_by_uid: "Search by user ID",
      search_prompt: "Enter user ID to search:",
      search_results: "Search results for user ID: {{uid}}",
      clear_search: "Clear search",
      reward_record: "\u{1F538} {{date}}: {{amount}} TON - {{type}}",
      gift_sell: "Gift sale",
      total_rewards: "Total rewards",
      search_uid_button: "Search by ID",
      reward_details: "Details: {{details}}"
    }
  }
};

// src/i18n/index.ts
async function initializeI18n() {
  await i18next.init({
    lng: "ru",
    fallbackLng: "ru",
    resources: translations,
    interpolation: {
      escapeValue: false
    }
  });
}
function getTranslation(lang, key, params) {
  return i18next.t(key, { lng: lang, ...params });
}

// src/handlers/language.ts
function setupLanguageHandlers(bot2) {
  bot2.hears([/^Сменить язык 🌐$/, /^Change Language 🌐$/], async (ctx) => {
    await ctx.reply(
      ctx.i18n.t("choose_language"),
      {
        reply_markup: {
          inline_keyboard: [
            [
              { text: "\u0420\u0443\u0441\u0441\u043A\u0438\u0439 \u{1F1F7}\u{1F1FA}", callback_data: "set_lang_ru" },
              { text: "English \u{1F1EC}\u{1F1E7}", callback_data: "set_lang_en" }
            ]
          ]
        }
      }
    );
  });
  bot2.action("set_lang_ru", async (ctx) => {
    if (!ctx.from) return;
    await setUserLanguage(ctx.from.id, "ru");
    ctx.i18n = {
      ...ctx.i18n,
      language: "ru",
      t: (key, params) => {
        return getTranslation("ru", key, params);
      }
    };
    await ctx.editMessageText("\u042F\u0437\u044B\u043A \u0443\u0441\u043F\u0435\u0448\u043D\u043E \u0438\u0437\u043C\u0435\u043D\u0435\u043D \u043D\u0430 \u0440\u0443\u0441\u0441\u043A\u0438\u0439");
    await ctx.reply(
      ctx.i18n.t("main_menu"),
      { reply_markup: mainKeyboard("ru") }
    );
  });
  bot2.action("set_lang_en", async (ctx) => {
    if (!ctx.from) return;
    await setUserLanguage(ctx.from.id, "en");
    ctx.i18n = {
      ...ctx.i18n,
      language: "en",
      t: (key, params) => {
        return getTranslation("en", key, params);
      }
    };
    await ctx.editMessageText("Language successfully changed to English");
    await ctx.reply(
      ctx.i18n.t("main_menu"),
      { reply_markup: mainKeyboard("en") }
    );
  });
}

// src/index.ts
if (!process.env.BOT_TOKEN) {
  console.error("BOT_TOKEN \u043D\u0435 \u0443\u043A\u0430\u0437\u0430\u043D \u0432 .env \u0444\u0430\u0439\u043B\u0435");
  process.exit(1);
}
var bot = new Telegraf(process.env.BOT_TOKEN);
async function start() {
  try {
    process.env.DEBUG = "telegraf:*";
    await initializeDatabase();
    console.log("\u0411\u0430\u0437\u0430 \u0434\u0430\u043D\u043D\u044B\u0445 \u0443\u0441\u043F\u0435\u0448\u043D\u043E \u043F\u043E\u0434\u043A\u043B\u044E\u0447\u0435\u043D\u0430");
    await initializeI18n();
    console.log("\u0421\u0438\u0441\u0442\u0435\u043C\u0430 \u043B\u043E\u043A\u0430\u043B\u0438\u0437\u0430\u0446\u0438\u0438 \u0438\u043D\u0438\u0446\u0438\u0430\u043B\u0438\u0437\u0438\u0440\u043E\u0432\u0430\u043D\u0430");
    bot.use(async (ctx, next) => {
      if (ctx.message && "text" in ctx.message) {
        console.log("\u041F\u043E\u043B\u0443\u0447\u0435\u043D\u043E \u0441\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u0435:", ctx.message.text);
      }
      return next();
    });
    bot.use(async (ctx, next) => {
      if (ctx.from) {
        const language = await getUserLanguage(ctx.from.id);
        ctx.i18n = {
          language: language || "en",
          t: (key, params) => {
            return getTranslation(language || "en", key, params);
          }
        };
      }
      return next();
    });
    setupCommands(bot);
    setupLanguageHandlers(bot);
    setupReferralHandlers(bot);
    bot.on("message", async (ctx) => {
      if (ctx.message && "text" in ctx.message && ctx.message.text.startsWith("/")) {
        await ctx.reply(ctx.i18n.t("unknown_command"));
      }
    });
    await bot.launch();
    console.log("\u0411\u043E\u0442 \u0443\u0441\u043F\u0435\u0448\u043D\u043E \u0437\u0430\u043F\u0443\u0449\u0435\u043D");
  } catch (error) {
    console.error("\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u0440\u0438 \u0437\u0430\u043F\u0443\u0441\u043A\u0435 \u0431\u043E\u0442\u0430:", error);
    process.exit(1);
  }
}
start();
process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));
