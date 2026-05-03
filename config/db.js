const mysql = require('mysql2');
const dotenv = require('dotenv');
dotenv.config();

// SSL is required for Aiven cloud MySQL
const sslConfig = process.env.DB_SSL === 'true'
  ? { rejectUnauthorized: false }
  : false;

const pool = mysql.createPool({
  host:             process.env.DB_HOST     || 'localhost',
  port:             Number(process.env.DB_PORT) || 3306,
  user:             process.env.DB_USER     || 'root',
  password:         process.env.DB_PASSWORD || '',
  database:         process.env.DB_NAME     || 'defaultdb',
  waitForConnections: true,
  connectionLimit:  10,
  queueLimit:       0,
  timezone:         '+00:00',
  charset:          'utf8mb4',
  ssl:              sslConfig,
});

const promisePool = pool.promise();

pool.getConnection((err, connection) => {
  if (err) {
    console.error('❌  MySQL connection failed:', err.message);
    return;
  }
  console.log('✅  MySQL connected successfully');
  connection.release();
});

module.exports = promisePool;
