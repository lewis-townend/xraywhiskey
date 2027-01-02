import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  changeMyPassword, changeMyEmail, updateMyProfileDetails, confirmMyPassword, getMyProfile, getMyProfileMemberships,
  getMyPrivacyRequests, getSession, listMyRecruitmentNotifications, submitPrivacyRequest,
  signIn, signOut, signUp,
} from '../lib/supabase'
import type { PrivacyRequest, MemberProfile, RecruitmentNotification } from '../lib/supabase'
import BackToTop from '../components/BackToTop'
import { SiteFooter } from '../components/SiteChrome'

type ProfileRecord = Omit<MemberProfile, 'ranks'> & { [key: string]: any; ranks?: { name: string; sort_id: number; description?: string } | null }
type MembershipData = {
  userGroups: Array<{ user_groups?: { id: string; name: string; abbreviation: string } | null }>
  trainingGroups: Array<{ training_groups?: { id: string; name: string; abbreviation: string } | null }>
  permissions: string[]
  applications: Array<Record<string, any>>
}
const shown = (value: unknown) => value === null || value === undefined || value === '' ? 'Not provided' : String(value)
const dateText = (value: unknown) => value ? new Date(String(value)).toLocaleString() : 'Not recorded'
const lastOnlineText = (value: unknown) => {
  if (!value) return 'Not recorded'
  const timestamp = new Date(String(value)).getTime()
  if (!Number.isFinite(timestamp)) return 'Not recorded'
  const elapsedMinutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60000))
  if (elapsedMinutes < 1) return 'Just now'
  if (elapsedMinutes < 60) return `${elapsedMinutes}min Ago`
  const hours = Math.floor(elapsedMinutes / 60)
  if (hours < 24) return `${hours}hr Ago`
  const days = Math.floor(hours / 24)
  if (days < 30) return `${days}d Ago`
  const months = Math.floor(days / 30)
  if (months < 12) return `${months}m Ago`
  const years = Math.floor(months / 12)
  return `${years}yr Ago`
}
const Field = ({ label, value }: { label: string; value: unknown }) => <div className="profile-field"><span className="profile-field__label">{label}</span><span className="profile-field__value">{shown(value)}</span></div>

export default function ProfilePage() {
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login')
  const [authEmail, setAuthEmail] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [authDisplayName, setAuthDisplayName] = useState('')
  const [profile, setProfile] = useState<ProfileRecord | null>(null)
  const [memberships, setMemberships] = useState<MembershipData | null>(null)
  const [requests, setRequests] = useState<PrivacyRequest[]>([])
  const [notifications, setNotifications] = useState<RecruitmentNotification[]>([])
  const [requestType, setRequestType] = useState<'access' | 'erasure'>('access')
  const [details, setDetails] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [showEmailPrompt, setShowEmailPrompt] = useState(false)
  const [emailPassword, setEmailPassword] = useState('')
  const [revealedEmail, setRevealedEmail] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [editingProfile, setEditingProfile] = useState(false)
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [robloxId, setRobloxId] = useState('')
  const [discordId, setDiscordId] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [emailChangePassword, setEmailChangePassword] = useState('')

  async function load() {
    setLoading(true); setError('')
    try {
      const [member, history, memberData, alerts] = await Promise.all([getMyProfile(), getMyPrivacyRequests(), getMyProfileMemberships(), listMyRecruitmentNotifications()])
      if (!member) throw new Error('Please sign in to view your profile.')
      setProfile(member as ProfileRecord)
      setFirstName(member.first_name ?? '')
      setLastName(member.last_name ?? '')
      setDisplayName(member.display_name ?? '')
      setRobloxId(member.roblox_id ?? '')
      setDiscordId(member.discord_id ?? '')
      setRequests(history)
      setMemberships(memberData as MembershipData)
      setNotifications(alerts)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load your profile.')
    } finally { setLoading(false) }
  }
  useEffect(() => { if (getSession()) void load(); else setLoading(false) }, [])

  async function submitAuth(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    try {
      if (authMode === 'signup') {
        const result = await signUp(authEmail.trim(), authPassword, authDisplayName)
        if (result.access_token) { await load(); setNotice('Your account has been created.') }
        else { setNotice('Account created. Check your inbox for the email verification link, then return here to sign in.'); setAuthMode('login') }
      } else {
        await signIn(authEmail.trim(), authPassword)
        await load()
        setNotice('You are now signed in.')
      }
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not authenticate.') }
    finally { setBusy(false) }
  }
  async function logout() {
    setBusy(true)
    try { await signOut(); setProfile(null); setMemberships(null); setRequests([]); setNotifications([]); setNotice('You have been signed out.') }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not sign out.') }
    finally { setBusy(false) }
  }

  async function revealEmail(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('')
    try {
      const email = await confirmMyPassword(emailPassword)
      setRevealedEmail(email); setShowEmailPrompt(false); setEmailPassword('')
    } catch (e) { setError(e instanceof Error ? e.message : 'Password confirmation failed.') }
    finally { setBusy(false) }
  }
  async function saveProfileDetails(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    try {
      await updateMyProfileDetails({ display_name: displayName, first_name: firstName, last_name: lastName, roblox_id: robloxId, discord_id: discordId })
      await load()
      setEditingProfile(false)
      setNotice('Your profile details have been updated.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not update your profile.') }
    finally { setBusy(false) }
  }

  async function saveEmail(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    try {
      await changeMyEmail(emailChangePassword, newEmail.trim())
      setEmailChangePassword(''); setNewEmail('')
      setNotice('Your email change has been requested. Check your inbox to complete any required confirmation.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not update your email address.') }
    finally { setBusy(false) }
  }

  async function savePassword(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    if (newPassword !== confirmPassword) { setError('The new passwords do not match.'); setBusy(false); return }
    if (newPassword.length < 8) { setError('Choose a password with at least 8 characters.'); setBusy(false); return }
    try {
      await changeMyPassword(currentPassword, newPassword)
      setCurrentPassword(''); setNewPassword(''); setConfirmPassword('')
      setNotice('Your password has been changed.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not change your password.') }
    finally { setBusy(false) }
  }
  async function submitRequest(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    try {
      await submitPrivacyRequest(requestType, details); setDetails('')
      setNotice('Your request has been submitted. The community team will review it.')
      setRequests(await getMyPrivacyRequests())
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not submit your request.') }
    finally { setBusy(false) }
  }

  const userGroups = memberships?.userGroups.map(item => item.user_groups).filter(Boolean) ?? []
  const trainingGroups = memberships?.trainingGroups.map(item => item.training_groups).filter(Boolean) ?? []
  return <div className="wyrp-page page-enter profile-page"><main id="main-content" className="wyrp-main profile-main">
    <nav className="wyrp-breadcrumb"><a href="/">Home</a> / <a href="/xw">Community dashboard</a> / Profile</nav>
    <header className="profile-hero"><div><p className="wyrp-caption">COMMUNITY ACCOUNT</p><h1>Your profile</h1><p className="wyrp-lead">Your personal details, community membership and account settings — all in one place.</p></div>{profile && <div className="profile-identity"><span className="profile-identity__eyebrow">COMMUNITY ACCOUNT</span><strong>{profile.display_name || [profile.first_name, profile.last_name].filter(Boolean).join(' ') || 'Member account'}</strong><span>{profile.ranks?.name || 'Non Member'}</span></div>}</header>
    {loading ? <p>Loading your profile…</p> : !profile ? <section className="wyrp-panel"><h2>{authMode === 'login' ? 'Sign in' : 'Create your account'}</h2><p>{authMode === 'login' ? 'Sign in to access your profile and community services.' : 'Create your West Yorkshire Roleplay account.'}</p><div className="wyrp-button-row"><button type="button" className={authMode === 'login' ? 'wyrp-button' : 'wyrp-button wyrp-button--secondary'} onClick={() => { setAuthMode('login'); setError(''); setNotice('') }}>Sign in</button><button type="button" className={authMode === 'signup' ? 'wyrp-button' : 'wyrp-button wyrp-button--secondary'} onClick={() => { setAuthMode('signup'); setError(''); setNotice('') }}>Sign up</button></div><form onSubmit={submitAuth}>{authMode === 'signup' && <div className="wyrp-form-group"><label className="wyrp-label" htmlFor="auth-display-name">Display name</label><input id="auth-display-name" className="wyrp-input" required minLength={2} maxLength={60} autoComplete="name" value={authDisplayName} onChange={e => setAuthDisplayName(e.target.value)} /></div>}<div className="wyrp-form-group"><label className="wyrp-label" htmlFor="auth-email">Email address</label><input id="auth-email" className="wyrp-input" type="email" required autoComplete="email" value={authEmail} onChange={e => setAuthEmail(e.target.value)} /></div><div className="wyrp-form-group"><label className="wyrp-label" htmlFor="auth-password">Password</label><span className="wyrp-hint">Use at least 8 characters.</span><input id="auth-password" className="wyrp-input" type="password" required minLength={8} autoComplete={authMode === 'login' ? 'current-password' : 'new-password'} value={authPassword} onChange={e => setAuthPassword(e.target.value)} /></div>{error && <p className="wyrp-alert" role="alert">{error}</p>}{notice && <p className="wyrp-alert wyrp-alert--success" role="status">{notice}</p>}<button className="wyrp-button" disabled={busy}>{busy ? 'Please wait…' : authMode === 'login' ? 'Sign in' : 'Create account'}</button></form></section> : <>
      {error && <p className="wyrp-alert" role="alert">{error}</p>}
      {notice && <p className="wyrp-alert wyrp-alert--success" role="status">{notice}</p>}
      <div className="wyrp-button-row"><button type="button" className="wyrp-button wyrp-button--secondary" disabled={busy} onClick={() => void logout()}>Sign out</button></div>
      <section className="profile-section">
        <div className="profile-section__heading"><span className="profile-section__number">01</span><div><h2>Personal information</h2><p>How your identity appears across the community.</p></div></div>
        <div className="wyrp-button-row"><button type="button" className="wyrp-button" onClick={() => setEditingProfile(value => !value)}>{editingProfile ? 'Close editor' : 'Edit my profile'}</button></div>
        {editingProfile && <form className="wyrp-panel mt-4" onSubmit={saveProfileDetails}>
          <h3>Edit personal details</h3>
          <div className="wyrp-form-group"><label className="wyrp-label" htmlFor="profile-display-name">Display name</label><input id="profile-display-name" className="wyrp-input" required minLength={2} maxLength={60} value={displayName} onChange={e => setDisplayName(e.target.value)} /></div>
          <div className="wyrp-form-group"><label className="wyrp-label" htmlFor="profile-first-name">First name</label><input id="profile-first-name" className="wyrp-input" maxLength={80} value={firstName} onChange={e => setFirstName(e.target.value)} /></div>
          <div className="wyrp-form-group"><label className="wyrp-label" htmlFor="profile-last-name">Last name</label><input id="profile-last-name" className="wyrp-input" maxLength={80} value={lastName} onChange={e => setLastName(e.target.value)} /></div>
          <div className="wyrp-form-group"><label className="wyrp-label" htmlFor="profile-roblox-id">Roblox user ID</label><input id="profile-roblox-id" className="wyrp-input" maxLength={40} value={robloxId} onChange={e => setRobloxId(e.target.value)} /></div>
          <div className="wyrp-form-group"><label className="wyrp-label" htmlFor="profile-discord-id">Discord user ID</label><input id="profile-discord-id" className="wyrp-input" maxLength={40} value={discordId} onChange={e => setDiscordId(e.target.value)} /></div>
          <div className="wyrp-button-row"><button className="wyrp-button" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button><button type="button" className="wyrp-button wyrp-button--secondary" disabled={busy} onClick={() => setEditingProfile(false)}>Cancel</button></div>
        </form>}
        <Field label="Display name" value={profile.display_name} />
        <Field label="XW365 internal email" value={profile.internal_email} />
        <Field label="Force number" value={profile.force_number} />
        <Field label="Warrant number" value={profile.warrant_number} />
        <Field label="First name" value={profile.first_name} />
        <Field label="Last name" value={profile.last_name} />
        <Field label="Member ID" value={profile.id} />
        <Field label="Profile created" value={dateText(profile.created_at)} />
        <Field label="Last online" value={lastOnlineText(profile.last_online)} />
      </section>
      <section className="profile-section">
        <div className="profile-section__heading"><span className="profile-section__number">02</span><div><h2>Account security</h2><p>Manage the credentials used to access your account.</p></div></div>
        <div className="wyrp-form-group"><strong>Email address</strong><p>{revealedEmail ? revealedEmail : '••••••••••••••••'}</p>
          {!revealedEmail && !showEmailPrompt && <button type="button" className="wyrp-button" onClick={() => setShowEmailPrompt(true)}>Reveal email</button>}
          {showEmailPrompt && <form onSubmit={revealEmail}><label className="wyrp-label" htmlFor="email-confirm-password">Confirm your password to reveal your email</label><input id="email-confirm-password" className="wyrp-input" type="password" autoComplete="current-password" required value={emailPassword} onChange={e => setEmailPassword(e.target.value)} /><button className="wyrp-button" disabled={busy}>{busy ? 'Checking…' : 'Confirm and reveal'}</button> <button type="button" className="wyrp-button wyrp-button--secondary" onClick={() => { setShowEmailPrompt(false); setEmailPassword('') }}>Cancel</button></form>}
        </div>
        <p className="wyrp-hint">For security, your existing password cannot be viewed. Passwords are stored as one-way hashes, so nobody can reveal the original password.</p>
        <h3>Change email address</h3>
        <form onSubmit={saveEmail}>
          <div className="wyrp-form-group"><label className="wyrp-label" htmlFor="new-account-email">New email address</label><input id="new-account-email" className="wyrp-input" type="email" required value={newEmail} onChange={e => setNewEmail(e.target.value)} /></div>
          <div className="wyrp-form-group"><label className="wyrp-label" htmlFor="email-change-password">Confirm current password</label><input id="email-change-password" className="wyrp-input" type="password" required autoComplete="current-password" value={emailChangePassword} onChange={e => setEmailChangePassword(e.target.value)} /></div>
          <button className="wyrp-button" disabled={busy || !newEmail.trim()}>{busy ? 'Updating…' : 'Update email'}</button>
        </form>
        <h3>Change password</h3>
        <form onSubmit={savePassword}>
          <div className="wyrp-form-group"><label className="wyrp-label" htmlFor="current-password">Current password</label><input id="current-password" className="wyrp-input" type="password" autoComplete="current-password" required value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} /></div>
          <div className="wyrp-form-group"><label className="wyrp-label" htmlFor="new-password">New password</label><input id="new-password" className="wyrp-input" type="password" autoComplete="new-password" minLength={8} required value={newPassword} onChange={e => setNewPassword(e.target.value)} /></div>
          <div className="wyrp-form-group"><label className="wyrp-label" htmlFor="confirm-password">Confirm new password</label><input id="confirm-password" className="wyrp-input" type="password" autoComplete="new-password" minLength={8} required value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} /></div>
          <button className="wyrp-button" disabled={busy}>{busy ? 'Updating…' : 'Change password'}</button>
        </form>
      </section>
      <section className="profile-section">
        <div className="profile-section__heading"><span className="profile-section__number">03</span><div><h2>Community membership</h2><p>Your current role, organisational placement and access.</p></div></div>
        <Field label="Rank" value={`${profile.ranks?.name ?? 'Pending setup'}${profile.ranks?.abbreviation ? ` (${profile.ranks.abbreviation})` : ''}`} />
        <Field label="Rank description" value={profile.ranks?.description} />
        <Field label="Service" value={profile.services?.name} />
        <Field label="Service abbreviation" value={profile.services?.abbreviation} />
        <Field label="Division" value={profile.divisions?.name} />
        <Field label="Division abbreviation" value={profile.divisions?.abbreviation} />
        <Field label="Roblox user ID" value={profile.roblox_id} />
        <Field label="Discord user ID" value={profile.discord_id} />
        <Field label="Civilian score" value={profile.civ_score} />
        <h3>User groups</h3>{userGroups.length ? <ul className="profile-chip-list">{userGroups.map(group => <li key={group!.id}>{group!.name} <span>{group!.abbreviation}</span></li>)}</ul> : <p className="profile-empty">No user groups assigned.</p>}
        <h3>Training groups</h3>{trainingGroups.length ? <ul className="profile-chip-list">{trainingGroups.map(group => <li key={group!.id}>{group!.name} <span>{group!.abbreviation}</span></li>)}</ul> : <p className="profile-empty">No training groups assigned.</p>}
        <h3>Effective permissions</h3>{memberships?.permissions.length ? <ul className="profile-permission-list">{memberships.permissions.map(permission => <li key={permission}>{permission}</li>)}</ul> : <p className="profile-empty">No permissions currently assigned.</p>}
      </section>
      <section className="profile-section">
        <div className="profile-section__heading"><span className="profile-section__number">04</span><div><h2>Recruitment applications</h2><p>Review your application history and submitted information.</p></div></div>
        {memberships?.applications.length ? memberships.applications.map(application => <details key={application.id} className="profile-application"><summary><span><strong>Application · {application.stage}</strong><small>Submitted {dateText(application.created_at)}</small></span><span className="profile-expand-label">View details</span></summary>
          <Field label="Application reference" value={application.id} /><Field label="Stage" value={application.stage} />
          <Field label="Submitted" value={dateText(application.created_at)} /><Field label="Last updated" value={dateText(application.updated_at)} />
          <Field label="Closed" value={dateText(application.closed_at)} /><Field label="Interview date" value={dateText(application.interview_at)} />
          <Field label="Interview location" value={application.interview_location} /><Field label="Interview details" value={application.interview_details} />
          <h3>Your submitted answers</h3><pre className="wyrp-code profile-answer-data">{JSON.stringify(application.application_data ?? {}, null, 2)}</pre>
        </details>) : <p>No recruitment applications found.</p>}
      </section>
      <section className="profile-section">
        <div className="profile-section__heading"><span className="profile-section__number">05</span><div><h2>Account notifications</h2><p>Updates and messages sent to your account.</p></div></div>
        {notifications.length ? <div className="wyrp-table-wrap"><table className="wyrp-table"><thead><tr><th>Notification</th><th>Received</th><th>Read</th></tr></thead><tbody>{notifications.map(item => <tr key={item.id}><td><strong>{item.title}</strong><p>{item.message}</p></td><td>{dateText(item.created_at)}</td><td>{item.read_at ? 'Read' : 'Unread'}</td></tr>)}</tbody></table></div> : <p>No recruitment notifications have been recorded.</p>}
      </section>
      <section className="profile-section">
        <div className="profile-section__heading"><span className="profile-section__number">06</span><div><h2>Your data and privacy</h2><p>Understand and manage requests relating to your personal data.</p></div></div>
        <p>You can ask the community to provide a copy of personal information associated with your account, or request erasure. Submitting a request does not immediately delete your account or information. The team will review it and contact you if clarification is needed. Some information may need to be retained where there is a valid reason.</p>
        <form onSubmit={submitRequest}>
          <div className="wyrp-form-group"><label className="wyrp-label" htmlFor="request-type">Request type</label><select id="request-type" className="wyrp-select" value={requestType} onChange={e => setRequestType(e.target.value as 'access' | 'erasure')}><option value="access">Request a copy of my personal data</option><option value="erasure">Request erasure of my personal data</option></select></div>
          <div className="wyrp-form-group"><label className="wyrp-label" htmlFor="request-details">Additional details (optional)</label><textarea id="request-details" className="wyrp-textarea" maxLength={2000} rows={4} value={details} onChange={e => setDetails(e.target.value)} placeholder="Tell us anything that may help us process your request." /></div>
          <button className="wyrp-button" disabled={busy}>{busy ? 'Submitting…' : 'Submit privacy request'}</button>
        </form>
      </section>
      <section className="profile-section">
        <div className="profile-section__heading"><span className="profile-section__number">07</span><div><h2>Privacy request history</h2><p>Track previous requests submitted by you.</p></div></div>
        {requests.length ? <div className="wyrp-table-wrap"><table className="wyrp-table"><thead><tr><th>Request</th><th>Submitted</th><th>Status</th></tr></thead><tbody>{requests.map(request => <tr key={request.id}><td>{request.request_type === 'erasure' ? 'Personal data erasure' : 'Personal data access'}</td><td>{dateText(request.created_at)}</td><td><span className="wyrp-status">{request.status}</span></td></tr>)}</tbody></table></div> : <p>You have not submitted any privacy requests.</p>}
      </section>
    </>}
    <p className="wyrp-hint profile-footnote">Only information belonging to your own account is shown here. For urgent account-security concerns, contact the community team through an official channel.</p>
  </main><SiteFooter /><BackToTop /></div>
}
