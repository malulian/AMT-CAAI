const Database = require('better-sqlite3');
const path = require('path');
const bcrypt = require('bcryptjs');

const DB_PATH = path.join(__dirname, '..', 'data', 'logbook.db');

// Ensure data directory exists
const fs = require('fs');
const dataDir = path.dirname(DB_PATH);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const db = new Database(DB_PATH);

// Enable WAL mode for better concurrent access
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

function initializeDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE NOT NULL,
      full_name TEXT DEFAULT '',
      license_number TEXT DEFAULT '',
      license_type TEXT DEFAULT '',
      license_expiry TEXT DEFAULT '',
      company_name TEXT DEFAULT '',
      company_id TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      email TEXT DEFAULT '',
      address TEXT DEFAULT '',
      city TEXT DEFAULT '',
      specialization TEXT DEFAULT '',
      experience_years INTEGER DEFAULT 0,
      notes TEXT DEFAULT '',
      signature_image TEXT DEFAULT '',
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      record_date TEXT NOT NULL,
      client_name TEXT DEFAULT '',
      client_phone TEXT DEFAULT '',
      client_address TEXT DEFAULT '',
      client_city TEXT DEFAULT '',
      site_name TEXT DEFAULT '',
      equipment_type TEXT DEFAULT '',
      equipment_manufacturer TEXT DEFAULT '',
      equipment_model TEXT DEFAULT '',
      equipment_serial TEXT DEFAULT '',
      work_type TEXT DEFAULT '',
      work_description TEXT DEFAULT '',
      parts_used TEXT DEFAULT '',
      refrigerant_type TEXT DEFAULT '',
      refrigerant_amount REAL DEFAULT 0,
      refrigerant_action TEXT DEFAULT '',
      findings TEXT DEFAULT '',
      recommendations TEXT DEFAULT '',
      next_service_date TEXT DEFAULT '',
      start_time TEXT DEFAULT '',
      end_time TEXT DEFAULT '',
      status TEXT DEFAULT 'completed',
      signed INTEGER DEFAULT 0,
      signature_image TEXT DEFAULT '',
      client_signature TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS api_keys (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      key TEXT UNIQUE NOT NULL,
      name TEXT DEFAULT 'Default',
      active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );
  `);

  // Create default admin user if none exists
  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get();
  if (userCount.count === 0) {
    const hash = bcrypt.hashSync('admin123', 10);
    const result = db.prepare('INSERT INTO users (username, password) VALUES (?, ?)').run('admin', hash);
    db.prepare('INSERT INTO profiles (user_id, full_name) VALUES (?, ?)').run(result.lastInsertRowid, 'מנהל מערכת');
  }
}

initializeDatabase();

module.exports = db;
