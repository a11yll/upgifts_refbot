import mysql from 'mysql2/promise';
// Тип для пула соединений
let pool;
/**
 * Инициализация соединения с базой данных
 */
export async function initializeDatabase() {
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
export async function getUserById(userId) {
    const [rows] = await pool.query('SELECT * FROM users WHERE tgID = ?', [userId]);
    const users = rows;
    return users.length ? users[0] : null;
}
/**
 * Получение предпочтительного языка пользователя
 */
export async function getUserLanguage(userId) {
    const user = await getUserById(userId);
    return user ? user.language : null;
}
/**
 * Изменение предпочтительного языка пользователя
 */
export async function setUserLanguage(userId, language) {
    await pool.query('UPDATE users SET language = ? WHERE tgID = ?', [language, userId]);
}
export async function getUserReferrals(userId) {
    const user = await getUserById(userId);
    const [rows] = await pool.query('SELECT * FROM users WHERE link = ?', [user.uid]);
    return rows;
}
//# sourceMappingURL=connection.js.map