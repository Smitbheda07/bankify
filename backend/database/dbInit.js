const db = require('../config/db');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const initDb = async () => {
  if (!process.env.DATABASE_URL) {
    console.warn('Skipping database migration: DATABASE_URL is not set.');
    return;
  }

  try {
    console.log('Initializing database schema...');

    // 1. Create users table
    await db.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        full_name VARCHAR(255) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        phone VARCHAR(50),
        address TEXT,
        account_number VARCHAR(20) UNIQUE NOT NULL,
        account_type VARCHAR(50) DEFAULT 'Savings',
        balance DECIMAL(15, 2) DEFAULT 10000.00,
        status VARCHAR(20) DEFAULT 'Active',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log('✓ Users table ready.');

    // 2. Create transactions table
    await db.query(`
      CREATE TABLE IF NOT EXISTS transactions (
        id SERIAL PRIMARY KEY,
        sender_account VARCHAR(20),
        receiver_account VARCHAR(20),
        amount DECIMAL(15, 2) NOT NULL,
        note VARCHAR(255),
        status VARCHAR(20) DEFAULT 'Completed',
        receiver_notified BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
    
    // Safety check: Alter table to add column if it already exists in Supabase
    await db.query(`
      ALTER TABLE transactions 
      ADD COLUMN IF NOT EXISTS receiver_notified BOOLEAN DEFAULT FALSE;
    `);
    console.log('✓ Transactions table ready.');

    // 3. Create admins table
    await db.query(`
      CREATE TABLE IF NOT EXISTS admins (
        id SERIAL PRIMARY KEY,
        username VARCHAR(255) UNIQUE NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        role VARCHAR(50) DEFAULT 'Admin'
      );
    `);
    console.log('✓ Admins table ready.');

    // 4. Seed default admin if not exists
    const adminEmail = process.env.ADMIN_EMAIL || 'smitbheda07@gmail.com';
    const adminPassword = process.env.ADMIN_PASSWORD || 'Smit@7434';
    const adminUsername = adminEmail.split('@')[0];

        const adminCheck = await db.query('SELECT * FROM admins WHERE email = $1', [adminEmail]);

    if (adminCheck.rows.length === 0) {
      console.log('Seeding default administrator account...');
      const hashedPassword = await bcrypt.hash(adminPassword, 10);
      await db.query(
        'INSERT INTO admins (username, email, password, role) VALUES ($1, $2, $3, $4)',
        [adminUsername, adminEmail, hashedPassword, 'Admin']
      );
      console.log(`✓ Default admin account created: ${adminEmail}`);
    } else {
      console.log('Updating default administrator credentials in database...');
      const hashedPassword = await bcrypt.hash(adminPassword, 10);
      await db.query(
        'UPDATE admins SET username = $1, password = $2, role = $3 WHERE email = $4',
        [adminUsername, hashedPassword, 'Admin', adminEmail]
      );
      console.log('✓ Default admin account credentials synchronized.');
    }

    console.log('Database initialization completed successfully.');
  } catch (error) {
    console.error('Error initializing database:', error);
    throw error;
  }
};

module.exports = initDb;
