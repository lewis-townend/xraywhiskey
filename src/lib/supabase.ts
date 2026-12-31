const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
const SESSION_KEY = 'wryrp.auth.session'

export type AuthSession = {
  access_token: string
  refresh_token: string
  expires_at?: number
  user: { id: string; email?: string }
}

function config() {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    throw new Error('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your environment.')
  }
  return { url: SUPABASE_URL.replace(/\/$/, ''), key: SUPABASE_KEY }
}

export function getSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    return raw ? JSON.parse(raw) as AuthSession : null
  } catch {
    return null
  }
}

function saveSession(session: AuthSession | null) {
  if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session))
  else localStorage.removeItem(SESSION_KEY)
}

async function authRequest(path: string, body?: unknown, token?: string) {
  const { url, key } = config()
  const response = await fetch(`${url}/auth/v1/${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: key,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body ?? {}),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.msg || data.message || data.error_description || 'Authentication request failed.')
  return data
}

export async function signUp(email: string, password: string, displayName: string) {
  const data = await authRequest('signup', {
    email,
    password,
    data: { display_name: displayName.trim() },
  })
  if (data.access_token) saveSession(data as AuthSession)
  return data
}

export async function signIn(email: string, password: string) {
  const data = await authRequest('token?grant_type=password', { email, password })
  saveSession(data as AuthSession)
  return data as AuthSession
}

export async function signOut() {
  const session = getSession()
  if (session?.access_token) {
    try {
      await authRequest('logout', {}, session.access_token)
    } finally {
      saveSession(null)
    }
  } else {
    saveSession(null)
  }
}

export async function getMyProfile() {
  const session = getSession()
  if (!session?.access_token) return null
  const { url, key } = config()
  const response = await fetch(`${url}/rest/v1/profiles?select=id,display_name,rank_id,ranks(name,sort_id)&id=eq.${session.user.id}`, {
    headers: { apikey: key, Authorization: `Bearer ${session.access_token}` },
  })
  if (!response.ok) throw new Error('Signed in, but the profile could not be loaded. Check that the database migration has been run.')
  const rows = await response.json()
  return rows[0] ?? null
}
