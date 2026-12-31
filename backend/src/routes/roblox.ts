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

  const responseText = await response.text()
  if (!response.ok) {
    // Log the upstream status and response for diagnosis, without logging credentials.
    throw new Error(`Supabase RPC ${name} returned HTTP ${response.status}: ${responseText.slice(0, 1000)}`)
  }

  if (!responseText) return null
  try {
    return JSON.parse(responseText)
  } catch {
    throw new Error(`Supabase RPC ${name} returned an invalid JSON response.`)
  }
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
    console.error('[WYRP Roblox] Permission lookup failed:', error)
    res.status(503).json({ success: false, message: 'Permission lookup failed.' })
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
    console.error('[WYRP Roblox] Notification claim failed:', error)
    res.status(503).json({ success: false, message: 'Notification lookup failed.' })
  }
})

export default router
