require('dotenv').config();
const mysql  = require('mysql2/promise');
const bcrypt = require('bcryptjs');

const DB_CONFIG = {
  host:             process.env.DB_HOST,
  port:             Number(process.env.DB_PORT),
  user:             process.env.DB_USER,
  password:         process.env.DB_PASSWORD,
  database:         process.env.DB_NAME,
  ssl:              process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
  multipleStatements: true,
};

const TABLES_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  name       VARCHAR(100)  NOT NULL,
  email      VARCHAR(150)  NOT NULL UNIQUE,
  password   VARCHAR(255)  NOT NULL,
  role       ENUM('user','admin') NOT NULL DEFAULT 'user',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_email (email),
  INDEX idx_role  (role)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS slots (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  slot_number VARCHAR(20)  NOT NULL UNIQUE,
  status      ENUM('available','occupied','maintenance') NOT NULL DEFAULT 'available',
  floor       VARCHAR(20)  NOT NULL DEFAULT 'Ground',
  slot_type   ENUM('standard','compact','handicap','ev') NOT NULL DEFAULT 'standard',
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_status (status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS bookings (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  user_id        INT         NOT NULL,
  slot_id        INT         NOT NULL,
  vehicle_number VARCHAR(20) NOT NULL,
  booking_date   DATE        NOT NULL,
  booking_time   TIME        NOT NULL,
  end_time       TIME        DEFAULT NULL,
  status         ENUM('active','completed','cancelled') NOT NULL DEFAULT 'active',
  created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)  ON DELETE CASCADE ON UPDATE CASCADE,
  FOREIGN KEY (slot_id) REFERENCES slots(id)  ON DELETE CASCADE ON UPDATE CASCADE,
  INDEX idx_user_id     (user_id),
  INDEX idx_slot_id     (slot_id),
  INDEX idx_booking_date(booking_date),
  INDEX idx_status      (status)
) ENGINE=InnoDB;
`;

const SLOTS_DATA = [
  ['A-01', 'Ground', 'standard'],
  ['A-02', 'Ground', 'standard'],
  ['A-03', 'Ground', 'standard'],
  ['A-04', 'Ground', 'compact'],
  ['A-05', 'Ground', 'handicap'],
  ['B-01', 'First',  'standard'],
  ['B-02', 'First',  'standard'],
  ['B-03', 'First',  'compact'],
  ['B-04', 'First',  'ev'],
  ['B-05', 'First',  'ev'],
  ['C-01', 'Second', 'standard'],
  ['C-02', 'Second', 'standard'],
  ['C-03', 'Second', 'standard'],
  ['C-04', 'Second', 'compact'],
  ['C-05', 'Second', 'handicap'],
];

(async () => {
  let conn;
  try {
    console.log('\n🔌  Connecting to Aiven MySQL…');
    conn = await mysql.createConnection(DB_CONFIG);
    console.log('✅  Connected!\n');

    // ── Create tables ──────────────────────────────────
    console.log('📦  Creating tables…');
    await conn.query(TABLES_SQL);
    console.log('    ✔ users');
    console.log('    ✔ slots');
    console.log('    ✔ bookings\n');

    // ── Seed slots (skip duplicates) ───────────────────
    console.log('🅿️   Inserting parking slots…');
    let inserted = 0;
    for (const [slot_number, floor, slot_type] of SLOTS_DATA) {
      const [dup] = await conn.query(
        'SELECT id FROM slots WHERE slot_number = ?', [slot_number]
      );
      if (dup.length === 0) {
        await conn.query(
          'INSERT INTO slots (slot_number, status, floor, slot_type) VALUES (?, ?, ?, ?)',
          [slot_number, 'available', floor, slot_type]
        );
        inserted++;
      }
    }
    console.log(`    ✔ ${inserted} slots inserted (${SLOTS_DATA.length - inserted} already existed)\n`);

    // ── Seed admin user ────────────────────────────────
    console.log('👤  Creating admin user…');
    const salt   = await bcrypt.genSalt(10);
    const hashed = await bcrypt.hash('Admin@123', salt);
    await conn.query(`
      INSERT INTO users (name, email, password, role)
      VALUES ('Super Admin', 'admin@parking.com', ?, 'admin')
      ON DUPLICATE KEY UPDATE password = VALUES(password)
    `, [hashed]);
    console.log('    ✔ admin@parking.com  /  Admin@123\n');

    // ── Summary ────────────────────────────────────────
    const [[{ users }]]    = await conn.query('SELECT COUNT(*) AS users    FROM users');
    const [[{ slots }]]    = await conn.query('SELECT COUNT(*) AS slots    FROM slots');
    const [[{ bookings }]] = await conn.query('SELECT COUNT(*) AS bookings FROM bookings');

    console.log('━'.repeat(45));
    console.log('🎉  Database setup complete!');
    console.log(`    Users    : ${users}`);
    console.log(`    Slots    : ${slots}`);
    console.log(`    Bookings : ${bookings}`);
    console.log('━'.repeat(45));
    console.log('\n🚀  Now run:  npm run dev\n');

    process.exit(0);
  } catch (err) {
    console.error('\n❌  Setup failed:', err.message);
    process.exit(1);
  } finally {
    if (conn) await conn.end();
  }
})();
