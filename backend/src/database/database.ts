import Database from 'better-sqlite3'
import { mkdirSync } from 'node:fs'
import path from 'node:path'

import { env } from '../config/env.js'

// Create database directory if it doesn't exist
const dataDirectory = path.join(process.cwd(), 'data')

mkdirSync(dataDirectory, { recursive: true })

// Connect to SQLite
const databasePath = path.join(dataDirectory, 'wyr.sqlite')

export const db = new Database(databasePath)

// Database configuration
db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')

console.log('SQLite database connected successfully')