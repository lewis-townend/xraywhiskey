import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { ArrowUpRight, Building2, GraduationCap, Layers3, Plus, RefreshCw, ShieldCheck, Users, Award, Newspaper, UserCog } from 'lucide-react'
import { createHornbillOrganisationRecord, getHornbillOverview, getMyPermissions, refreshAllXW365InternalEmails, updateHornbillServiceEmailEnding, getMyProfile, listPermissionCatalog, signOut, type HornbillCountItem, type HornbillOverview, type PermissionDefinition } from '../lib/supabase'

type Tab = 'overview' | 'members' | 'services' | 'divisions' | 'user_groups' | 'training_groups'
const tabs: Array<{ id: Tab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'members', label: 'Members' },
  { id: 'services', label: 'Services' },
  { id: 'divisions', label: 'Divisions' },
  { id: 'user_groups', label: 'User groups' },
  { id: 'training_groups', label: 'Training groups' },
]
const entityLabels: Record<'services' | 'divisions' | 'user_groups' | 'training_groups', string> = {
  services: 'service', divisions: 'division', user_groups: 'user group', training_groups: 'training group',
}

function Distribution({ title, items }: { title: string; items: HornbillCountItem[] }) {
  const max = Math.max(1, ...items.map(item => item.member_count))
  return <section className="rounded-xl border border-slate-200 bg-white p-5">
    <h3 className="text-base font-extrabold text-slate-900">{title}</h3>
    {items.length ? <div className="mt-4 space-y-4">{items.map(item => <div key={item.id}>
      <div className="mb-1 flex items-center justify-between gap-3 text-sm"><span className="min-w-0 truncate font-semibold text-slate-700">{item.name}</span><strong className="tabular-nums text-slate-900">{item.member_count}</strong></div>
      <div className="h-2 overflow-hidden bg-slate-100"><div className="h-full bg-sky-700" style={{ width: `${Math.max(item.member_count ? 3 : 0, item.member_count / max * 100)}%` }} /></div>
    </div>)}</div> : <p className="mt-4 text-sm text-slate-500">Nothing has been configured yet.</p>}
  </section>
}

export default function HornbillDashboard() {
  const [overview, setOverview] = useState<HornbillOverview | null>(null)
  const [profile, setProfile] = useState<{ display_name?: string; ranks?: { name?: string; abbreviation?: string } } | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  async function refresh() {
    setLoading(true); setError('')
    try {
      const [myProfile, data] = await Promise.all([getMyProfile(), getHornbillOverview()])
      setProfile(myProfile); setOverview(data)
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not load Hornbill.') }
    finally { setLoading(false) }
  }
  useEffect(() => { void refresh() }, [])
  async function logout() { await signOut(); window.location.href = '/account' }
  if (loading) return <main className="wyrp-page page-enter member-workspace"><div className="member-workspace__content"><p>Loading Hornbill workspace…</p></div></main>
  if (error && !overview) return <main className="wyrp-page page-enter member-workspace"><div className="member-workspace__content"><section><h1>Hornbill unavailable</h1><p>{error}</p><a href="/account">Return to account</a></section></div></main>
  const actions = [
    { label: 'Manage ranks', description: 'Rank names, British abbreviations and platform identifiers.', href: '/hornbill/ranks', icon: Award },
    { label: 'Manage members', description: 'Member profiles, assignments and people administration.', href: '/hr/members', icon: UserCog },
    { label: 'Manage permissions', description: 'Permission catalogue and staff access.', href: '/hornbill/permissions', icon: ShieldCheck },
    { label: 'Engageats builder', description: 'Application stages, questions, services and roles.', href: '/hornbill/recruitment', icon: Users },
    { label: 'Manage services', description: 'Community services and internal email configuration.', href: '/hornbill?tab=services', icon: Building2 },
    { label: 'Manage divisions', description: 'Divisions and their parent services.', href: '/hornbill?tab=divisions', icon: Layers3 },
    { label: 'Manage groups', description: 'User groups and their permission assignments.', href: '/hornbill?tab=user_groups', icon: GraduationCap },
    { label: 'Manage training groups', description: 'Training group organisation and membership.', href: '/hornbill?tab=training_groups', icon: Users },
    { label: 'Manage news', description: 'Publish and maintain community news.', href: '/hornbill/news', icon: Newspaper },
  ]
  return <main className="wyrp-page page-enter member-workspace">
    <section className="member-workspace__hero">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-5 px-5 py-8 lg:px-8">
        <div><p className="text-xs font-bold tracking-[.22em] text-sky-300">WEST YORKSHIRE ROLEPLAY · ADMINISTRATION</p><h1 className="mt-2 text-4xl font-black tracking-tight">Hornbill</h1><p className="mt-2 max-w-2xl text-sm text-slate-300">Community operations, people and organisation management in one workspace.</p></div>
        <div className="flex flex-wrap items-center gap-3"><div className="border border-slate-700 px-4 py-2"><span className="block text-xs text-slate-400">Signed in as</span><strong className="text-sm">{profile?.display_name ?? 'Administrator'}</strong></div><button type="button" onClick={() => void refresh()} className="inline-flex min-h-11 items-center gap-2 border border-slate-600 px-4 text-sm font-bold hover:bg-slate-800"><RefreshCw size={16}/> Refresh</button><button type="button" onClick={() => void logout()} className="min-h-11 bg-white px-4 text-sm font-bold text-slate-950 hover:bg-slate-200">Sign out</button></div>
      </div>
    </section>
    <div className="member-workspace__content mx-auto max-w-7xl space-y-7 px-5 py-8 lg:px-8">
      {error && <div role="alert" className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}
      {overview && <>
        <section><p className="text-xs font-bold tracking-widest text-sky-800">WORKSPACE INFORMATION</p><h2 className="mt-1 text-2xl font-black">Welcome, {profile?.display_name ?? 'administrator'}</h2><p className="mt-1 text-sm text-slate-600">This page is an information overview. Use the dedicated buttons below to open each management workspace.</p><p className="mt-2 text-xs font-semibold text-slate-500">{profile?.ranks?.name ?? 'Community account'}{profile?.ranks?.abbreviation ? ` (${profile.ranks.abbreviation})` : ''}</p></section>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[{label:'Registered members',value:overview.member_count,icon:Users},{label:'Services',value:overview.services.length,icon:Building2},{label:'Divisions',value:overview.divisions.length,icon:Layers3},{label:'Groups',value:overview.user_groups.length+overview.training_groups.length,icon:GraduationCap}].map(card=><article key={card.label} className="border border-slate-200 bg-white p-5"><div className="flex items-center justify-between"><span className="text-sm font-semibold text-slate-500">{card.label}</span><card.icon size={20} className="text-sky-800"/></div><p className="mt-4 text-3xl font-black tabular-nums">{card.value}</p></article>)}</div>
        <div className="grid gap-5 lg:grid-cols-2"><Distribution title="Members by division" items={overview.divisions}/><Distribution title="Members by service" items={overview.services}/><Distribution title="Members by rank" items={overview.ranks}/><Distribution title="User-group membership" items={overview.user_groups}/></div>
        <section><div className="mb-4"><p className="text-xs font-bold tracking-widest text-sky-800">ADMINISTRATION TOOLS</p><h2 className="mt-1 text-2xl font-black">Manage the community</h2><p className="mt-1 text-sm text-slate-600">Every editing area is opened from its own button.</p></div><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{actions.map(item=><a key={item.href} href={item.href} className="flex min-h-32 flex-col justify-between border border-slate-200 bg-white p-5 hover:border-sky-700 hover:bg-sky-50"><div className="flex items-center justify-between"><item.icon size={21} className="text-sky-800"/><ArrowUpRight size={17}/></div><div><h3 className="font-bold">{item.label}</h3><p className="mt-1 text-sm font-normal text-slate-600">{item.description}</p></div></a>)}</div></section>
      </>}
    </div>
  </main>
}
