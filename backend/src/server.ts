import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { rateLimit } from 'express-rate-limit'
import cookieParser from 'cookie-parser'

import { env } from './config/env.js'
import { initialiseDatabase } from './database/schema.js'

import authRouter from './routes/auth.js'
import usersRouter from './routes/users.js'
import robloxRouter from './routes/roblox.js'

import { logger } from './middleware/logger.js'
import { errorHandler } from './middleware/errorHandler.js'

const app = express()

// Trust the single local forwarding proxy used by the development tunnel.
// Do not trust every forwarded hop, as that can allow spoofed client IPs.
app.set('trust proxy', 1)

// Initialise database
initialiseDatabase()

// Security middleware
app.use(helmet())

app.use(cors({
  origin: env.FRONTEND_URL,
  credentials: true,
}))

// Request parsing
app.use(express.json({ limit: '100kb' }))
app.use(cookieParser())

// Logging
app.use(logger)

// General website API rate limiting
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
})

// API routes
app.use('/api/auth', apiLimiter, authRouter)
app.use('/api/users', apiLimiter, usersRouter)
// Roblox has its own authenticated, per-player limiter in roblox.ts.
app.use('/api/roblox', robloxRouter)

// Error handling (must be last)
app.use(errorHandler)

// Start server
app.listen(env.PORT, '0.0.0.0', () => {
  console.log(`Backend listening on port ${env.PORT}`)
})
