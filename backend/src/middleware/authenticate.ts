import type { Request, Response, NextFunction } from 'express'
import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import { db } from '../database/database.js'

export interface AuthUser {
  id: number
  username: string
  role: string
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser
    }
  }
}

export function authenticate(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const token = req.cookies?.access_token

  if (!token) {
    res.status(401).json({
      success: false,
      message: 'Authentication required',
    })
    return
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET)

    if (
      typeof decoded === 'string' ||
      typeof decoded.sub !== 'string' ||
      typeof decoded.username !== 'string' ||
      typeof decoded.role !== 'string' ||
      !Number.isInteger(Number(decoded.sub))
    ) {
      res.status(401).json({
        success: false,
        message: 'Invalid authentication token',
      })
      return
    }

    const currentUser = db.prepare(`
  SELECT id, username, role, is_active
  FROM users
  WHERE id = ?
`).get(Number(decoded.sub)) as {
  id: number
  username: string
  role: string
  is_active: number
} | undefined

if (!currentUser || !currentUser.is_active) {
  res.status(401).json({
    success: false,
    message: 'Account unavailable',
  })
  return
}

req.user = {
  id: currentUser.id,
  username: currentUser.username,
  role: currentUser.role,
}

next()

    next()
  } catch {
    res.status(401).json({
      success: false,
      message: 'Invalid or expired session',
    })
  }
}