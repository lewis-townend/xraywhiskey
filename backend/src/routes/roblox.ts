import { Router } from 'express'
import { timingSafeEqual } from 'node:crypto'
import { rateLimit, ipKeyGenerator } from 'express-rate-limit'
import { env } from '../config/env.js'

const router = Router()

type SupabaseProfile = {
  id: string
  display_name: string | null
  internal_email: string | null
  roblox_id?: string
}
type SupabaseMessage = {
  id: string
  sender_profile_id: string
  recipient_profile_id: string
  cc_profile_ids: string[] | null
  subject: string | null
  body: string | null
  sent_at: string
  read_at: string | null
  sender_deleted_at: string | null
  recipient_deleted_at: string | null
}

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
    throw new Error(`Supabase RPC ${name} returned HTTP ${response.status}: ${responseText.slice(0, 1000)}`)
  }

  if (!responseText) return null
  try {
    return JSON.parse(responseText)
  } catch {
    throw new Error(`Supabase RPC ${name} returned an invalid JSON response.`)
  }
}

async function callSupabaseRest<T>(resource: string, init: RequestInit = {}): Promise<T> {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('Roblox API is not configured on the backend.')
  }
  const headers = new Headers(init.headers)
  headers.set('apikey', env.SUPABASE_SERVICE_ROLE_KEY)
  headers.set('Authorization', `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`)
  headers.set('Content-Type', 'application/json')
  const response = await fetch(`${env.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/${resource}`, {
    ...init,
    headers,
  })
  const text = await response.text()
  if (!response.ok) {
    throw new Error(`Supabase mail request returned HTTP ${response.status}: ${text.slice(0, 500)}`)
  }
  return (text ? JSON.parse(text) : null) as T
}

async function getLinkedMember(userId: string): Promise<SupabaseProfile | null> {
  const params = new URLSearchParams({
    select: 'id,display_name,internal_email,roblox_id',
    roblox_id: `eq.${userId}`,
    limit: '2',
  })
  const profiles = await callSupabaseRest<SupabaseProfile[]>(`profiles?${params.toString()}`)
  return profiles.length === 1 ? profiles[0] : null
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

// XW365 endpoints use the same profiles and xw365_messages records as the website.
router.post('/mail/directory', async (req, res) => {
  const userId = String(req.body?.userId ?? '')
  const query = String(req.body?.query ?? '').trim().toLowerCase().slice(0, 80)
  if (!/^[0-9]{1,20}$/.test(userId)) {
    res.status(400).json({ success: false, message: 'A numeric Roblox UserId is required.' })
    return
  }
  try {
    const member = await getLinkedMember(userId)
    if (!member) {
      res.status(403).json({ success: false, message: 'This Roblox account is not linked to a WYRPC member profile.' })
      return
    }
    const params = new URLSearchParams({
      select: 'id,display_name,internal_email',
      order: 'display_name.asc',
      limit: '150',
    })
    const profiles = await callSupabaseRest<SupabaseProfile[]>(`profiles?${params.toString()}`)
    const contacts = profiles
      .filter((profile) => profile.id !== member.id)
      .filter((profile) => !query || `${profile.display_name ?? ''} ${profile.internal_email ?? ''}`.toLowerCase().includes(query))
      .slice(0, 30)
      .map((profile) => ({
        id: profile.id,
        name: profile.display_name || 'WYRPC Member',
        email: profile.internal_email || '',
      }))
    res.json({ success: true, contacts })
  } catch (error) {
    console.error('[WYRP Roblox] Mail directory lookup failed:', error)
    res.status(503).json({ success: false, message: 'The mail directory is unavailable.' })
  }
})

router.post('/mail/list', async (req, res) => {
  const userId = String(req.body?.userId ?? '')
  const folder = req.body?.folder === 'sent' ? 'sent' : 'inbox'
  if (!/^[0-9]{1,20}$/.test(userId)) {
    res.status(400).json({ success: false, message: 'A numeric Roblox UserId is required.' })
    return
  }
  try {
    const member = await getLinkedMember(userId)
    if (!member) {
      res.status(403).json({ success: false, message: 'This Roblox account is not linked to a WYRPC member profile.' })
      return
    }
    const params = new URLSearchParams({
      select: 'id,sender_profile_id,recipient_profile_id,cc_profile_ids,subject,body,sent_at,read_at,sender_deleted_at,recipient_deleted_at',
      or: `(sender_profile_id.eq.${member.id},recipient_profile_id.eq.${member.id},cc_profile_ids.cs.{${member.id}})`,
      order: 'sent_at.desc',
      limit: '100',
    })
    const rows = await callSupabaseRest<SupabaseMessage[]>(`xw365_messages?${params.toString()}`)
    const visible = rows.filter((message) => folder === 'sent'
      ? message.sender_profile_id === member.id && !message.sender_deleted_at
      : (message.recipient_profile_id === member.id || (message.cc_profile_ids ?? []).includes(member.id)) && !message.recipient_deleted_at)
    const profileIds = [...new Set(visible.flatMap((message) => [message.sender_profile_id, message.recipient_profile_id, ...(message.cc_profile_ids ?? [])]))]
    const profiles = profileIds.length
      ? await callSupabaseRest<SupabaseProfile[]>(`profiles?select=id,display_name,internal_email&id=in.(${profileIds.join(',')})`)
      : []
    const names = new Map(profiles.map((profile): [string, string] => [profile.id, profile.display_name || 'WYRPC Member']))
    res.json({
      success: true,
      messages: visible.map((message) => ({
        id: message.id,
        sender: names.get(message.sender_profile_id) ?? 'WYRPC Member',
        recipient: names.get(message.recipient_profile_id) ?? 'WYRPC Member',
        senderId: message.sender_profile_id,
        recipientId: message.recipient_profile_id,
        ccRecipients: (message.cc_profile_ids ?? []).map((id) => ({ id, name: names.get(id) ?? 'WYRPC Member' })),
        cc: (message.cc_profile_ids ?? []).map((id) => names.get(id) ?? 'WYRPC Member').join(', '),
        subject: message.subject || '(no subject)',
        body: message.body || '',
        sentAt: message.sent_at,
        read: Boolean(message.read_at),
        isSent: folder === 'sent',
      })),
    })
  } catch (error) {
    console.error('[WYRP Roblox] Mailbox lookup failed:', error)
    res.status(503).json({ success: false, message: 'The mailbox is unavailable.' })
  }
})

router.post('/mail/send', async (req, res) => {
  const userId = String(req.body?.userId ?? '')
  const recipientId = String(req.body?.recipientId ?? '')
  const subject = String(req.body?.subject ?? '').trim().slice(0, 180)
  const body = String(req.body?.body ?? '').trim().slice(0, 20000)
  const ccRecipientIds = Array.isArray(req.body?.ccRecipientIds) ? [...new Set(req.body.ccRecipientIds.map((id: unknown) => String(id)).filter((id: string) => /^[0-9a-f-]{36}$/i.test(id)))].slice(0, 30) : []
  if (!/^[0-9]{1,20}$/.test(userId) || !recipientId || !body) {
    res.status(400).json({ success: false, message: 'Choose a recipient and enter a message.' })
    return
  }
  try {
    const member = await getLinkedMember(userId)
    if (!member) {
      res.status(403).json({ success: false, message: 'This Roblox account is not linked to a WYRPC member profile.' })
      return
    }
    const recipients = await callSupabaseRest<Array<{ id: string }>>(
      `profiles?select=id&id=eq.${encodeURIComponent(recipientId)}&limit=1`,
    )
    if (!recipients.length || recipients[0].id === member.id || ccRecipientIds.includes(recipientId) || ccRecipientIds.includes(member.id)) {
      res.status(404).json({ success: false, message: 'Choose a valid To recipient and distinct Cc recipients.' })
      return
    }
    const ccProfiles = ccRecipientIds.length ? await callSupabaseRest<Array<{ id: string }>>(`profiles?select=id&id=in.(${ccRecipientIds.join(',')})`) : []
    if (ccProfiles.length !== ccRecipientIds.length) {
      res.status(400).json({ success: false, message: 'One or more Cc recipients could not be found.' })
      return
    }
    const inserted = await callSupabaseRest<Array<{ id: string }>>('xw365_messages', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        sender_profile_id: member.id,
        recipient_profile_id: recipientId,
        cc_profile_ids: ccRecipientIds,
        subject,
        body,
      }),
    })
    res.json({ success: true, sent: true, id: inserted[0]?.id })
  } catch (error) {
    console.error('[WYRP Roblox] Mail send failed:', error)
    res.status(503).json({ success: false, message: 'The message could not be sent.' })
  }
})

router.post('/mail/read', async (req, res) => {
  const userId = String(req.body?.userId ?? '')
  const messageId = String(req.body?.messageId ?? '')
  if (!/^[0-9]{1,20}$/.test(userId) || !messageId) {
    res.status(400).json({ success: false, message: 'A valid message is required.' })
    return
  }
  try {
    const member = await getLinkedMember(userId)
    if (!member) {
      res.status(403).json({ success: false, message: 'This Roblox account is not linked to a WYRPC member profile.' })
      return
    }
    const messages = await callSupabaseRest<Array<Pick<SupabaseMessage, 'id' | 'recipient_profile_id' | 'cc_profile_ids'>>>(
      `xw365_messages?id=eq.${encodeURIComponent(messageId)}&select=id,recipient_profile_id,cc_profile_ids&limit=1`,
    )
    const message = messages[0]
    if (!message || (message.recipient_profile_id !== member.id && !(message.cc_profile_ids ?? []).includes(member.id))) {
      res.status(404).json({ success: false, message: 'Message not found.' })
      return
    }
    await callSupabaseRest<null>(`xw365_messages?id=eq.${encodeURIComponent(messageId)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ read_at: new Date().toISOString() }),
    })
    res.json({ success: true, read: true })
  } catch (error) {
    console.error('[WYRP Roblox] Mail read update failed:', error)
    res.status(503).json({ success: false, message: 'The message could not be updated.' })
  }
})

export default router
