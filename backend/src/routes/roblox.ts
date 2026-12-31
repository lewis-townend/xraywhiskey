import { Router } from 'express'
import { timingSafeEqual } from 'node:crypto'
import { rateLimit, ipKeyGenerator } from 'express-rate-limit'
import { env } from '../config/env.js'

const router = Router()

function validApiKey(candidate: string | undefined) {
  const expected = env.WYRP_ROBLOX_API_KEY
  if (!expected || !candidate) return false
  const a = Buffer.from(candidate)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

async function callSupabaseRpc(name: string, body: Record<string, unknown>) {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('Roblox API is not configured on the backend.')
  }

  const response = await fetch(`${env.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })

  const data = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error('The community database request failed.')
  }
  return data
}

router.use((req, res, next) => {
  if (!validApiKey(req.header('x-wyrp-api-key'))) {
    res.status(401).json({ success: false, message: 'Invalid API key.' })
    return
  }
  next()
})

// Roblox polls once per player every few seconds, so use a per-player
// limit rather than the much lower general website API limit.
const robloxUserLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 500,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => {
    const userId = String(req.body?.userId ?? '')
    return userId ? `roblox-user:${userId}` : `roblox-ip:${ipKeyGenerator(req.ip ?? '')}`
  },
})

router.use(robloxUserLimiter)

router.post('/permissions', async (req, res) => {
  const userId = String(req.body?.userId ?? '')
  if (!/^[0-9]{1,20}$/.test(userId)) {
    res.status(400).json({ success: false, message: 'A numeric Roblox UserId is required.' })
    return
  }

  try {
    const result = await callSupabaseRpc('get_roblox_permissions', {
      target_roblox_user_id: userId,
    })
    res.json({ success: true, member: result })
  } catch (error) {
    res.status(503).json({
      success: false,
      message: error instanceof Error ? error.message : 'Permission lookup failed.',
    })
  }
})

router.post('/notifications/claim', async (req, res) => {
  const userId = String(req.body?.userId ?? '')
  if (!/^[0-9]{1,20}$/.test(userId)) {
    res.status(400).json({ success: false, message: 'A numeric Roblox UserId is required.' })
    return
  }

  try {
    const notifications = await callSupabaseRpc('claim_roblox_notifications', {
      target_roblox_user_id: userId,
    })
    res.json({ success: true, notifications: Array.isArray(notifications) ? notifications : [] })
  } catch (error) {
    res.status(503).json({
      success: false,
      message: error instanceof Error ? error.message : 'Notification lookup failed.',
    })
  }
})

export default router
