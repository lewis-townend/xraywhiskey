import { db } from './database.js'

export function initialiseDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,

      roblox_username TEXT NOT NULL,

      service TEXT NOT NULL CHECK (
        service IN (
          'West Yorkshire Police',
          'Yorkshire Ambulance Service',
          'West Yorkshire Fire Service',
          'Force Control Room'
        )
      ),

      status TEXT NOT NULL DEFAULT 'pending' CHECK (
        status IN (
          'pending',
          'under_review',
          'interview',
          'accepted',
          'rejected'
        )
      ),

      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,

  username TEXT NOT NULL UNIQUE COLLATE NOCASE,

  email TEXT NOT NULL UNIQUE COLLATE NOCASE,

  password_hash TEXT NOT NULL,

  role TEXT NOT NULL DEFAULT 'applicant'
    CHECK (
      role IN (
        'applicant',
        'member',
        'recruitment',
        'service_management',
        'administrator',
        'super_administrator'
      )
    ),

  service TEXT,

  is_active INTEGER NOT NULL DEFAULT 1
    CHECK (is_active IN (0, 1)),

  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_users_role
ON users(role);
  `)

  console.log('Database tables initialised')
}