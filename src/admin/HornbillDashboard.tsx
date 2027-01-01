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
  const initialTab = new URLSearchParams(window.location.search).get('tab') as Tab | null
  const [tab, setTab] = useState<Tab>(tabs.some(item => item.id === initialTab) ? initialTab! : 'overview')
  const [overview, setOverview] = useState<HornbillOverview | null>(null)
  const [permissions, setPermissions] = useState<string[]>([])
  const [profile, setProfile] = useState<{ display_name?: string; ranks?: { name?: string; abbreviation?: string } } | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [name, setName] = useState('')
  const [abbreviation, setAbbreviation] = useState('')
  const [serviceEmailEnding, setServiceEmailEnding] = useState('xw365.internal')
  const [serviceId, setServiceId] = useState('')
  const [permissionCatalog, setPermissionCatalog] = useState<PermissionDefinition[]>([])
  const [selectedPermissionKeys, setSelectedPermissionKeys] = useState<string[]>([])

  const can = (key: string) => permissions.includes(key) || permissions.includes('web.dev') || permissions.includes('super.admin')
  const canCreate = tab === 'services' || tab === 'divisions'
    ? can('configuration.manage')
    : tab === 'user_groups'
      ? can('usergroup.manage') || can('usergroup.create')
      : tab === 'training_groups' ? can('traininggroup.manage') : false

  async function refresh() {
    setLoading(true); setError('')
    try {
      const [myPermissions, myProfile, data] = await Promise.all([getMyPermissions(), getMyProfile(), getHornbillOverview()])
      const catalog = myPermissions.includes('usergroup.manage') || myPermissions.includes('permission.edit') || myPermissions.includes('web.dev') || myPermissions.includes('super.admin')
        ? await listPermissionCatalog()
        : []
      setPermissions(myPermissions); setProfile(myProfile); setOverview(data); setPermissionCatalog(catalog)
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not load Hornbill.') }
    finally { setLoading(false) }
  }
  useEffect(() => { void refresh() }, [])

  function changeTab(next: Tab) {
    setTab(next); setFormOpen(false); setError(''); setNotice(''); setSelectedPermissionKeys([])
    const url = new URL(window.location.href)
    if (next === 'overview') url.searchParams.delete('tab')
    else url.searchParams.set('tab', next)
    window.history.replaceState(null, '', url)
  }

  async function submitCreate(event: FormEvent) {
    event.preventDefault()
    if (!['services', 'divisions', 'user_groups', 'training_groups'].includes(tab) || !canCreate) return
    setBusy(true); setError(''); setNotice('')
    try {
      const created = await createHornbillOrganisationRecord(tab as 'services' | 'divisions' | 'user_groups' | 'training_groups', name, abbreviation, tab === 'divisions' ? serviceId : undefined, tab === 'user_groups' ? selectedPermissionKeys : []) as { id?: string }
      if (tab === 'services' && created?.id) await updateHornbillServiceEmailEnding(created.id, serviceEmailEnding)
      setName(''); setAbbreviation(''); setServiceId(''); setServiceEmailEnding('xw365.internal'); setSelectedPermissionKeys([]); setFormOpen(false)
      await refresh()
      setNotice(`${entityLabels[tab as keyof typeof entityLabels]} created successfully.`)
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not create this record.') }
    finally { setBusy(false) }
  }

  async function saveServiceEnding(serviceId: string, ending: string) {
    setBusy(true); setError(''); setNotice('')
    try { const result = await updateHornbillServiceEmailEnding(serviceId, ending); await refresh(); setNotice('Service email ending saved. ' + result.updated_profiles + ' profile email(s) updated.') }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not update service email ending.') } finally { setBusy(false) }
  }
  async function refreshAllEmails() {
    setBusy(true); setError(''); setNotice('')
    try { const result = await refreshAllXW365InternalEmails(); setNotice(result.updated_profiles + ' internal email address(es) refreshed.') }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not refresh internal email addresses.') } finally { setBusy(false) }
  }

  async function logout() { await signOut(); window.location.href = '/account' }

  const currentItems = useMemo(() => {
    if (!overview) return []
    if (tab === 'services') return overview.services
    if (tab === 'divisions') return overview.divisions
    if (tab === 'user_groups') return overview.user_groups
    if (tab === 'training_groups') return overview.training_groups
    return []
  }, [overview, tab])

  if (loading) return <main className="wyrp-page page-enter member-workspace"><div className="member-workspace__content"><p>Loading Hornbill workspace…</p></div></main>
  if (error && !overview) return <main className="wyrp-page page-enter member-workspace"><div className="member-workspace__content"><section><h1>Hornbill unavailable</h1><p>{error}</p><a href="/account">Return to account</a></section></div></main>

  return <main className="wyrp-page page-enter member-workspace">
    <section className="member-workspace__hero">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-5 px-5 py-8 lg:px-8">
        <div><p className="text-xs font-bold tracking-[.22em] text-sky-300">WEST YORKSHIRE ROLEPLAY · ADMINISTRATION</p><h1 className="mt-2 text-4xl font-black tracking-tight">Hornbill</h1><p className="mt-2 max-w-2xl text-sm text-slate-300">Community operations, people and organisation management in one workspace.</p></div>
        <div className="flex flex-wrap items-center gap-3"><div className="border border-slate-700 px-4 py-2"><span className="block text-xs text-slate-400">Signed in as</span><strong className="text-sm">{profile?.display_name ?? 'Administrator'}</strong></div><button type="button" onClick={() => void refresh()} className="inline-flex min-h-11 items-center gap-2 border border-slate-600 px-4 text-sm font-bold hover:bg-slate-800"><RefreshCw size={16}/> Refresh</button><a href="/hornbill/recruitment" className="inline-flex min-h-11 items-center border border-slate-600 px-4 text-sm font-bold hover:bg-slate-800">Engageats builder</a><button type="button" onClick={() => void logout()} className="min-h-11 bg-white px-4 text-sm font-bold text-slate-950 hover:bg-slate-200">Sign out</button></div>
      </div>
    </section>

    <div className="member-workspace__content mx-auto max-w-7xl space-y-6 px-5 py-8 lg:px-8">{tab !== "overview" && <a href="/hornbill" className="inline-flex min-h-10 items-center border border-slate-300 bg-white px-4 text-sm font-bold">← Back to Hornbill information</a>}
      {error && <div role="alert" className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}
      {notice && <div role="status" className="border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</div>}

      {tab === 'services' && <div className="flex flex-wrap items-center justify-between gap-3 border border-sky-200 bg-sky-50 p-4"><div><strong className="block text-sm text-slate-900">Internal email administration</strong><span className="text-xs text-slate-600">Set each service email ending, or regenerate every profile address.</span></div><button type="button" disabled={busy} onClick={() => void refreshAllEmails()} className="min-h-10 bg-sky-800 px-4 text-sm font-bold text-white disabled:opacity-50">Refresh all internal emails</button></div>}
      {tab === 'overview' && overview && <>
        <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold tracking-widest text-sky-800">WORKSPACE INFORMATION</p><h2 className="mt-1 text-2xl font-black">Welcome, {profile?.display_name ?? 'administrator'}</h2><p className="mt-1 text-sm text-slate-600">A live summary of the current member structure and organisation.</p></div><span className="text-xs font-semibold text-slate-500">{profile?.ranks?.name ?? 'Community account'}{profile?.ranks?.abbreviation ? ` (${profile.ranks.abbreviation})` : ''}</span></div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[{ label: 'Registered members', value: overview.member_count, icon: Users }, { label: 'Services', value: overview.services.length, icon: Building2 }, { label: 'Divisions', value: overview.divisions.length, icon: Layers3 }, { label: 'Groups', value: overview.user_groups.length + overview.training_groups.length, icon: GraduationCap }].map(card => <article key={card.label} className="border border-slate-200 bg-white p-5"><div className="flex items-center justify-between"><span className="text-sm font-semibold text-slate-500">{card.label}</span><card.icon size={20} className="text-sky-800"/></div><p className="mt-4 text-3xl font-black tabular-nums">{card.value}</p></article>)}
        </div>
        <div className="grid gap-5 lg:grid-cols-2"><Distribution title="Members by division" items={overview.divisions}/><Distribution title="Members by service" items={overview.services}/><Distribution title="Members by rank" items={overview.ranks}/><Distribution title="User-group membership" items={overview.user_groups}/></div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[{label:'Manage ranks',href:'/hornbill/ranks',icon:Award},{label:'Manage members',href:'/hr/members',icon:UserCog},{label:'Manage permissions',href:'/hornbill/permissions',icon:ShieldCheck},{label:'Manage services',href:'/hornbill?tab=services',icon:Building2},{label:'Manage divisions',href:'/hornbill?tab=divisions',icon:Layers3},{label:'Manage groups',href:'/hornbill?tab=user_groups',icon:GraduationCap},{label:'Manage training groups',href:'/hornbill?tab=training_groups',icon:Users},{label:'Manage news',href:'/hornbill/news',icon:Newspaper}].map(item=><a key={item.href} href={item.href} className="flex min-h-16 items-center justify-between border border-slate-200 bg-white p-4 text-left font-bold hover:border-sky-700 hover:bg-sky-50"><span className="flex items-center gap-3"><item.icon size={19} className="text-sky-800"/>{item.label}</span><ArrowUpRight size={17}/></a>)}
        </div>
      </>}

      {tab === 'members' && overview && <>
        <div><p className="text-xs font-bold tracking-widest text-sky-800">PEOPLE</p><h2 className="mt-1 text-2xl font-black">Member structure</h2><p className="mt-1 text-sm text-slate-600">Distribution of registered members across services, divisions and ranks.</p></div>
        <div className="grid gap-5 lg:grid-cols-2"><Distribution title="Divisions" items={overview.divisions}/><Distribution title="Services" items={overview.services}/><Distribution title="Ranks" items={overview.ranks}/><Distribution title="Training groups" items={overview.training_groups}/></div>
      </>}

      {(['services', 'divisions', 'user_groups', 'training_groups'] as Tab[]).includes(tab) && <>
        <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold tracking-widest text-sky-800">ORGANISATION</p><h2 className="mt-1 text-2xl font-black">{tabs.find(item => item.id === tab)?.label}</h2><p className="mt-1 text-sm text-slate-600">Create and review the {entityLabels[tab as keyof typeof entityLabels]} records used across member profiles.</p></div>{canCreate && <button type="button" onClick={() => setFormOpen(value => !value)} className="inline-flex min-h-11 items-center gap-2 bg-sky-800 px-4 text-sm font-bold text-white hover:bg-sky-900"><Plus size={17}/>{formOpen ? 'Close form' : `Create ${entityLabels[tab as keyof typeof entityLabels]}`}</button>}</div>
        {formOpen && canCreate && <form onSubmit={submitCreate} className="grid gap-4 border border-sky-200 bg-white p-5 md:grid-cols-3">
          <label className="text-sm font-bold">Name<input required maxLength={100} value={name} onChange={e => setName(e.target.value)} className="mt-2 block min-h-11 w-full border border-slate-400 px-3 font-normal" placeholder="Name"/></label>
          <label className="text-sm font-bold">Abbreviation<input required maxLength={16} value={abbreviation} onChange={e => setAbbreviation(e.target.value)} className="mt-2 block min-h-11 w-full border border-slate-400 px-3 font-normal" placeholder="ABC"/></label>
          {tab === 'services' && <label className="text-sm font-bold">Service email ending<input required maxLength={190} value={serviceEmailEnding} onChange={e => setServiceEmailEnding(e.target.value)} className="mt-2 block min-h-11 w-full border border-slate-400 px-3 font-normal" placeholder="service.example"/><span className="mt-1 block text-xs font-normal text-slate-500">Enter the domain only, without @.</span></label>}
          {tab === 'divisions' && <label className="text-sm font-bold">Parent service<select required value={serviceId} onChange={e => setServiceId(e.target.value)} className="mt-2 block min-h-11 w-full border border-slate-400 bg-white px-3 font-normal"><option value="">Choose service</option>{overview?.services.map(service => <option key={service.id} value={service.id}>{service.name}</option>)}</select></label>}
          {tab === 'user_groups' && <fieldset className="md:col-span-3">
            <legend className="text-sm font-bold">Permissions for this user group</legend>
            <p className="mt-1 text-xs text-slate-600">Choose the permissions every member assigned to this group should receive. These are added when the group is created.</p>
            {permissionCatalog.length ? <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {permissionCatalog.map(permission => <label key={permission.id} className="flex items-start gap-2 border border-slate-200 p-3 text-sm">
                <input type="checkbox" className="mt-0.5" checked={selectedPermissionKeys.includes(permission.permission_key)} onChange={e => setSelectedPermissionKeys(current => e.target.checked ? [...current, permission.permission_key] : current.filter(key => key !== permission.permission_key))}/>
                <span><strong className="block font-mono text-xs">{permission.permission_key}</strong><span className="mt-1 block text-xs text-slate-600">{permission.description}</span></span>
              </label>)}
            </div> : <p className="mt-3 border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">Permission assignment requires the user-group management or permission-edit permission. You can still create an unassigned group.</p>}
            <p className="mt-2 text-xs font-semibold text-slate-600">{selectedPermissionKeys.length} permissions selected</p>
          </fieldset>}
          <div className="flex items-end gap-2 md:col-span-3"><button disabled={busy} className="min-h-11 bg-sky-800 px-5 text-sm font-bold text-white disabled:opacity-50">{busy ? 'Creating…' : 'Create record'}</button><button type="button" onClick={() => setFormOpen(false)} className="min-h-11 border border-slate-400 px-4 text-sm font-bold">Cancel</button></div>
        </form>}
        <section className="overflow-hidden border border-slate-200 bg-white">
          <div className="border-b border-slate-200 bg-slate-100 px-5 py-3 text-sm font-bold">{currentItems.length} {entityLabels[tab as keyof typeof entityLabels]}{currentItems.length === 1 ? '' : 's'}</div>
          {currentItems.length ? <div className="divide-y divide-slate-200">{currentItems.map(item=><div key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"><div className="min-w-0"><h3 className="font-bold">{item.name}</h3><p className="mt-1 text-xs text-slate-500">{item.abbreviation ?? ''}{item.service_name ? ` · ${item.service_name}` : ''} · ID: {item.id}</p>{tab === 'services' && <label className="mt-3 block text-xs font-bold text-slate-700">Email ending<input aria-label={item.name + ' email ending'} defaultValue={item.email_ending ?? 'xw365.internal'} className="mt-1 block min-h-10 w-full max-w-sm border border-slate-300 px-3 text-sm font-normal" id={'service-ending-' + item.id} /></label>}</div><div className="flex items-center gap-3">{tab === 'services' && <button type="button" disabled={busy} onClick={() => { const field = document.getElementById('service-ending-' + item.id) as HTMLInputElement | null; if (field) void saveServiceEnding(item.id, field.value) }} className="min-h-10 border border-sky-700 px-3 text-xs font-bold text-sky-800 disabled:opacity-50">Save email ending</button>}<span className="text-sm font-semibold tabular-nums text-slate-700">{item.member_count} {tab === 'user_groups' || tab === 'training_groups' ? 'assigned' : 'members'}</span></div></div>)}</div> : <p className="p-6 text-sm text-slate-500">No {entityLabels[tab as keyof typeof entityLabels]} records yet.</p>}
        </section>
        {!canCreate && <p className="text-xs text-slate-500">You can view these records, but your account does not have the permission required to create them.</p>}
      </>}
    </div>
  </main>
}
