import { Router } from 'express'
import jwt from 'jsonwebtoken'
import { z } from 'zod'

import { env } from '../config/env.js'
import { registerUser, loginUser } from '../services/authService.js'
import { authenticate } from '../middleware/authenticate.js'

const router = Router()

const cookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  sameSite: 'strict' as const,
  path: '/',
  maxAge: 24 * 60 * 60 * 1000,
}

const registerSchema = z.object({
  username: z.string().trim().min(3).max(30),
  email: z.string().trim().email().max(254),
  password: z.string().min(12).max(128),
})

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1).max(128),
})

function createToken(user: {
  id: number
  username: string
  role: string
}) {
  return jwt.sign(
    {
      username: user.username,
      role: user.role,
    },
    env.JWT_SECRET,
    {
      subject: String(user.id),
      expiresIn: '1d',
      issuer: 'west-yorkshire-roleplay',
      audience: 'wyr-web',
    }
  )
}

// Registration
router.post('/register', async (req, res) => {
  try {
    const parsed = registerSchema.safeParse(req.body)

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: 'Invalid registration details',
        errors: z.treeifyError(parsed.error),
      })
      return
    }

    const user = await registerUser(
      parsed.data.username,
      parsed.data.email,
      parsed.data.password
    )

    const token = createToken(user)

    res.cookie('access_token', token, cookieOptions)

    res.status(201).json({
      success: true,
      user,
    })
  } catch {
    res.status(409).json({
      success: false,
      message: 'Unable to create account',
    })
  }
})

// Login
router.post('/login', async (req, res) => {
  try {
    const parsed = loginSchema.safeParse(req.body)

    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: 'Invalid login details',
      })
      return
    }

    const user = await loginUser(
      parsed.data.email,
      parsed.data.password
    )

    if (!user) {
      res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      })
      return
    }

    const token = createToken(user)

    res.cookie('access_token', token, cookieOptions)

    res.json({
      success: true,
      user,
    })
  } catch {
    res.status(500).json({
      success: false,
      message: 'Unable to log in',
    })
  }
})

// Current authenticated user
router.get('/me', authenticate, (req, res) => {
  res.json({
    success: true,
    user: req.user,
  })
})

// Logout
router.post('/logout', (req, res) => {
  res.clearCookie('access_token', {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
  })

  res.json({
    success: true,
    message: 'Logged out successfully',
  })
})

export default router