import { useEffect, useState } from 'react'
import { ArrowUpRight, Building2, ClipboardList, ShieldCheck } from 'lucide-react'
import { getMyPermissions, getMyProfile } from '../lib/supabase'

export default function StaffDashboard() {
  const [permissions, setPermissions] = useState<string[]>([])
  const [displayName, setDisplayName] = useState('staff member')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([getMyPermissions(), getMyProfile()])
      .then(([keys, profile]) => {
        setPermissions(keys)
        setDisplayName(profile?.display_name || 'staff member')
      })
      .catch(e => setError(e instanceof Error ? e.message : 'Could not load your staff access.'))
      .finally(() => setLoading(false))
  }, [])

  const has = (...keys: string[]) => keys.some(key => permissions.includes(key)) || permissions.includes('web.dev') || permissions.includes('super.admin')
  const canHr = has('hr.view', 'hr.reviewer', 'cot.reviewer', 'members.read', 'members.update')
  const canHornbill = has('hornbill.access', 'web.dev', 'super.admin', 'configuration.manage', 'usergroup.manage', 'permission.edit')
  const canPermissions = has('permission.edit', 'usergroup.manage')

  if (loading) return <main id="main-content" className="wyrp-main"><h1>Staff dashboard</h1><p>Loading your staff workspace…</p></main>

  return <main id="main-content" className="wyrp-main wyrp-main--wide page-enter">
    <p className="wyrp-caption">WEST YORKSHIRE ROLEPLAY · STAFF WORKSPACE</p>
    <h1>Staff dashboard</h1>
    <p className="wyrp-lead">Welcome, {displayName}. Open the workspace relevant to your responsibilities.</p>
    {error && <p className="wyrp-alert" role="alert">{error}</p>}
    {!error && !canHr && !canHornbill && <section className="wyrp-panel"><h2>No staff workspaces available</h2><p>Your account does not currently have access to the HR or Hornbill workspaces.</p><a className="wyrp-button wyrp-button--secondary" href="/account">Return to your account</a></section>}
    <div className="wyrp-grid">
      {canHr && <section className="wyrp-panel"><ClipboardList size={28} aria-hidden="true"/><h2>HR workspace</h2><p>Review Engageats applications and manage member records where your permissions allow.</p><div className="wyrp-button-row"><a className="wyrp-button" href="/hr/engageats">Engageats HR <ArrowUpRight size={17} className="inline"/></a><a className="wyrp-button wyrp-button--secondary" href="/hr/members">HR Members</a></div></section>}
      {canHornbill && <section className="wyrp-panel"><Building2 size={28} aria-hidden="true"/><h2>Hornbill</h2><p>Manage the community structure, services, divisions, groups and administrative settings.</p><div className="wyrp-button-row"><a className="wyrp-button" href="/hornbill">Open Hornbill <ArrowUpRight size={17} className="inline"/></a>{canPermissions && <a className="wyrp-button wyrp-button--secondary" href="/hornbill/permissions"><ShieldCheck size={17} className="inline"/> Permissions</a>}</div></section>}
    </div>
  </main>
}
