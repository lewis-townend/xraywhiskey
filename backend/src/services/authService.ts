import bcrypt from 'bcryptjs'
import { db } from '../database/database.js'

export type UserRole =
  | 'applicant'
  | 'member'
  | 'recruitment'
  | 'service_management'
  | 'administrator'
  | 'super_administrator'

interface User {
  id: number
  username: string
  email: string
  password_hash: string
  role: UserRole
  is_active: number
}

export async function registerUser(
  username: string,
  email: string,
  password: string
) {
  const existingUser = db.prepare(`
    SELECT id FROM users
    WHERE username = ? OR email = ?
  `).get(username, email)

  if (existingUser) {
    throw new Error('Account details are already registered')
  }

  const passwordHash = await bcrypt.hash(password, 12)

  const result = db.prepare(`
    INSERT INTO users (
      username,
      email,
      password_hash,
      role
    )
    VALUES (?, ?, ?, 'applicant')
  `).run(username, email, passwordHash)

  return {
    id: Number(result.lastInsertRowid),
    username,
    email,
    role: 'applicant' as const,
  }
}

export async function loginUser(
  email: string,
  password: string
) {
  const user = db.prepare(`
    SELECT * FROM users
    WHERE email = ? COLLATE NOCASE
  `).get(email) as User | undefined

  if (!user || !user.is_active) {
    return null
  }

  const validPassword = await bcrypt.compare(
    password,
    user.password_hash
  )

  if (!validPassword) {
    return null
  }

  return {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
  }
}