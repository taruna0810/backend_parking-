require('dotenv').config();
const bcrypt = require('bcryptjs');
const db     = require('./config/db');

(async () => {
  try {
    console.log('🌱  Seeding database...');

    // Hash admin password
    const salt     = await bcrypt.genSalt(10);
    const hashed   = await bcrypt.hash('Admin@123', salt);

    // Upsert admin
    await db.query(`
      INSERT INTO users (name, email, password, role)
      VALUES (?, ?, ?, 'admin')
      ON DUPLICATE KEY UPDATE password = VALUES(password)
    `, ['Super Admin', 'admin@parking.com', hashed]);

    console.log('✅  Admin user seeded  →  admin@parking.com / Admin@123');

    // Slots already in schema.sql; run schema first, then seed for admin.
    console.log('✅  Database seeded successfully!');
    process.exit(0);
  } catch (err) {
    console.error('❌  Seed error:', err.message);
    process.exit(1);
  }
})();
