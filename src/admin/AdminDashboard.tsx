import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, LayoutDashboard, Users, Shield, Plus, Pencil, Trash2, LogOut, RefreshCw, X, Save, FileJson, Download, Upload, Link2, Bell } from 'lucide-react'
import { deleteRank, getMyPermissions, getMyProfile, listMembers, listRanks, signOut, saveRank, listPrivacyRequests, setPrivacyRequestStatus, sendRobloxNotification, linkRobloxMember, getMemberProfileOptions, getEditableMemberProfile, updateMemberProfileAdmin } from '../lib/supabase'
import { exportCommunityConfiguration, importCommunityConfiguration, getPublicDiscordInvites, saveDiscordInvites } from '../lib/supabase'
import type { CommunityConfiguration, CommunityMember, CommunityRank, PrivacyRequest, EditableMemberProfile, MemberProfileOptions } from '../lib/supabase'
import BackToTop from '../components/BackToTop'

type Tab = 'overview' | 'members' | 'ranks' | 'configuration' | 'settings' | 'privacy' | 'roblox'
type RankForm = { name: string; sort_id: string; description: string; discord_member_rank_id: string; discord_public_rank_id: string; roblox_permission_level: string }

const emptyForm: RankForm = { name: '', sort_id: '12', description: '', discord_member_rank_id: '', discord_public_rank_id: '', roblox_permission_level: '0' }

export default function AdminDashboard() {
  const [tab, setTab] = useState<Tab>('overview')
  const [profile, setProfile] = useState<any>(null)
  const [permissions, setPermissions] = useState<string[]>([])
  const [ranks, setRanks] = useState<CommunityRank[]>([])
  const [members, setMembers] = useState<CommunityMember[]>([])
  const [privacyRequests, setPrivacyRequests] = useState<(PrivacyRequest & { profile_id: string; profiles?: { display_name: string; email?: string } })[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [editing, setEditing] = useState<CommunityRank | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [form, setForm] = useState<RankForm>(emptyForm)
  const [configuration, setConfiguration] = useState<CommunityConfiguration | null>(null)
  const [configFileName, setConfigFileName] = useState('')
  const [configJson, setConfigJson] = useState(JSON.stringify({ Services: [], Divisions: [], UserGroups: [], TrainingGroups: [], Members: [] }, null, 2))
  const [configBusy, setConfigBusy] = useState(false)
  const [discordLinks, setDiscordLinks] = useState({ members: '', public: '' })
  const [robloxUserId, setRobloxUserId] = useState('')
  const [linkMemberId, setLinkMemberId] = useState('')
  const [linkRobloxUserId, setLinkRobloxUserId] = useState('')
  const [notificationStyle, setNotificationStyle] = useState('1')
  const [notificationTitle, setNotificationTitle] = useState('WYRP notification test')
  const [notificationDescription, setNotificationDescription] = useState('This is a test notification from the WYRP website.')
  const [memberEditor, setMemberEditor] = useState<EditableMemberProfile | null>(null)
  const [memberOptions, setMemberOptions] = useState<MemberProfileOptions>({ services: [], divisions: [], userGroups: [], trainingGroups: [] })

  const can = (permission: string) => permissions.includes(permission)
  const isAdmin = can('ranks.read') || can('members.read') || can('pages.manage') || can('features.manage') || can('configuration.manage') || can('settings.manage') || can('notifications.send')

  async function refresh() {
    setLoading(true); setError('')
    try {
      const [myProfile, myPermissions] = await Promise.all([getMyProfile(), getMyPermissions()])
      setProfile(myProfile); setPermissions(myPermissions)
      if (myPermissions.includes('settings.manage') || myProfile?.ranks?.name === 'Web Developer') {
        try { setDiscordLinks(await getPublicDiscordInvites()) } catch { /* settings can still be opened and saved */ }
      }
      const [rankRows, memberRows] = await Promise.all([
        myPermissions.includes('ranks.read') || myPermissions.includes('members.update') || myProfile?.ranks?.name === 'Web Developer' ? listRanks() : Promise.resolve([]),
        myPermissions.includes('members.read') || myProfile?.ranks?.name === 'Web Developer' ? listMembers() : Promise.resolve([]),
      ])
      setRanks(rankRows); setMembers(memberRows)
      if (myPermissions.includes('members.read') || myProfile?.ranks?.name === 'Web Developer') setPrivacyRequests(await listPrivacyRequests())
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load the dashboard.')
    } finally { setLoading(false) }
  }

  useEffect(() => { void refresh() }, [])

  async function logout() {
    await signOut()
    window.location.href = '/account'
  }

  function startCreate() { setEditing(null); setFormOpen(true); setForm(emptyForm); setNotice(''); setError('') }
  function startEdit(rank: CommunityRank) {
    setFormOpen(true)
    setEditing(rank)
    setForm({ name: rank.name, sort_id: String(rank.sort_id), description: rank.description ?? '', discord_member_rank_id: rank.discord_member_rank_id ?? '', discord_public_rank_id: rank.discord_public_rank_id ?? '', roblox_permission_level: String(rank.roblox_permission_level ?? 0) })
    setNotice(''); setError('')
  }

  async function submitRank(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true); setError(''); setNotice('')
    try {
      await saveRank({ name: form.name, sort_id: Number(form.sort_id), description: form.description, discord_member_rank_id: form.discord_member_rank_id, discord_public_rank_id: form.discord_public_rank_id, roblox_permission_level: Number(form.roblox_permission_level) }, editing?.id)
      setNotice(editing ? 'Rank updated.' : 'Rank created.')
      setEditing(null); setFormOpen(false); setForm(emptyForm)
      await refresh()
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save the rank.') }
    finally { setBusy(false) }
  }

  async function removeRank(rank: CommunityRank) {
    if (!window.confirm(`Delete the rank “${rank.name}”? Members assigned to it may become unranked.`)) return
    setBusy(true); setError(''); setNotice('')
    try { await deleteRank(rank.id); setNotice('Rank deleted.'); await refresh() }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not delete the rank.') }
    finally { setBusy(false) }
  }

  async function exportJson() {
    setConfigBusy(true); setError(''); setNotice('')
    try {
      const data = await exportCommunityConfiguration()
      const json = JSON.stringify(data, null, 2)
      setConfigJson(json)
      const blob = new Blob([json], { type: 'application/json' })
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url; link.download = 'wyrp-community-config.json'; link.click()
      window.URL.revokeObjectURL(url)
      setNotice('Configuration exported.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not export configuration.') }
    finally { setConfigBusy(false) }
  }

  async function readConfigFile(file?: File) {
    if (!file) return
    setError(''); setNotice('')
    try {
      const raw = await file.text()
      const parsed = JSON.parse(raw) as CommunityConfiguration
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('The file must contain a JSON object.')
      for (const key of ['Services', 'Divisions', 'UserGroups', 'TrainingGroups', 'Members']) {
        if (parsed[key as keyof CommunityConfiguration] !== undefined && !Array.isArray(parsed[key as keyof CommunityConfiguration])) {
          throw new Error(`${key} must be an array.`)
        }
      }
      const normalized = {
        Services: parsed.Services ?? [], Divisions: parsed.Divisions ?? [],
        UserGroups: parsed.UserGroups ?? [], TrainingGroups: parsed.TrainingGroups ?? [], Members: parsed.Members ?? [],
      }
      setConfiguration(normalized)
      setConfigJson(JSON.stringify(normalized, null, 2))
      setConfigFileName(file.name)
      setNotice('JSON parsed. Review the record counts before applying the merge.')
    } catch (e) { setConfiguration(null); setConfigFileName(''); setError(e instanceof Error ? e.message : 'Invalid JSON file.') }
  }

  async function applyConfig() {
    let parsed: CommunityConfiguration
    try {
      const value = JSON.parse(configJson)
      if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('The JSON must be an object.')
      for (const key of ['Services', 'Divisions', 'UserGroups', 'TrainingGroups', 'Members']) {
        if (value[key] !== undefined && !Array.isArray(value[key])) throw new Error(`${key} must be an array.`)
      }
      parsed = { Services: value.Services ?? [], Divisions: value.Divisions ?? [], UserGroups: value.UserGroups ?? [], TrainingGroups: value.TrainingGroups ?? [], Members: value.Members ?? [] }
      setConfiguration(parsed)
    } catch (e) { setError(e instanceof Error ? e.message : 'Invalid JSON.'); return }
    if (!window.confirm('Merge this configuration into WYRP? Matching IDs will be updated, new records added, and records omitted from the file will remain unchanged. Member group assignments included in the file will be replaced.')) return
    setConfigBusy(true); setError(''); setNotice('')
    try {
      await importCommunityConfiguration(parsed)
      setNotice('Configuration merged successfully. Existing records omitted from the file were left unchanged.')
      setConfiguration(null); setConfigFileName('')
      await refresh()
    } catch (e) { setError(e instanceof Error ? e.message : 'Configuration import failed. No changes were applied.') }
    finally { setConfigBusy(false) }
  }

  async function openMemberEditor(memberId: string) {
    setBusy(true); setError(''); setNotice('')
    try {
      const [details, options] = await Promise.all([getEditableMemberProfile(memberId), getMemberProfileOptions()])
      setMemberEditor(details); setMemberOptions(options)
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not load member profile.') }
    finally { setBusy(false) }
  }

  async function saveMemberEditor(event: React.FormEvent) {
    event.preventDefault()
    if (!memberEditor) return
    setBusy(true); setError(''); setNotice('')
    try {
      await updateMemberProfileAdmin(memberEditor)
      setNotice('Member profile updated.')
      setMemberEditor(null)
      await refresh()
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not update member profile.') }
    finally { setBusy(false) }
  }

  async function submitRobloxNotification(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    try {
      await sendRobloxNotification(robloxUserId, Number(notificationStyle), notificationTitle, notificationDescription)
      setNotice('Notification queued for Roblox UserId ' + robloxUserId + '. It will appear when the player is in-game and the game API is connected.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not queue the Roblox notification.') }
    finally { setBusy(false) }
  }

  async function submitRobloxLink(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    try {
      await linkRobloxMember(linkMemberId, linkRobloxUserId)
      setNotice('Roblox account linked successfully.')
      setLinkRobloxUserId('')
      await refresh()
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not link the Roblox account.') }
    finally { setBusy(false) }
  }

  async function saveSettings(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    try {
      await saveDiscordInvites(discordLinks)
      setNotice('Discord invite links saved.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save Discord invite links.') }
    finally { setBusy(false) }
  }

  const nav = useMemo(() => [
    { id: 'overview' as const, label: 'Overview', icon: LayoutDashboard, show: true },
    { id: 'members' as const, label: 'Members', icon: Users, show: can('members.read') },
    { id: 'privacy' as const, label: 'Privacy requests', icon: Shield, show: can('members.read') },
    { id: 'ranks' as const, label: 'Ranks', icon: Shield, show: can('ranks.read') },
    { id: 'configuration' as const, label: 'JSON configuration', icon: FileJson, show: can('configuration.manage') },
    { id: 'settings' as const, label: 'Settings', icon: Link2, show: can('settings.manage') },
    { id: 'roblox' as const, label: 'Roblox tools', icon: Bell, show: can('notifications.send') },
  ].filter(item => item.show), [permissions])

  if (loading) return <main className="gov-shell gov-admin grid min-h-screen place-items-center bg-[#f3f2f1] text-sm font-semibold text-slate-600"><div className="rounded-lg border-t-4 border-[#1d70b8] bg-white px-8 py-7 shadow-sm">Loading community dashboard…</div></main>

  return (
    <main className="gov-shell gov-admin min-h-screen bg-[#f5f7fa] text-slate-900">
      <a className="wyrp-skip-link" href="#admin-main-content">Skip to main content</a>
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 border-r border-slate-200 bg-white p-6 md:flex md:flex-col">
        <a href="/" className="mb-10 flex items-center gap-3 text-sm font-extrabold tracking-tight"><span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-600 text-white">WY</span><span>WEST YORKSHIRE<br/><small className="text-[10px] tracking-[.2em] text-slate-400">ADMINISTRATION</small></span></a>
        <p className="mb-3 text-[10px] font-extrabold tracking-[.2em] text-slate-400">WORKSPACE</p>
        <nav className="space-y-1">
          {nav.map(item => <button key={item.id} onClick={() => setTab(item.id)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold transition ${tab === item.id ? 'bg-blue-50 text-blue-700' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'}`}><item.icon size={17}/>{item.label}</button>)}
        </nav>
        <div className="mt-auto space-y-3 border-t border-slate-100 pt-5">
          <div className="rounded-xl bg-slate-50 p-3"><p className="truncate text-sm font-bold">{profile?.display_name ?? 'Administrator'}</p><p className="mt-1 text-xs text-blue-600">{profile?.ranks?.name ?? 'Community member'}</p></div>
          <button onClick={logout} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-500 hover:bg-slate-50"><LogOut size={16}/> Sign out</button>
        </div>
      </aside>

      <div className="md:pl-64">
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white/90 px-5 py-4 backdrop-blur md:px-9">
          <div><p className="text-xs font-bold tracking-[.16em] text-blue-600">WYRP CONTROL CENTRE</p><h1 className="mt-1 text-xl font-extrabold tracking-tight">{tab === 'overview' ? 'Overview' : tab === 'members' ? 'Members' : tab === 'ranks' ? 'Rank management' : tab === 'settings' ? 'Settings' : tab === 'privacy' ? 'Privacy requests' : tab === 'roblox' ? 'Roblox tools' : 'JSON configuration'}</h1></div>
          <div className="flex items-center gap-2">
            {profile?.ranks?.name === 'Web Developer' && <a href="/admin/news" className="rounded-xl bg-blue-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-blue-700">Manage news</a>}
            <button onClick={() => void refresh()} className="rounded-xl border border-slate-200 p-2.5 text-slate-500 hover:bg-slate-50" aria-label="Refresh"><RefreshCw size={17}/></button>
            <a href="/" className="hidden items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50 sm:flex"><ArrowLeft size={14}/> Website</a>
            <button onClick={logout} className="rounded-xl border border-slate-200 p-2.5 text-slate-500 md:hidden" aria-label="Sign out"><LogOut size={17}/></button>
          </div>
        </header>

        <div className="border-b border-slate-200 bg-white px-4 py-2 md:hidden"><div className="flex gap-2 overflow-x-auto">{nav.map(item => <button key={item.id} onClick={() => setTab(item.id)} className={`whitespace-nowrap rounded-lg px-3 py-2 text-xs font-bold ${tab === item.id ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'}`}>{item.label}</button>)}</div></div>

        <section id="admin-main-content" className="mx-auto max-w-7xl space-y-6 p-5 md:p-9">
          {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
          {notice && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{notice}</div>}

          {!isAdmin ? <div className="rounded-2xl border border-amber-200 bg-amber-50 p-7"><h2 className="text-lg font-extrabold">Administrator access required</h2><p className="mt-2 text-sm leading-6 text-amber-800">Your account is signed in, but it does not currently have any dashboard permissions. Contact a community administrator if you believe this is incorrect.</p><a href="/account" className="mt-5 inline-flex rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white">Return to account</a></div> : <>
            {tab === 'overview' && <>
              <div><p className="text-sm font-semibold text-blue-700">YOUR WORKSPACE</p><h2 className="mt-1 text-3xl font-extrabold tracking-tight">Good to see you, {profile?.display_name ?? 'Administrator'}.</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">A central view of your community, administration tools and access.</p></div>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {[{label:'Registered members',value:can('members.read') ? members.length : '—',icon:Users},{label:'Configured ranks',value:can('ranks.read') ? ranks.length : '—',icon:Shield},{label:'Your access level',value:profile?.ranks?.name ?? 'Member',icon:LayoutDashboard}].map(card => <article key={card.label} className="rounded-2xl border border-slate-200 bg-white p-6"><div className="flex items-center justify-between"><p className="text-sm font-semibold text-slate-500">{card.label}</p><card.icon size={19} className="text-blue-600"/></div><p className="mt-5 text-3xl font-extrabold tracking-tight">{card.value}</p></article>)}
              </div>
              <div className="grid gap-5 lg:grid-cols-2">
                <article className="rounded-2xl border border-slate-200 bg-white p-6"><h3 className="font-extrabold">Administration tools</h3><div className="mt-4 space-y-2">{nav.filter(n=>n.id!=='overview').map(item=><button key={item.id} onClick={()=>setTab(item.id)} className="flex w-full items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-sm font-semibold hover:bg-blue-50"><span className="flex items-center gap-3"><item.icon size={17} className="text-blue-600"/>{item.label}</span><span className="text-slate-400">→</span></button>)}</div></article>
                <article className="rounded-2xl border border-slate-200 bg-white p-6"><h3 className="font-extrabold">Your permissions</h3><div className="mt-4 flex flex-wrap gap-2">{permissions.length ? permissions.map(p=><span key={p} className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700">{p}</span>) : <p className="text-sm text-slate-500">No explicit permissions assigned.</p>}</div></article>
              </div>
            </>}

            {tab === 'members' && can('members.read') && <div className="space-y-5">
              {memberEditor && <form onSubmit={saveMemberEditor} className="space-y-5 rounded-2xl border border-blue-100 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between"><div><h2 className="font-extrabold">Edit member profile</h2><p className="mt-1 text-xs text-slate-500">Account email: {memberEditor.email || 'Not available'} (managed by account sign-in)</p></div><button type="button" onClick={()=>setMemberEditor(null)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Close editor"><X size={18}/></button></div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <label className="text-xs font-bold text-slate-600">Display name<input required maxLength={80} value={memberEditor.display_name} onChange={e=>setMemberEditor({...memberEditor,display_name:e.target.value})} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3 text-sm"/></label>
                  <label className="text-xs font-bold text-slate-600">First name<input value={memberEditor.first_name || ''} onChange={e=>setMemberEditor({...memberEditor,first_name:e.target.value})} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3 text-sm"/></label>
                  <label className="text-xs font-bold text-slate-600">Last name<input value={memberEditor.last_name || ''} onChange={e=>setMemberEditor({...memberEditor,last_name:e.target.value})} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3 text-sm"/></label>
                  <label className="text-xs font-bold text-slate-600">Rank<select value={memberEditor.rank_id || ''} onChange={e=>setMemberEditor({...memberEditor,rank_id:e.target.value || null})} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm"><option value="">Unranked</option>{ranks.filter(r=>r.name!=='Web Developer' && r.sort_id > (profile?.ranks?.sort_id ?? -1)).map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select><span className="mt-1 block font-normal text-slate-400">Only ranks below your own are available.</span></label>
                  <label className="text-xs font-bold text-slate-600">Service<select value={memberEditor.service_id || ''} onChange={e=>setMemberEditor({...memberEditor,service_id:e.target.value || null,division_id:null})} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm"><option value="">No service</option>{memberOptions.services.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
                  <label className="text-xs font-bold text-slate-600">Division<select value={memberEditor.division_id || ''} onChange={e=>setMemberEditor({...memberEditor,division_id:e.target.value || null})} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm"><option value="">No division</option>{memberOptions.divisions.filter(x=>!memberEditor.service_id || !x.service_id || x.service_id===memberEditor.service_id).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
                  <label className="text-xs font-bold text-slate-600">Roblox User ID<input value={memberEditor.roblox_id || ''} onChange={e=>setMemberEditor({...memberEditor,roblox_id:e.target.value})} inputMode="numeric" className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3 text-sm"/></label>
                  <label className="text-xs font-bold text-slate-600">Discord User ID<input value={memberEditor.discord_id || ''} onChange={e=>setMemberEditor({...memberEditor,discord_id:e.target.value})} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3 text-sm"/></label>
                  <label className="text-xs font-bold text-slate-600">Civilian score<input type="number" value={memberEditor.civ_score} onChange={e=>setMemberEditor({...memberEditor,civ_score:Number(e.target.value)})} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3 text-sm"/></label>
                  <label className="text-xs font-bold text-slate-600 lg:col-span-3">Last online (ISO date/time; blank clears it)<input value={memberEditor.last_online || ''} onChange={e=>setMemberEditor({...memberEditor,last_online:e.target.value || null})} placeholder="2026-12-31T16:00:00Z" className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3 text-sm"/></label>
                </div>
                <div className="grid gap-5 md:grid-cols-2">
                  <fieldset><legend className="mb-2 text-sm font-extrabold">User groups</legend><p className="mb-2 text-xs text-slate-500">Permissions are inherited from ranks and usergroups; individual member permissions cannot be set here.</p><div className="grid gap-2 sm:grid-cols-2">{memberOptions.userGroups.map(g=><label key={g.id} className="flex items-center gap-2 rounded-lg bg-slate-50 p-2 text-xs"><input type="checkbox" checked={memberEditor.user_group_ids.includes(g.id)} onChange={e=>setMemberEditor({...memberEditor,user_group_ids:e.target.checked?[...memberEditor.user_group_ids,g.id]:memberEditor.user_group_ids.filter(id=>id!==g.id)})}/>{g.name}</label>)}</div><p className="mt-2 text-xs text-slate-400">Permissions come from the member's rank and usergroups. You can assign groups only when you already hold every permission that group grants.</p></fieldset>
                  <fieldset><legend className="mb-2 text-sm font-extrabold">Training groups</legend><div className="grid gap-2 sm:grid-cols-2">{memberOptions.trainingGroups.map(g=><label key={g.id} className="flex items-center gap-2 rounded-lg bg-slate-50 p-2 text-xs"><input type="checkbox" checked={memberEditor.training_group_ids.includes(g.id)} onChange={e=>setMemberEditor({...memberEditor,training_group_ids:e.target.checked?[...memberEditor.training_group_ids,g.id]:memberEditor.training_group_ids.filter(id=>id!==g.id)})}/>{g.name}</label>)}</div></fieldset>
                </div>
                <button disabled={busy || !memberEditor.display_name.trim()} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white disabled:opacity-50"><Save size={15}/>{busy?'Saving…':'Save member profile'}</button>
              </form>}
              <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="flex items-center justify-between border-b border-slate-100 p-5"><div><h2 className="font-extrabold">Community members</h2><p className="mt-1 text-xs text-slate-500">{members.length} accounts</p></div></div><div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-400"><tr><th className="px-5 py-3">Member</th><th className="px-5 py-3">Current rank</th><th className="px-5 py-3">Joined</th><th className="px-5 py-3 text-right">Actions</th></tr></thead><tbody className="divide-y divide-slate-100">{members.map(member=><tr key={member.id}><td className="px-5 py-4 font-bold">{member.display_name}</td><td className="px-5 py-4"><span className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700">{member.ranks?.name ?? 'Unranked'}</span></td><td className="px-5 py-4 text-slate-500">{new Date(member.created_at).toLocaleDateString()}</td><td className="px-5 py-4 text-right">{can('members.update') && <button disabled={busy} onClick={()=>void openMemberEditor(member.id)} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50"><Pencil size={14}/> Edit profile</button>}</td></tr>)}</tbody></table>{members.length===0 && <p className="p-8 text-center text-sm text-slate-500">No member profiles found.</p>}</div></article>
            </div>}

            {tab === 'ranks' && can('ranks.read') && <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-extrabold">Community ranks</h2><p className="mt-1 text-sm text-slate-500">Manage rank names, ordering, Discord role IDs and Roblox game permission levels.</p></div>{can('ranks.create') && <button onClick={startCreate} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-bold text-white hover:bg-blue-700"><Plus size={16}/> Create rank</button>}</div>
              {(can('ranks.create') || can('ranks.update')) && formOpen && <form onSubmit={submitRank} className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm"><div className="mb-5 flex items-center justify-between"><h3 className="font-extrabold">{editing ? 'Edit rank' : 'New rank'}</h3><button type="button" onClick={()=>{setEditing(null);setFormOpen(false);setForm(emptyForm)}} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100" aria-label="Close"><X size={18}/></button></div><div className="grid gap-4 sm:grid-cols-2"><label className="text-xs font-bold text-slate-600">Rank name<input required maxLength={40} value={form.name} onChange={e=>setForm({...form,name:e.target.value})} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-blue-500" placeholder="e.g. Senior Moderator"/></label><label className="text-xs font-bold text-slate-600">Sort ID<input required type="number" min="1" max="99999" value={form.sort_id} onChange={e=>setForm({...form,sort_id:e.target.value})} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-blue-500"/></label><label className="text-xs font-bold text-slate-600 sm:col-span-2">Description<textarea maxLength={300} value={form.description} onChange={e=>setForm({...form,description:e.target.value})} rows={2} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-blue-500" placeholder="What does this rank represent?"/></label><label className="text-xs font-bold text-slate-600">Discord member role ID<input value={form.discord_member_rank_id} onChange={e=>setForm({...form,discord_member_rank_id:e.target.value})} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-blue-500" placeholder="Discord role ID for members"/></label><label className="text-xs font-bold text-slate-600">Discord public role ID<input value={form.discord_public_rank_id} onChange={e=>setForm({...form,discord_public_rank_id:e.target.value})} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-blue-500" placeholder="Discord role ID for public server"/></label><label className="text-xs font-bold text-slate-600">Roblox game permission level<input required type="number" min="0" max="2147483647" value={form.roblox_permission_level} onChange={e=>setForm({...form,roblox_permission_level:e.target.value})} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-blue-500"/></label></div><button disabled={busy || !form.name.trim() || !Number.isFinite(Number(form.sort_id))} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-bold text-white disabled:opacity-50"><Save size={15}/>{busy?'Saving…':'Save rank'}</button></form>}
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="overflow-x-auto"><table className="w-full min-w-[980px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-400"><tr><th className="px-5 py-3">Sort</th><th className="px-5 py-3">Rank</th><th className="px-5 py-3">Description</th><th className="px-5 py-3">Discord member ID</th><th className="px-5 py-3">Discord public ID</th><th className="px-5 py-3">Roblox level</th><th className="px-5 py-3">Type</th><th className="px-5 py-3 text-right">Actions</th></tr></thead><tbody className="divide-y divide-slate-100">{ranks.map(rank=><tr key={rank.id}><td className="px-5 py-4 font-mono text-slate-500">{rank.sort_id}</td><td className="px-5 py-4 font-bold">{rank.name}</td><td className="max-w-sm px-5 py-4 text-slate-500">{rank.description || '—'}</td><td className="px-5 py-4 font-mono text-xs text-slate-500">{rank.discord_member_rank_id || '—'}</td><td className="px-5 py-4 font-mono text-xs text-slate-500">{rank.discord_public_rank_id || '—'}</td><td className="px-5 py-4 font-mono">{rank.roblox_permission_level}</td><td className="px-5 py-4"><span className={`rounded-lg px-2 py-1 text-[11px] font-bold ${rank.is_system?'bg-slate-100 text-slate-500':'bg-emerald-50 text-emerald-700'}`}>{rank.is_system?'System':'Custom'}</span></td><td className="px-5 py-4"><div className="flex justify-end gap-2">{rank.name !== 'Web Developer' && can('ranks.update') && <button onClick={()=>startEdit(rank)} className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50" aria-label={`Edit ${rank.name}`}><Pencil size={15}/></button>}{!rank.is_system && can('ranks.delete') && <button disabled={busy} onClick={()=>void removeRank(rank)} className="rounded-lg border border-red-100 p-2 text-red-500 hover:bg-red-50" aria-label={`Delete ${rank.name}`}><Trash2 size={15}/></button>}</div></td></tr>)}</tbody></table></div></div>
            </div>}


            {tab === 'roblox' && can('notifications.send') && (
              <div className="max-w-3xl space-y-6">
                <div>
                  <h2 className="text-2xl font-extrabold">Roblox account management</h2>
                  <p className="mt-2 text-sm text-slate-600">Link a WYRP member to their numeric Roblox UserId, then select linked members when sending in-game notifications.</p>
                </div>
                <form onSubmit={submitRobloxLink} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
                  <div><h3 className="font-extrabold">Link a member's Roblox account</h3><p className="mt-1 text-xs text-slate-500">Choose their WYRP account and enter the numeric UserId from their Roblox profile.</p></div>
                  <label className="block text-sm font-bold text-slate-700">WYRP member
                    <select required value={linkMemberId} onChange={e=>setLinkMemberId(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm">
                      <option value="">Select a member…</option>
                      {members.map(member=><option key={member.id} value={member.id}>{member.display_name}{member.roblox_id ? ` — currently linked: ${member.roblox_id}` : ' — not linked'}</option>)}
                    </select>
                  </label>
                  <label className="block text-sm font-bold text-slate-700">Roblox UserId
                    <input required inputMode="numeric" pattern="[0-9]+" value={linkRobloxUserId} onChange={e=>setLinkRobloxUserId(e.target.value)} placeholder="e.g. 123456789" className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500"/>
                  </label>
                  <button disabled={busy || !linkMemberId || !/^[0-9]{1,20}$/.test(linkRobloxUserId)} className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white disabled:opacity-50">{busy ? 'Saving…' : 'Save Roblox account link'}</button>
                </form>
                <form onSubmit={submitRobloxNotification} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6">
                  <div><h3 className="font-extrabold">Send an in-game notification</h3><p className="mt-1 text-xs text-slate-500">Select a linked WYRP member. Only members with a saved Roblox UserId appear here.</p></div>
                  <label className="block text-sm font-bold text-slate-700">Linked member
                    <select required value={robloxUserId} onChange={e=>setRobloxUserId(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm">
                      <option value="">Select a linked member…</option>
                      {members.filter(member=>member.roblox_id).map(member=><option key={member.id} value={member.roblox_id!}>{member.display_name} — {member.roblox_id}</option>)}
                    </select>
                  </label>
                  <label className="block text-sm font-bold text-slate-700">Notification style
                    <select value={notificationStyle} onChange={e=>setNotificationStyle(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm">
                      <option value="1">Style 1 — short/simple</option><option value="2">Style 2 — longer message</option><option value="3">Style 3 — RichText enabled</option>
                    </select>
                  </label>
                  <label className="block text-sm font-bold text-slate-700">Heading
                    <input required maxLength={100} value={notificationTitle} onChange={e=>setNotificationTitle(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500"/>
                  </label>
                  <label className="block text-sm font-bold text-slate-700">Message
                    <textarea required maxLength={1000} rows={4} value={notificationDescription} onChange={e=>setNotificationDescription(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500"/>
                  </label>
                  <p className="text-xs leading-5 text-slate-500">Notifications are queued and shown when the selected player is in-game and the game API polls the queue. Style 3 enables RichText; only use trusted formatting.</p>
                  <button disabled={busy || !robloxUserId || !notificationTitle.trim() || !notificationDescription.trim()} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white disabled:opacity-50"><Bell size={16}/>{busy ? 'Sending…' : 'Send notification'}</button>
                </form>
              </div>
            )}

            {tab === 'privacy' && can('members.read') && <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="border-b border-slate-100 p-5"><h2 className="font-extrabold">Member privacy requests</h2><p className="mt-1 text-sm text-slate-500">Review requests for personal data access and erasure. A request is not an automatic deletion.</p></div>
              {privacyRequests.length ? <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500"><tr><th className="px-5 py-3">Member</th><th className="px-5 py-3">Request</th><th className="px-5 py-3">Submitted</th><th className="px-5 py-3">Details</th><th className="px-5 py-3">Status</th></tr></thead><tbody className="divide-y divide-slate-100">{privacyRequests.map(request=><tr key={request.id}><td className="px-5 py-4"><p className="font-bold">{request.profiles?.display_name ?? 'Member'}</p><p className="text-xs text-slate-500">{request.profiles?.email ?? ''}</p></td><td className="px-5 py-4 font-semibold">{request.request_type === 'erasure' ? 'Data erasure' : 'Data access'}</td><td className="px-5 py-4 text-slate-500">{new Date(request.created_at).toLocaleDateString()}</td><td className="max-w-xs whitespace-normal px-5 py-4 text-slate-600">{request.details || '—'}</td><td className="px-5 py-4"><select aria-label={`Status for request from ${request.profiles?.display_name ?? 'member'}`} value={request.status} disabled={busy} onChange={async e=>{setBusy(true);setError('');setNotice('');try{await setPrivacyRequestStatus(request.id,e.target.value as PrivacyRequest['status']);setPrivacyRequests(await listPrivacyRequests());setNotice('Privacy request status updated.')}catch(err){setError(err instanceof Error?err.message:'Could not update request.')}finally{setBusy(false)}}} className="rounded-md border border-slate-300 bg-white px-2 py-2 text-xs"><option value="submitted">Submitted</option><option value="under_review">Under review</option><option value="completed">Completed</option><option value="declined">Declined</option></select></td></tr>)}</tbody></table></div> : <p className="p-8 text-center text-sm text-slate-500">There are no privacy requests.</p>}
            </article>}

            {tab === 'settings' && can('settings.manage') && (
              <form onSubmit={saveSettings} className="max-w-3xl space-y-6 rounded-2xl border border-slate-200 bg-white p-6">
                <div><h2 className="text-2xl font-extrabold">Discord settings</h2><p className="mt-2 text-sm text-slate-500">Manage the public invite and the private members invite used by the Discord page.</p></div>
                <label className="block text-sm font-bold text-slate-700">Public Discord invite
                  <input type="url" required placeholder="https://discord.gg/your-public-invite" value={discordLinks.public} onChange={e=>setDiscordLinks({...discordLinks,public:e.target.value})} className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500"/>
                  <span className="mt-1 block text-xs font-normal text-slate-500">Used by “Join our community” and shown on the public Discord page.</span>
                </label>
                <label className="block text-sm font-bold text-slate-700">Members Discord invite
                  <input type="url" required placeholder="https://discord.gg/your-members-invite" value={discordLinks.members} onChange={e=>setDiscordLinks({...discordLinks,members:e.target.value})} className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500"/>
                  <span className="mt-1 block text-xs font-normal text-slate-500">Shown separately on the Discord page for existing members.</span>
                </label>
                <button disabled={busy || !discordLinks.public.trim() || !discordLinks.members.trim()} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white disabled:opacity-50"><Save size={16}/>{busy?'Saving…':'Save Discord links'}</button>
              </form>
            )}

            {tab === 'configuration' && can('configuration.manage') && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-2xl font-extrabold">JSON Configuration</h2>
                  <p className="mt-2 text-sm text-slate-500">
                    Export, edit and import your WYRP community configuration.
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-6">
                  <h3 className="font-extrabold">Export configuration</h3>
                  <p className="mt-2 text-sm text-slate-500">
                    Download your current community configuration as a JSON file.
                  </p>
                  <button
                    onClick={() => void exportJson()}
                    disabled={configBusy}
                    className="mt-4 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-bold text-white disabled:opacity-50"
                  >
                    <Download size={16} />
                    {configBusy ? 'Please wait...' : 'Export JSON'}
                  </button>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-6">
                  <h3 className="font-extrabold">Community JSON editor</h3>
                  <p className="mt-2 text-sm text-slate-500">
                    Add or edit Services, Divisions, UserGroups, TrainingGroups and Members below.
                    Use stable IDs to update existing records; new IDs create records. Omitted records are left unchanged.
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <label className="text-xs font-bold text-slate-600">
                      Import a JSON file
                      <input type="file" accept=".json,application/json" disabled={configBusy}
                        onChange={e => void readConfigFile(e.target.files?.[0])}
                        className="mt-2 block max-w-full text-sm" />
                    </label>
                    <button type="button" onClick={() => {
                      setConfigJson(JSON.stringify({ Services: [], Divisions: [], UserGroups: [], TrainingGroups: [], Members: [] }, null, 2))
                      setConfigFileName('')
                      setConfiguration(null)
                      setError('')
                    }} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50">
                      Load blank template
                    </button>
                  </div>
                  <label className="mt-5 block text-xs font-bold text-slate-600">
                    Configuration JSON
                    <textarea
                      value={configJson}
                      onChange={e => setConfigJson(e.target.value)}
                      spellCheck={false}
                      rows={22}
                      disabled={configBusy}
                      className="mt-2 w-full rounded-xl border border-slate-300 bg-slate-950 p-4 font-mono text-xs leading-6 text-emerald-100 outline-none focus:border-blue-500"
                    />
                  </label>
                  <p className="mt-2 text-xs text-slate-500">
                    Required fields for Services, Divisions, UserGroups and TrainingGroups: ID, Name, Abbreviation.
                    Divisions may also include ServiceID. UserGroups may include a Permissions array.
                    Members are matched to existing accounts by Email.
                  </p>
                  {configFileName && <p className="mt-2 text-xs text-slate-500">Loaded file: {configFileName}</p>}
                  <button onClick={() => void applyConfig()} disabled={configBusy || !configJson.trim()}
                    className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white disabled:opacity-50">
                    <Upload size={16} />
                    {configBusy ? 'Applying...' : 'Validate and apply merge'}
                  </button>
                </div>
              </div>
            )}
          </>}
        </section>
      </div>
      <BackToTop />
    </main>
  )
}
