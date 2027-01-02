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
  if (session) {
    const expiresAt = session.expires_at ?? ((Date.now() / 1000) + ((session as AuthSession & { expires_in?: number }).expires_in ?? 3600))
    localStorage.setItem(SESSION_KEY, JSON.stringify({ ...session, expires_at: expiresAt }))
  } else localStorage.removeItem(SESSION_KEY)
}

async function refreshSession(): Promise<AuthSession> {
  const current = getSession()
  if (!current?.refresh_token) {
    saveSession(null)
    throw new Error('Your session has expired. Please sign in again.')
  }
  try {
    const refreshed = await authRequest('token?grant_type=refresh_token', { refresh_token: current.refresh_token })
    const session = { ...refreshed, user: refreshed.user ?? current.user } as AuthSession
    saveSession(session)
    return getSession() as AuthSession
  } catch {
    saveSession(null)
    throw new Error('Your session has expired. Please sign in again.')
  }
}

async function getValidSession(): Promise<AuthSession> {
  const session = getSession()
  if (!session?.access_token) throw new Error('Please sign in to continue.')
  if (session.expires_at && session.expires_at <= Date.now() / 1000 + 60) return refreshSession()
  return session
}

async function authRequest(path: string, body?: unknown, token?: string, method = 'POST') {
  const { url, key } = config()
  const response = await fetch(`${url}/auth/v1/${path}`, {
    method,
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
  const rows = await restRequest('profiles?select=id,display_name,internal_email,force_number,warrant_number,rank_id,created_at,first_name,last_name,roblox_id,discord_id,service_id,division_id,last_online,civ_score,ranks(name,abbreviation,sort_id,description),services(name,abbreviation,desktop_colour),divisions(name,abbreviation)&id=eq.' + session.user.id)
  return rows[0] ?? null
}

export async function confirmMyPassword(password: string): Promise<string> {
  const email = getSession()?.user.email
  if (!email) throw new Error('Your account email is unavailable. Please sign in again.')
  await signIn(email, password)
  return email
}

export async function changeMyPassword(currentPassword: string, newPassword: string) {
  const email = await confirmMyPassword(currentPassword)
  const session = await getValidSession()
  await authRequest('user', { password: newPassword }, session.access_token, 'PUT')
  return email
}

export async function getMyProfileMemberships() {
  const session = await getValidSession()
  const [userGroups, trainingGroups, permissions, applications] = await Promise.all([
    restRequest('profile_user_groups?select=user_groups(id,name,abbreviation)&profile_id=eq.' + session.user.id),
    restRequest('profile_training_groups?select=training_groups(id,name,abbreviation)&profile_id=eq.' + session.user.id),
    getMyPermissions(),
    restRequest('recruitment_applications?select=id,stage,created_at,updated_at,closed_at,interview_at,interview_location,interview_details,application_data&applicant_profile_id=eq.' + session.user.id + '&order=created_at.desc'),
  ])
  return { userGroups, trainingGroups, permissions, applications }
}


export type CommunityRank = {
  id: string
  name: string
  abbreviation: string
  sort_id: number
  description: string
  is_system: boolean
  discord_member_rank_id: string
  discord_public_rank_id: string
  roblox_permission_level: number
}

export type CommunityMember = {
  id: string
  display_name: string
  first_name?: string | null
  last_name?: string | null
  rank_id: string | null
  roblox_id?: string | null
  created_at: string
  last_online?: string | null
  ranks?: { name: string; abbreviation?: string; sort_id: number } | null
  services?: { name: string } | null
  divisions?: { name: string } | null
}

async function restRequest(path: string, options: RequestInit = {}) {
  let session = await getValidSession()
  const { url, key } = config()
  const request = (token: string) => fetch(`${url}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: key,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
    },
  })
  let response = await request(session.access_token)
  if (response.status === 401) {
    session = await refreshSession()
    response = await request(session.access_token)
  }
  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    if (response.status === 401) throw new Error('Your session has expired. Please sign in again.')
    throw new Error(data.message || data.details || data.hint || 'The request could not be completed.')
  }
  // PostgREST can return 201/200 with an empty body when Prefer: return=minimal is used.
  // Do not call response.json() on an empty successful response.
  if (response.status === 204) return null
  const responseText = await response.text()
  if (!responseText.trim()) return null
  try {
    return JSON.parse(responseText)
  } catch {
    throw new Error('The server returned an unreadable response. Please try again.')
  }
}

export async function getMyPermissions(): Promise<string[]> {
  const session = getSession()
  if (!session?.access_token) return []
  return restRequest('rpc/get_my_permissions', {
    method: 'POST',
    body: '{}',
  }) as Promise<string[]>
}

export async function listRanks(): Promise<CommunityRank[]> {
  return restRequest('ranks?select=id,name,abbreviation,sort_id,description,is_system,discord_member_rank_id,discord_public_rank_id,roblox_permission_level&order=sort_id.asc,name.asc')
}

export async function listMembers(): Promise<CommunityMember[]> {
  return restRequest('profiles?select=id,display_name,rank_id,roblox_id,created_at,ranks(name,abbreviation,sort_id),services(name),divisions(name)&order=display_name.asc')
}


export type MemberProfileOptions = {
  services: Array<{ id: string; name: string; abbreviation: string }>
  divisions: Array<{ id: string; name: string; abbreviation: string; service_id: string | null }>
  userGroups: Array<{ id: string; name: string; abbreviation: string }>
  trainingGroups: Array<{ id: string; name: string; abbreviation: string }>
}
export type EditableMemberProfile = {
  id: string
  display_name: string
  first_name: string | null
  last_name: string | null
  email: string | null
  rank_id: string | null
  roblox_id: string | null
  discord_id: string | null
  service_id: string | null
  division_id: string | null
  last_online: string | null
  civ_score: number
  user_group_ids: string[]
  training_group_ids: string[]
}
export async function getMemberProfileOptions(): Promise<MemberProfileOptions> {
  const [services, divisions, userGroups, trainingGroups] = await Promise.all([
    restRequest('services?select=id,name,abbreviation&order=name.asc'),
    restRequest('divisions?select=id,name,abbreviation,service_id&order=name.asc'),
    restRequest('user_groups?select=id,name,abbreviation&order=name.asc'),
    restRequest('training_groups?select=id,name,abbreviation&order=name.asc'),
  ])
  return { services, divisions, userGroups, trainingGroups }
}
export async function getEditableMemberProfile(id: string): Promise<EditableMemberProfile> {
  const rows = await restRequest(`rpc/get_member_profile_admin`, { method: 'POST', body: JSON.stringify({ target_profile_id: id }) })
  return rows as EditableMemberProfile
}
function memberProfileUpdatePayload(profile: EditableMemberProfile, includeTrainingGroups: boolean) {
  const profileData: Record<string, unknown> = {
    display_name: [profile.first_name, profile.last_name].map(value => value?.trim()).filter(Boolean).join(' '),
    first_name: profile.first_name?.trim() || '',
    last_name: profile.last_name?.trim() || '',
    rank_id: profile.rank_id,
    roblox_id: profile.roblox_id?.trim() || '',
    discord_id: profile.discord_id?.trim() || '',
    service_id: profile.service_id,
    division_id: profile.division_id,
    civ_score: profile.civ_score,
    last_online: profile.last_online,
    user_group_ids: profile.user_group_ids,
  }
  if (includeTrainingGroups) profileData.training_group_ids = profile.training_group_ids
  return { target_profile_id: profile.id, profile_data: profileData }
}

export async function updateMemberProfileAdmin(profile: EditableMemberProfile) {
  return restRequest('rpc/update_member_profile_admin', {
    method: 'POST',
    body: JSON.stringify(memberProfileUpdatePayload(profile, false)),
  })
}

export async function updateMemberProfileHr(profile: EditableMemberProfile) {
  return restRequest('rpc/update_member_profile_hr', {
    method: 'POST',
    body: JSON.stringify(memberProfileUpdatePayload(profile, true)),
  })
}

export async function saveRank(rank: { name: string; abbreviation: string; sort_id: number; description: string; discord_member_rank_id: string; discord_public_rank_id: string; roblox_permission_level: number }, id?: string) {
  const path = id ? `ranks?id=eq.${id}` : 'ranks'
  const payload = { name: rank.name.trim(), abbreviation: rank.abbreviation.trim(), sort_id: rank.sort_id, description: rank.description.trim(), discord_member_rank_id: rank.discord_member_rank_id.trim(), discord_public_rank_id: rank.discord_public_rank_id.trim(), roblox_permission_level: rank.roblox_permission_level }
  return restRequest(path, {
    method: id ? 'PATCH' : 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify(id ? payload : { ...payload, is_system: false }),
  })
}

export async function deleteRank(id: string) {
  return restRequest(`ranks?id=eq.${id}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } })
}


export type CommunityConfiguration = {
  Services: Array<{ ID: string; Name: string; Abbreviation: string }>
  Divisions: Array<{ ID: string; Name: string; Abbreviation: string; ServiceID?: string | null }>
  UserGroups: Array<{ ID: string; Name: string; Abbreviation: string; Permissions?: string[] }>
  TrainingGroups: Array<{ ID: string; Name: string; Abbreviation: string }>
  Members: Array<Record<string, unknown>>
}

export async function exportCommunityConfiguration(): Promise<CommunityConfiguration> {
  return restRequest('rpc/export_community_config', { method: 'POST', body: '{}' })
}

export async function importCommunityConfiguration(configuration: CommunityConfiguration) {
  return restRequest('rpc/import_community_config', {
    method: 'POST',
    body: JSON.stringify({ config: configuration }),
  })
}


export type DiscordInvites = { members: string; public: string }

export async function getPublicDiscordInvites(): Promise<DiscordInvites> {
  const { url, key } = config()
  const response = await fetch(`${url}/rest/v1/rpc/get_public_discord_invites`, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: '{}',
  })
  if (!response.ok) throw new Error('Discord invite links could not be loaded.')
  const data = await response.json()
  return { members: data.members ?? '', public: data.public ?? '' }
}

export async function getMyMemberDiscordInvite(): Promise<string> {
  if (!getSession()) return ''
  return ((await restRequest('rpc/get_my_member_discord_invite', { method: 'POST', body: '{}' })) as string) || ''
}

export async function saveDiscordInvites(links: DiscordInvites) {
  return restRequest('rpc/update_discord_invites', {
    method: 'POST',
    body: JSON.stringify({ members_url: links.members.trim(), public_url: links.public.trim() }),
  })
}


export type MemberProfile = {
  id: string
  display_name: string
  internal_email?: string | null
  force_number?: number
  warrant_number?: string
  email?: string | null
  rank_id?: string | null
  ranks?: { name: string; abbreviation?: string; sort_id: number } | null
}
export type PrivacyRequest = {
  id: string
  request_type: 'access' | 'erasure'
  details: string
  status: 'submitted' | 'under_review' | 'completed' | 'declined'
  created_at: string
}
export async function updateMyProfileDetails(details: { display_name: string; first_name: string; last_name: string; roblox_id: string; discord_id: string }) {
  const session = await getValidSession()
  return restRequest(`profiles?id=eq.${session.user.id}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({
      display_name: details.display_name.trim(),
      first_name: details.first_name.trim(),
      last_name: details.last_name.trim(),
      roblox_id: details.roblox_id.trim() || null,
      discord_id: details.discord_id.trim() || null,
    }),
  })
}
export async function changeMyEmail(currentPassword: string, newEmail: string) {
  await confirmMyPassword(currentPassword)
  const session = await getValidSession()
  await authRequest('user', { email: newEmail }, session.access_token, 'PUT')
}

export async function updateMyDisplayName(displayName: string) {
  const session = await getValidSession()
  return restRequest(`profiles?id=eq.${session.user.id}`, {
    method: 'PATCH', headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ display_name: displayName.trim() }),
  })
}
export async function submitPrivacyRequest(requestType: 'access' | 'erasure', details: string) {
  return restRequest('rpc/submit_privacy_request', {
    method: 'POST', body: JSON.stringify({ request_type: requestType, details: details.trim() }),
  })
}
export async function getMyPrivacyRequests(): Promise<PrivacyRequest[]> {
  const session = await getValidSession()
  return restRequest(`privacy_requests?select=id,request_type,details,status,created_at&profile_id=eq.${session.user.id}&order=created_at.desc`)
}

export async function listPrivacyRequests(): Promise<(PrivacyRequest & { profile_id: string; profiles?: { display_name: string; email?: string } })[]> {
  return restRequest('privacy_requests?select=id,profile_id,request_type,details,status,created_at,profiles(display_name,email)&order=created_at.desc')
}
export async function setPrivacyRequestStatus(id: string, status: PrivacyRequest['status']) {
  return restRequest('rpc/update_privacy_request_status', {
    method: 'POST', body: JSON.stringify({ request_id: id, new_status: status }),
  })
}


export async function sendRobloxNotification(robloxUserId: string, style: number, title: string, description: string) {
  return restRequest('rpc/queue_roblox_notification', {
    method: 'POST',
    body: JSON.stringify({
      target_roblox_user_id: robloxUserId.trim(),
      notification_style: style,
      notification_title: title.trim(),
      notification_description: description.trim(),
    }),
  })
}


export async function linkRobloxMember(profileId: string, robloxUserId: string) {
  return restRequest('rpc/link_roblox_member', {
    method: 'POST',
    body: JSON.stringify({ target_profile_id: profileId, target_roblox_user_id: robloxUserId.trim() }),
  })
}


export type NewsArticle = {
  id: string
  title: string
  description: string
  cover_image_url: string
  body_markdown: string
  audience: 'public' | 'members'
  is_published: boolean
  created_at: string
  updated_at: string
}

export async function listNewsArticles(audience?: 'public' | 'members'): Promise<NewsArticle[]> {
  const { url, key } = config()
  const storedSession = getSession()
  const session = storedSession ? await getValidSession() : null
  const params = new URLSearchParams({
    select: 'id,title,description,cover_image_url,body_markdown,audience,is_published,created_at,updated_at',
    is_published: 'eq.true',
    order: 'created_at.desc',
  })
  if (audience) params.set('audience', `eq.${audience}`)
  const response = await fetch(`${url}/rest/v1/news_articles?${params}`, {
    headers: { apikey: key, ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}) },
  })
  if (!response.ok) throw new Error('Latest news could not be loaded.')
  return response.json()
}

export async function listAllNewsArticles(): Promise<NewsArticle[]> {
  return restRequest('news_articles?select=id,title,description,cover_image_url,body_markdown,audience,is_published,created_at,updated_at&order=created_at.desc')
}
export async function saveNewsArticle(article: Partial<NewsArticle> & Pick<NewsArticle, 'title' | 'description' | 'cover_image_url' | 'body_markdown' | 'audience' | 'is_published'>) {
  const payload = { title: article.title.trim(), description: article.description.trim(), cover_image_url: article.cover_image_url.trim(), body_markdown: article.body_markdown, audience: article.audience, is_published: article.is_published, updated_at: new Date().toISOString() }
  if (article.id) return restRequest(`news_articles?id=eq.${article.id}`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(payload) })
  const session = await getValidSession()
  return restRequest('news_articles', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ ...payload, created_by: session.user.id }) })
}
export async function deleteNewsArticle(id: string) {
  return restRequest(`news_articles?id=eq.${id}`, { method: 'DELETE' })
}


export type PermissionDefinition = {
  id: string
  permission_key: string
  description: string
  rank_ids: string[]
  user_group_ids: string[]
}
export type PermissionAuditEntry = {
  id: string
  actor_name: string
  action: string
  permission_key: string | null
  details: Record<string, unknown>
  created_at: string
}
export async function listPermissionCatalog(): Promise<PermissionDefinition[]> {
  return restRequest('rpc/list_permission_catalog', { method: 'POST', body: '{}' })
}
export async function savePermissionDefinition(permissionKey: string, description: string, id?: string) {
  return restRequest('rpc/save_permission_definition', {
    method: 'POST',
    body: JSON.stringify({ target_permission_id: id ?? null, new_permission_key: permissionKey.trim(), new_description: description.trim() }),
  })
}
export async function deletePermissionDefinition(id: string) {
  return restRequest('rpc/delete_permission_definition', { method: 'POST', body: JSON.stringify({ target_permission_id: id }) })
}
export async function setPermissionRankAssignments(id: string, rankIds: string[]) {
  return restRequest('rpc/set_permission_rank_assignments', { method: 'POST', body: JSON.stringify({ target_permission_id: id, target_rank_ids: rankIds }) })
}
export async function setPermissionGroupAssignments(id: string, groupIds: string[]) {
  return restRequest('rpc/set_permission_group_assignments', { method: 'POST', body: JSON.stringify({ target_permission_id: id, target_group_ids: groupIds }) })
}
export async function listPermissionAuditLog(): Promise<PermissionAuditEntry[]> {
  return restRequest('rpc/list_permission_audit_log', { method: 'POST', body: '{}' })
}


export type ProtectedAccountOption = {
  profile_id: string
  display_name: string
  rank_name: string
  is_super_admin: boolean
}
export async function listSuperAdminAccountOptions(): Promise<ProtectedAccountOption[]> {
  return restRequest('rpc/list_super_admin_account_options', { method: 'POST', body: '{}' })
}
export async function setSuperAdminAccount(profileId: string | null) {
  return restRequest('rpc/set_super_admin_account', {
    method: 'POST',
    body: JSON.stringify({ target_profile_id: profileId }),
  })
}


export type RecruitmentStage = 'draft' | 'submitted' | 'cot_review' | 'hr_review' | 'assessment' | 'interview' | 'accepted' | 'rejected'
export type RecruitmentApplication = {
  id: string
  applicant_profile_id: string
  applicant_name: string
  application_data: Record<string, unknown>
  stage: RecruitmentStage
  created_at: string
  updated_at: string
  closed_at: string | null
  interview_at: string | null
  interview_location: string
  interview_details: string
}
export type RecruitmentApplicationComment = {
  id: string
  author_profile_id: string
  author_name: string
  visibility: 'public' | 'hr_private'
  comment: string
  created_at: string
}
export type RecruitmentApplicationHistoryEntry = {
  id: string
  actor_profile_id: string | null
  actor_name: string
  from_stage: RecruitmentStage | null
  to_stage: RecruitmentStage
  note: string
  created_at: string
}
export type RecruitmentQuestion = {
  id: string
  label: string
  type: 'text' | 'textarea' | 'select'
  required: boolean
  options?: string[]
  service_ids?: string[]
  role_ids?: string[]
}
export type RecruitmentFormPage = {
  id: string
  title: string
  description: string
  questions: RecruitmentQuestion[]
}
export type RecruitmentRole = { id: string; name: string }
export type RecruitmentService = { id: string; name: string; roles: RecruitmentRole[] }
export type RecruitmentFormConfig = {
  services: RecruitmentService[]
  pages: RecruitmentFormPage[]
  declarations: Array<{ id: string; label: string; required: boolean; url?: string }>
  pipeline: Array<{ id: string; label: string }>
  updated_at?: string
}
export async function getRecruitmentFormConfig(): Promise<RecruitmentFormConfig> {
  return restRequest('rpc/list_recruitment_form_config', { method: 'POST', body: '{}' })
}
export async function saveRecruitmentFormConfig(config: RecruitmentFormConfig): Promise<void> {
  await restRequest('rpc/save_recruitment_form_config', { method: 'POST', body: JSON.stringify({ new_config: config }) })
}
export async function saveRecruitmentApplicationDraft(id: string | null, applicationData: Record<string, unknown>): Promise<string> {
  return restRequest('rpc/save_recruitment_application_draft', {
    method: 'POST', body: JSON.stringify({ target_application_id: id, application_data: applicationData }),
  })
}
export async function submitRecruitmentApplicationDraft(id: string, applicationData: Record<string, unknown>): Promise<string> {
  return restRequest('rpc/submit_recruitment_application_draft', {
    method: 'POST', body: JSON.stringify({ target_application_id: id, application_data: applicationData }),
  })
}
export async function submitRecruitmentApplication(applicationData: Record<string, unknown>): Promise<string> {
  return restRequest('rpc/submit_recruitment_application', {
    method: 'POST', body: JSON.stringify({ application_data: applicationData }),
  })
}
export async function submitRecruitmentAssessment(id: string, answers: Record<string, string>): Promise<void> {
  return restRequest('rpc/submit_recruitment_assessment', {
    method: 'POST', body: JSON.stringify({ target_application_id: id, answers }),
  })
}
export async function listRecruitmentApplications(): Promise<RecruitmentApplication[]> {
  return restRequest('rpc/list_recruitment_applications', { method: 'POST', body: '{}' })
}
export async function deleteRecruitmentApplication(id: string): Promise<void> {
  await restRequest('rpc/delete_recruitment_application', { method: 'POST', body: JSON.stringify({ target_application_id: id }) })
}
export async function scheduleRecruitmentInterview(id: string, scheduledAt: string, location: string, details: string) {
  return restRequest('rpc/schedule_recruitment_interview', {
    method: 'POST',
    body: JSON.stringify({
      target_application_id: id,
      scheduled_at: scheduledAt,
      meeting_location: location.trim(),
      applicant_instructions: details.trim(),
    }),
  })
}
export async function decideRecruitmentApplication(id: string, decision: 'accepted' | 'rejected', applicantMessage = '', reviewerNote = '') {
  return restRequest('rpc/decide_recruitment_application', {
    method: 'POST',
    body: JSON.stringify({
      target_application_id: id,
      decision,
      applicant_message: applicantMessage.trim(),
      reviewer_note: reviewerNote.trim(),
    }),
  })
}
export async function moveRecruitmentApplication(id: string, stage: RecruitmentStage, note = '') {
  return restRequest('rpc/move_recruitment_application', {
    method: 'POST', body: JSON.stringify({ application_id: id, new_stage: stage, transition_note: note }),
  })
}
export async function addRecruitmentApplicationComment(id: string, comment: string, visibility: 'public' | 'hr_private' = 'public') {
  return restRequest('rpc/add_recruitment_application_comment', {
    method: 'POST', body: JSON.stringify({ application_id: id, comment_text: comment, comment_visibility: visibility }),
  })
}
export async function listRecruitmentApplicationComments(id: string): Promise<RecruitmentApplicationComment[]> {
  return restRequest('rpc/list_recruitment_application_comments', {
    method: 'POST', body: JSON.stringify({ target_application_id: id }),
  })
}
export async function listRecruitmentApplicationHistory(id: string): Promise<RecruitmentApplicationHistoryEntry[]> {
  return restRequest('rpc/list_recruitment_application_history', {
    method: 'POST', body: JSON.stringify({ target_application_id: id }),
  })
}


export type RecruitmentNotification = {
  id: string
  application_id: string
  notification_type: 'stage_update' | 'public_comment' | 'interview_update' | 'reviewer_action'
  title: string
  message: string
  created_at: string
  read_at: string | null
  members_discord_url: string | null
  roblox_group_url: string | null
}
export async function listMyRecruitmentNotifications(): Promise<RecruitmentNotification[]> {
  return restRequest('rpc/list_my_recruitment_notifications', { method: 'POST', body: '{}' })
}
export async function markRecruitmentNotificationRead(id: string): Promise<boolean> {
  return restRequest('rpc/mark_recruitment_notification_read', {
    method: 'POST', body: JSON.stringify({ target_notification_id: id }),
  })
}


export async function updateHornbillServiceEmailEnding(serviceId: string, emailEnding: string): Promise<{ updated_profiles: number }> {
  return restRequest('rpc/hornbill_update_service_email_ending', { method: 'POST', body: JSON.stringify({ p_service_id: serviceId, p_email_ending: emailEnding }) })
}
export async function refreshAllXW365InternalEmails(): Promise<{ updated_profiles: number }> {
  return restRequest('rpc/hornbill_refresh_all_internal_emails', { method: 'POST', body: '{}' })
}

export type HornbillCountItem = {
  id: string
  name: string
  abbreviation?: string
  service_id?: string | null
  service_name?: string | null
  email_ending?: string | null
  desktop_colour?: 'blue' | 'green' | 'red' | 'purple' | 'grey'
  member_count: number
}
export type HornbillOverview = {
  member_count: number
  services: HornbillCountItem[]
  divisions: HornbillCountItem[]
  user_groups: HornbillCountItem[]
  training_groups: HornbillCountItem[]
  ranks: HornbillCountItem[]
}
export async function getHornbillOverview(): Promise<HornbillOverview> {
  return restRequest('rpc/get_hornbill_overview', { method: 'POST', body: '{}' }) as Promise<HornbillOverview>
}
export async function createHornbillOrganisationRecord(entity: 'services' | 'divisions' | 'user_groups' | 'training_groups', name: string, abbreviation: string, serviceId?: string) {
  return restRequest('rpc/create_hornbill_organisation_record', {
    method: 'POST',
    body: JSON.stringify({ p_entity: entity, p_name: name, p_abbreviation: abbreviation, p_service_id: serviceId ?? null }),
  })
}
export async function updateHornbillOrganisationRecord(entity: 'services' | 'divisions' | 'user_groups' | 'training_groups', id: string, name: string, abbreviation: string, serviceId?: string, desktopColour: 'blue' | 'green' | 'red' | 'purple' | 'grey' = 'grey'): Promise<void> {
  await restRequest('rpc/update_hornbill_organisation_record', { method: 'POST', body: JSON.stringify({ p_entity: entity, p_id: id, p_name: name, p_abbreviation: abbreviation, p_service_id: serviceId ?? null, p_desktop_colour: desktopColour }) })
}

export async function listHrMembers(): Promise<CommunityMember[]> {
  return restRequest('profiles?select=id,display_name,first_name,last_name,force_number,warrant_number,internal_email,rank_id,created_at,last_online,ranks(name,sort_id),services(name),divisions(name)&order=display_name.asc')
}

export type CommunityLibraryFolder = {
  id: string; name: string; parent_id: string | null; visibility: 'community' | 'restricted';
  allowed_rank_ids: string[]; allowed_user_group_ids: string[]; allowed_training_group_ids: string[]; allowed_service_ids: string[];
}
export type CommunityLibraryField = { id: string; label: string; type: 'text' | 'textarea' | 'select' | 'checkbox' | 'checklist'; required: boolean; options?: string[] }
export type CommunityLibraryItem = {
  id: string; folder_id: string | null; item_type: 'form' | 'document'; title: string; description: string;
  visibility: 'community' | 'restricted'; allowed_rank_ids: string[]; allowed_user_group_ids: string[];
  allowed_training_group_ids: string[]; allowed_service_ids: string[]; response_viewer_user_group_ids: string[]; responsible_user_group_ids: string[]; form_fields: CommunityLibraryField[]; published_url: string | null;
  is_published: boolean; created_at: string; updated_at: string;
}
export async function listCommunityLibraryFolders(): Promise<CommunityLibraryFolder[]> {
  return restRequest('community_library_folders?select=id,name,parent_id,visibility,allowed_rank_ids,allowed_user_group_ids,allowed_training_group_ids,allowed_service_ids&order=name.asc')
}
export async function listCommunityLibraryItems(): Promise<CommunityLibraryItem[]> {
  return restRequest('community_library_items?select=id,folder_id,item_type,title,description,visibility,allowed_rank_ids,allowed_user_group_ids,allowed_training_group_ids,allowed_service_ids,response_viewer_user_group_ids,responsible_user_group_ids,form_fields,published_url,is_published,created_at,updated_at&is_published=eq.true&order=created_at.desc')
}
export async function saveCommunityLibraryFolder(folder: Partial<CommunityLibraryFolder> & { name: string }): Promise<void> {
  const payload = { name: folder.name.trim(), parent_id: folder.parent_id ?? null, visibility: folder.visibility ?? 'community',
    allowed_rank_ids: folder.allowed_rank_ids ?? [], allowed_user_group_ids: folder.allowed_user_group_ids ?? [],
    allowed_training_group_ids: folder.allowed_training_group_ids ?? [], allowed_service_ids: folder.allowed_service_ids ?? [], created_by: getSession()?.user.id }
  await restRequest(folder.id ? 'community_library_folders?id=eq.' + folder.id : 'community_library_folders', {
    method: folder.id ? 'PATCH' : 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(payload),
  })
}
export async function saveCommunityLibraryItem(item: Partial<CommunityLibraryItem> & { item_type: 'form' | 'document'; title: string }): Promise<void> {
  const payload = { folder_id: item.folder_id ?? null, item_type: item.item_type, title: item.title.trim(), description: item.description?.trim() ?? '',
    visibility: item.visibility ?? 'community', allowed_rank_ids: item.allowed_rank_ids ?? [],
    allowed_user_group_ids: item.allowed_user_group_ids ?? [], allowed_training_group_ids: item.allowed_training_group_ids ?? [], allowed_service_ids: item.allowed_service_ids ?? [], response_viewer_user_group_ids: item.response_viewer_user_group_ids ?? [], responsible_user_group_ids: item.responsible_user_group_ids ?? [],
    form_fields: item.item_type === 'form' ? item.form_fields ?? [] : [], published_url: item.item_type === 'document' ? item.published_url : null,
    is_published: item.is_published ?? true, created_by: getSession()?.user.id }
  await restRequest(item.id ? 'community_library_items?id=eq.' + item.id : 'community_library_items', {
    method: item.id ? 'PATCH' : 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(payload),
  })
}
export async function deleteCommunityLibraryItem(id: string): Promise<void> {
  await restRequest('community_library_items?id=eq.' + id, { method: 'DELETE', headers: { Prefer: 'return=minimal' } })
}
export async function deleteCommunityLibraryFolder(id: string): Promise<void> {
  await restRequest('community_library_folders?id=eq.' + id, { method: 'DELETE', headers: { Prefer: 'return=minimal' } })
}
export async function submitCommunityLibraryForm(itemId: string, answers: Record<string, string>): Promise<void> {
  await restRequest('community_library_submissions', { method: 'POST', headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ item_id: itemId, applicant_profile_id: getSession()?.user.id, answers }) })
}
export async function listMyCommunityLibrarySubmissions(): Promise<CommunityFormSubmission[]> { return restRequest('rpc/list_my_community_library_submissions', { method: 'POST', body: '{}' }) }


export type CommunityLibrarySubmission = { id: string; applicant_profile_id: string; answers: Record<string, string>; submitted_at: string }
export async function listCommunityLibrarySubmissions(itemId: string): Promise<CommunityLibrarySubmission[]> {
  return restRequest('community_library_submissions?select=id,applicant_profile_id,answers,submitted_at&item_id=eq.' + itemId + '&order=submitted_at.desc')
}

export async function listMyCommunityUserGroupIds(): Promise<string[]> {
  const userId = getSession()?.user.id
  if (!userId) return []
  const rows = await restRequest('profile_user_groups?select=user_group_id&profile_id=eq.' + userId) as Array<{ user_group_id: string }>
  return rows.map((row: { user_group_id: string }) => row.user_group_id)
}

export type OutstandingCommunityForm = { item_id: string; title: string; description: string; assigned_profile_id: string | null; assigned_name: string | null; is_assigned_to_me: boolean }
export type CommunityFormAssignmentTarget = { profile_id: string; display_name: string }
export async function listMyOutstandingCommunityForms(): Promise<OutstandingCommunityForm[]> { return restRequest('rpc/list_my_outstanding_forms', { method: 'POST', body: '{}' }) }
export async function listCommunityFormAssignmentTargets(itemId: string): Promise<CommunityFormAssignmentTarget[]> { return restRequest('rpc/list_community_form_assignment_targets', { method: 'POST', body: JSON.stringify({ target_item_id: itemId }) }) }
export async function assignCommunityLibraryForm(itemId: string, profileId: string): Promise<void> { await restRequest('rpc/assign_community_library_form', { method: 'POST', body: JSON.stringify({ target_item_id: itemId, target_profile_id: profileId }) }) }
export async function getMyAssignedCommunityForm(itemId: string): Promise<CommunityLibraryItem | null> { const rows = await restRequest('rpc/get_my_assigned_community_form', { method: 'POST', body: JSON.stringify({ target_item_id: itemId }) }) as CommunityLibraryItem[]; return rows[0] ?? null }
export async function claimCommunityLibraryForm(itemId: string): Promise<void> { await assignCommunityLibraryForm(itemId, getSession()?.user.id ?? '') }

export type CommunityFormNotification = { id:string; submission_id:string; notification_type:'new_submission'|'status_update'|'comment'; title:string; message:string; created_at:string; read_at:string|null }
export async function listMyCommunityFormNotifications():Promise<CommunityFormNotification[]>{return restRequest('rpc/list_my_community_form_notifications',{method:'POST',body:'{}'})}
export async function markCommunityFormNotificationRead(id:string):Promise<boolean>{return restRequest('rpc/mark_community_form_notification_read',{method:'POST',body:JSON.stringify({target_notification_id:id})})}

export type CommunityFormSubmission = { id:string; item_id:string; title:string; description:string; form_fields:CommunityLibraryField[]; answers:Record<string,string>; submitted_at:string; status:'pending'|'in_progress'|'approved'|'rejected'; status_updated_at:string; can_update_status?:boolean; applicant_profile_id?:string; applicant_name?:string }
export type CommunityFormComment = { id:string; author_profile_id:string; author_name:string; visibility:'public'|'hr_private'; comment:string; created_at:string }
export async function listCommunityFormResponses():Promise<CommunityFormSubmission[]> { return restRequest('rpc/list_community_library_responses',{method:'POST',body:'{}'}) }
export async function updateCommunityFormResponseStatus(id:string,status:CommunityFormSubmission['status']):Promise<void>{ await restRequest('rpc/update_community_library_submission_status',{method:'POST',body:JSON.stringify({target_submission_id:id,new_status:status})}) }
export async function deleteCommunityFormSubmission(id:string):Promise<void>{ await restRequest('rpc/delete_community_library_submission',{method:'POST',body:JSON.stringify({target_submission_id:id})}) }
export async function listCommunityFormComments(id:string):Promise<CommunityFormComment[]>{return restRequest('rpc/list_community_library_submission_comments',{method:'POST',body:JSON.stringify({target_submission_id:id})})}
export async function addCommunityFormComment(id:string,comment:string,visibility:'public'|'hr_private'='public'):Promise<void>{await restRequest('rpc/add_community_library_submission_comment',{method:'POST',body:JSON.stringify({target_submission_id:id,comment_text:comment,comment_visibility:visibility})})}



export type EPNBNote = { id:string; user_id:string; title:string; content:string; category:string; is_pinned:boolean; created_at:string; updated_at:string }
export async function listEPNBNotes():Promise<EPNBNote[]> {
  return restRequest('epnb_notes?select=id,user_id,title,content,category,is_pinned,created_at,updated_at&order=updated_at.desc')
}
export async function saveEPNBNote(note:Partial<EPNBNote>&{title:string;content:string;category:string;is_pinned:boolean}):Promise<string> {
  const userId=getSession()?.user.id
  if(!userId) throw new Error('Please sign in to use ePNB.')
  const payload={user_id:userId,title:note.title.trim()||'Untitled note',content:note.content,category:note.category,is_pinned:note.is_pinned,updated_at:new Date().toISOString()}
  const rows=await restRequest(note.id?'epnb_notes?id=eq.'+note.id:'epnb_notes',{
    method:note.id?'PATCH':'POST',headers:{Prefer:'return=representation'},body:JSON.stringify(payload)
  })
  if(!rows?.[0]?.id) throw new Error('The notebook entry was not saved.')
  return rows[0].id
}
export async function deleteEPNBNote(id:string):Promise<void> {
  await restRequest('epnb_notes?id=eq.'+id,{method:'DELETE',headers:{Prefer:'return=minimal'}})
}

export type XW365Attachment = { id: string; file_name: string; content_type: string; byte_size: number; storage_path: string; created_at: string }
export type XW365Contact = { profile_id: string; display_name: string; internal_email: string }
export type XW365Message = {
  id: string; sender_profile_id: string; recipient_profile_id: string; is_cc?: boolean;
  sender_name: string; sender_email: string; recipient_name: string; recipient_email: string;
  subject: string; body: string; sent_at: string; read_at: string | null; mailbox: 'inbox' | 'sent' | 'archive' | 'spam' | 'trash' | 'starred'; is_starred?: boolean; attachments?: XW365Attachment[]; cc_profile_ids?: string[]
}
export async function searchXW365Directory(searchText = ''): Promise<XW365Contact[]> {
  return restRequest('rpc/xw365_directory', { method: 'POST', body: JSON.stringify({ search_text: searchText }) })
}
export async function listXW365Mailbox(mailbox: 'inbox' | 'sent' | 'archive' | 'spam' | 'trash' | 'starred'): Promise<XW365Message[]> {
  return restRequest('rpc/xw365_list_mailbox', { method: 'POST', body: JSON.stringify({ target_mailbox: mailbox }) })
}
export async function sendXW365Message(recipientProfileId: string, ccProfileIds: string[], subject: string, body: string, files: File[] = []): Promise<void> {
  const senderProfileId = getSession()?.user.id
  if (!senderProfileId) throw new Error('Please sign in to use XW365.')
  const rows = await restRequest('xw365_messages', { method: 'POST', headers: { Prefer: 'return=representation' },
    body: JSON.stringify({ sender_profile_id: senderProfileId, recipient_profile_id: recipientProfileId, cc_profile_ids: ccProfileIds, subject: subject.trim(), body: body.trim() }) })
  const messageId = rows?.[0]?.id
  if (files.length && !messageId) throw new Error('Message sent, but its attachments could not be linked.')
  for (const file of files) {
    if (file.size > 10 * 1024 * 1024) throw new Error(file.name + ' exceeds the 10 MB attachment limit.')
    const session = await getValidSession()
    const path = senderProfileId + '/' + messageId + '/' + crypto.randomUUID() + '-' + file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
    const { url, key } = config()
    const upload = await fetch(url + '/storage/v1/object/xw365-attachments/' + path.split('/').map(encodeURIComponent).join('/'), { method: 'POST', headers: { apikey: key, Authorization: 'Bearer ' + session.access_token, 'Content-Type': file.type || 'application/octet-stream', 'x-upsert': 'false' }, body: file })
    if (!upload.ok) throw new Error('Could not upload ' + file.name + '.')
    await restRequest('xw365_attachments', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ message_id: messageId, file_name: file.name, content_type: file.type || 'application/octet-stream', byte_size: file.size, storage_path: path }) })
  }
}
export async function permanentlyDeleteXW365Message(id: string): Promise<void> {
  await restRequest('rpc/xw365_permanently_delete_message', { method: 'POST', body: JSON.stringify({ target_message_id: id }) })
}
export async function updateXW365MessageState(id: string, options: { folder?: 'inbox'|'archive'|'spam'|'trash'; starred?: boolean; read?: boolean }): Promise<void> {
  await restRequest('rpc/xw365_update_message_state', { method: 'POST', body: JSON.stringify({ target_message_id:id, target_folder:options.folder ?? null, target_starred:options.starred ?? null, target_read:options.read ?? null }) })
}
export async function saveXW365Draft(id: string | null, recipientProfileId: string | null, ccProfileIds: string[], subject: string, body: string): Promise<string> {
  const profileId = getSession()?.user.id
  if (!profileId) throw new Error('Please sign in to use XW365.')
  const payload = { profile_id:profileId, recipient_profile_id:recipientProfileId, cc_profile_ids:ccProfileIds, subject, body, updated_at:new Date().toISOString() }
  if (id) { await restRequest('xw365_drafts?id=eq.'+id, { method:'PATCH', headers:{Prefer:'return=minimal'}, body:JSON.stringify(payload) }); return id }
  const rows = await restRequest('xw365_drafts', { method:'POST', headers:{Prefer:'return=representation'}, body:JSON.stringify(payload) })
  return rows[0].id
}
export async function listXW365Drafts(): Promise<Array<{id:string;recipient_profile_id:string|null;cc_profile_ids:string[];subject:string;body:string;updated_at:string}>> {
  return restRequest('xw365_drafts?select=id,recipient_profile_id,cc_profile_ids,subject,body,updated_at&order=updated_at.desc')
}
export async function deleteXW365Draft(id:string): Promise<void> {
  await restRequest('xw365_drafts?id=eq.'+id,{method:'DELETE',headers:{Prefer:'return=minimal'}})
}
export async function previewXW365Attachment(file:XW365Attachment): Promise<void> {
  if (!file.content_type.startsWith('image/') && file.content_type !== 'application/pdf') throw new Error('Preview is available for images and PDF files.')
  const tab = window.open('about:blank', '_blank')
  if (!tab) throw new Error('Allow pop-ups to preview this attachment.')
  try {
    const session=await getValidSession(), {url,key}=config()
    const response=await fetch(url+'/storage/v1/object/authenticated/xw365-attachments/'+file.storage_path.split('/').map(encodeURIComponent).join('/'),{headers:{apikey:key,Authorization:'Bearer '+session.access_token}})
    if(!response.ok) throw new Error('Could not preview attachment.')
    const blob=await response.blob(), objectUrl=URL.createObjectURL(blob)
    tab.location.href=objectUrl
  } catch(error) { tab.close(); throw error }
}
export async function downloadXW365Attachment(file:XW365Attachment): Promise<void> {
  const session=await getValidSession(), {url,key}=config()
  const response=await fetch(url+'/storage/v1/object/authenticated/xw365-attachments/'+file.storage_path.split('/').map(encodeURIComponent).join('/'),{headers:{apikey:key,Authorization:'Bearer '+session.access_token}})
  if(!response.ok) throw new Error('Could not download attachment.')
  const blob=await response.blob(), link=document.createElement('a'), objectUrl=URL.createObjectURL(blob)
  link.href=objectUrl; link.download=file.file_name; link.click(); URL.revokeObjectURL(objectUrl)
}
export async function markXW365MessageRead(id: string): Promise<void> {
  await restRequest('rpc/xw365_mark_message_read', { method: 'POST', body: JSON.stringify({ target_message_id: id }) })
}


export async function hasXW365DesktopPassword(): Promise<boolean> {
  const result = await restRequest('rpc/xw365_desktop_has_password', { method: 'POST', body: '{}' })
  return Boolean(result)
}
export async function setXW365DesktopPassword(password: string): Promise<void> {
  await restRequest('rpc/xw365_desktop_set_password', { method: 'POST', body: JSON.stringify({ new_password: password }) })
}
export async function loginXW365Desktop(email: string, password: string): Promise<boolean> {
  const { url, key } = config()
  const response = await fetch(url + '/rest/v1/rpc/xw365_desktop_login', {
    method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ login_email: email.trim().toLowerCase(), login_password: password }),
  })
  const result = await response.json().catch(() => false)
  if (!response.ok) throw new Error('Desktop sign-in is temporarily unavailable. Please try again.')
  return result === true
}

export type XW365Notification = {
  id: string; message_id: string; notification_type: 'new_message';
  title: string; message: string; created_at: string; read_at: string | null
}
export async function listMyXW365Notifications(): Promise<XW365Notification[]> {
  return restRequest('rpc/list_my_xw365_notifications', { method: 'POST', body: '{}' })
}
export async function markXW365NotificationRead(id: string): Promise<boolean> {
  return restRequest('rpc/mark_xw365_notification_read', { method: 'POST', body: JSON.stringify({ target_notification_id: id }) })
}

export async function updateNicheRecord(module:Exclude<NicheModule,'warnings'>,id:string,values:Record<string,string>):Promise<void>{
 const session=getSession()
 if(!session?.user.id)throw new Error('Please sign in to use NicheXW365.')
 const payload:Record<string,unknown>={...values}
 if(module==='people'){
  payload.display_name=[values.first_name,values.middle_names,values.surname].filter(Boolean).join(' ').trim()
  if(!payload.display_name)throw new Error('Enter at least a first name or surname.')
  payload.address=values.lka||''
 }
 await restRequest(nicheTables[module]+'?id=eq.'+encodeURIComponent(id),{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify(payload)})
}
export async function listNichePersonIncidents(personId:string):Promise<NicheRecord[]>{
 const safe=encodeURIComponent(personId)
 return await restRequest('nichexw365_incidents?select=id,incident_reference,incident_date,location,victim_person_id,defendant_person_id&or=(victim_person_id.eq.'+safe+',defendant_person_id.eq.'+safe+')&order=incident_date.desc') as NicheRecord[]
}
export type NicheRecord = { id:string; created_at?:string; [key:string]:any; warning_markers?:Array<{marker_code:string;reason:string;created_at:string}> }
export type NicheModule = 'people'|'crimes'|'incidents'|'intelligence'|'custody'|'evidence'|'warnings'
const nicheTables:Record<NicheModule,string>={people:'nichexw365_people',crimes:'nichexw365_crimes',incidents:'nichexw365_incidents',intelligence:'nichexw365_intelligence',custody:'nichexw365_custody',evidence:'nichexw365_evidence',warnings:'nichexw365_warning_markers'}
export async function searchNichePeople(field:'first_name'|'surname'|'maiden_name',name:string,dateOfBirth:string):Promise<NicheRecord[]>{
 if(!name.trim()||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(dateOfBirth))throw new Error('Enter a name and a valid date of birth.')
 const columns='id,display_name,first_name,middle_names,surname,maiden_name,lka,ethnicity,known_telephone_number,known_email,school_college,date_of_birth,address,notes,created_at,warning_markers:nichexw365_warning_markers(id,marker_code,reason,created_at,removed_at)'
 const filter='date_of_birth=eq.'+encodeURIComponent(dateOfBirth)+'&'+field+'=ilike.'+encodeURIComponent(name.trim())
 const rows=await restRequest('nichexw365_people?select='+columns+'&'+filter+'&order=created_at.desc') as NicheRecord[]
 return rows.map(r=>({...r,warning_markers:(r.warning_markers||[]).filter(w=>!w.removed_at)}))
}
export async function listNicheRecords(module:Exclude<NicheModule,'warnings'>):Promise<NicheRecord[]> {
 const select=module==='people'?'id,display_name,first_name,middle_names,surname,maiden_name,lka,ethnicity,known_telephone_number,known_email,school_college,date_of_birth,address,notes,created_at,warning_markers:nichexw365_warning_markers(id,marker_code,reason,created_at,removed_at)':'*'
 const rows=await restRequest(nicheTables[module]+'?select='+select+'&order=created_at.desc') as NicheRecord[]
 return module==='people'?rows.map(r=>({...r,warning_markers:(r.warning_markers||[]).filter(w=>!w.removed_at)})):rows
}
export async function createNicheRecord(module:NicheModule,values:Record<string,string>):Promise<void> {
 const profileId=getSession()?.user.id
 if(!profileId) throw new Error('Please sign in to use NicheXW365.')
 if(module==='warnings') {
  if(!values.reason?.trim()||values.reason.trim().length<5) throw new Error('A reason of at least five characters is required.')
  await restRequest(nicheTables.warnings,{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({...values,added_by:profileId})})
  return
 }
 const payload:Record<string,unknown>={...values,created_by:profileId}
 if(module==='people'){
  payload.display_name=[values.first_name,values.middle_names,values.surname].filter(Boolean).join(' ').trim()
  if(!payload.display_name)throw new Error('Enter at least a first name or surname.')
  payload.address=values.lka||''
 }
 if(module==='people'&&!payload.date_of_birth) delete payload.date_of_birth
 if(module==='incidents'&&payload.incident_date) payload.incident_date=new Date(String(payload.incident_date)).toISOString()
 if(module==='custody'&&payload.custody_date) payload.custody_date=new Date(String(payload.custody_date)).toISOString()
 await restRequest(nicheTables[module],{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify(payload)})
}
