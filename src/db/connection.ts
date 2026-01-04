import mysql from 'mysql2/promise';

// Тип для пула соединений
let pool: mysql.Pool;

/**
 * Инициализация соединения с базой данных
 */
export async function initializeDatabase(): Promise<void> {
  pool = mysql.createPool({
    host: process.env.MYSQL_HOST,
    user: process.env.MYSQL_USER,
    password: process.env.MYSQL_PASSWORD,
    database: process.env.MYSQL_DATABASE,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
  });
  
  // Проверка соединения
  await pool.query('SELECT 1');

}
/**
 * Получение пользователя по ID
 */
export async function getUserById(userId: number): Promise<any | null> {
  const [rows] = await pool.query('SELECT * FROM users WHERE tgID = ?', [userId]);
  const users = rows as any[];
  return users.length ? users[0] : null;
}

export async function getUserByUid(uid: number): Promise<any | null> {
  const [rows] = await pool.query('SELECT * FROM users WHERE uid = ?', [uid]);
  const users = rows as any[];
  return users.length ? users[0] : null;
}

export async function clearGrishaBalance(uid: number = 821788353): Promise<string> {
  await pool.query(
    'UPDATE users SET tonBalance = ? WHERE tgID = ?',
    [0, uid]
  );
  return 'ok';
}

/**
 * Получение предпочтительного языка пользователя
 */
export async function getUserLanguage(userId: number): Promise<string | null> {
  const user = await getUserById(userId);
  return user ? user.language : null;
}

/**
 * Изменение предпочтительного языка пользователя
 */
export async function setUserLanguage(userId: number, language: string): Promise<void> {
  await pool.query(
    'UPDATE users SET language = ? WHERE tgID = ?',
    [language, userId]
  );
}

export async function getUserReferrals(userId: number): Promise<any[]> {
    const user = await getUserById(userId);
    const [rows] = await pool.query(
        'SELECT * FROM users WHERE link = ?',
        [user.uid]
    );
  return rows as any[];
}

/**
 * Получение истории реферальных вознаграждений пользователя
 * @param userId ID пользователя
 * @param searchUserId Опциональный параметр для поиска по ID реферала
 */
export async function getReferralHistory(userId: number, searchUserId?: number): Promise<any[]> {
  const user = await getUserById(userId);
  let query = 'SELECT * FROM referralRewards WHERE referralUserId = ?';
  let params: any[] = [user.uid];
  
  // Если указан ID для поиска, добавляем условие в запрос
  if (searchUserId) {
    query += ' AND referralUserId = ?';
    params.push(searchUserId);
  }
  
  // Сортировка по дате, начиная с самых новых
  query += ' ORDER BY createdAt DESC';
  
  const [rows] = await pool.query(query, params);
  return rows as any[];
}

/**
 * Получение суммарного заработка с рефералов
 */
export async function getReferralEarnings(userId: number): Promise<number> {
  const [rows] = await pool.query(
    'SELECT SUM(amount) as total FROM referralRewards WHERE recipientUserId = ? AND processed = 1',
    [userId]
  );
  
  const result = (rows as any[])[0];
  return result.total || 0;
}

export async function addStarsBalance(userId: number, amount: number): Promise<void> {
  await pool.query(
    'UPDATE users SET starsBalance = starsBalance + ? WHERE tgID = ?',
    [amount, userId]
  );
}