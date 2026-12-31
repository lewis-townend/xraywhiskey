import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Pencil, RefreshCw, Search, Users, X, Save } from 'lucide-react'
import {
  getEditableMemberProfile, getMemberProfileOptions, getMyPermissions, getMyProfile,
  getSession, listHrMembers, listRanks, updateMemberProfileAdmin,
  type CommunityMember, type CommunityRank, type EditableMemberProfile, type MemberProfileOptions,
} from '../lib/supabase'

export default function HrMembersPage() {
  const [members, setMembers] = useState<CommunityMember[]>([])
  const [permissions, setPermissions] = useState<string[]>([])
  const [ranks, setRanks] = useState<CommunityRank[]>([])
  const [myProfile, setMyProfile] = useState<any>(null)
  const [options, setOptions] = useState<MemberProfileOptions>({ services: [], divisions: [], userGroups: [], trainingGroups: [] })
  const [editor, setEditor] = useState<EditableMemberProfile | null>(null)
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const can = (permission: string) => permissions.includes(permission) || permissions.includes('web.dev') || permissions.includes('super.admin')
  const canEdit = can('members.update')
  const canManageTraining = can('traininggroup.manage') || can('traininggroup.edit')

  async function refresh() {
    setLoading(true); setError('')
    try {
      const [myPermissions, profile, rows] = await Promise.all([getMyPermissions(), getMyProfile(), listHrMembers()])
      if (!myPermissions.some(key => ['hr.view','members.read','members.update','web.dev','super.admin'].includes(key))) throw new Error('HR member-directory access is required.')
      setPermissions(myPermissions); setMyProfile(profile); setMembers(rows)
      if (myPermissions.includes('members.update') || myPermissions.includes('web.dev') || myPermissions.includes('super.admin')) {
        const [rankRows, memberOptions] = await Promise.all([listRanks(), getMemberProfileOptions()])
        setRanks(rankRows); setOptions(memberOptions)
      }
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not load the member directory.') }
    finally { setLoading(false) }
  }
  useEffect(() => { if (!getSession()) { window.location.href = '/account'; return }; void refresh() }, [])

  const visible = useMemo(() => {
    const term = query.trim().toLocaleLowerCase()
    if (!term) return members
    return members.filter(member => [member.display_name, member.ranks?.name, member.services?.name, member.divisions?.name].some(value => value?.toLocaleLowerCase().includes(term)))
  }, [members, query])

  async function openEditor(memberId: string) {
    setBusy(true); setError(''); setNotice('')
    try { setEditor(await getEditableMemberProfile(memberId)) }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not load this member profile.') }
    finally { setBusy(false) }
  }

  async function saveEditor(event: FormEvent) {
    event.preventDefault()
    if (!editor || !canEdit) return
    setBusy(true); setError(''); setNotice('')
    try {
      await updateMemberProfileAdmin(editor)
      setEditor(null); setNotice('Member profile updated successfully.')
      await refresh()
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not update this member profile.') }
    finally { setBusy(false) }
  }

  const editableRanks = ranks.filter(rank => rank.name !== 'Web Developer' && (
    permissions.includes('web.dev') || permissions.includes('super.admin') ||
    (myProfile?.ranks?.sort_id != null && rank.sort_id > myProfile.ranks.sort_id)
  ))

  return <main className="min-h-[80vh] bg-slate-50 text-slate-900">
    <section className="bg-slate-950 text-white"><div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-8 lg:px-8"><div><p className="text-xs font-bold tracking-[.2em] text-sky-300">HUMAN RESOURCES</p><h1 className="mt-2 text-3xl font-black">Members</h1><p className="mt-1 text-sm text-slate-300">Member directory and profile management.</p></div><button type="button" onClick={() => void refresh()} className="inline-flex min-h-11 items-center gap-2 border border-slate-600 px-4 text-sm font-bold hover:bg-slate-800"><RefreshCw size={16}/> Refresh</button></div></section>
    <div className="mx-auto max-w-7xl space-y-5 px-5 py-8 lg:px-8">
      {error && <p role="alert" className="border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>}
      {notice && <p role="status" className="border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</p>}

      {editor && <form onSubmit={saveEditor} className="space-y-5 border border-sky-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold tracking-widest text-sky-800">MEMBER PROFILE</p><h2 className="mt-1 text-xl font-black">Edit {editor.display_name}</h2><p className="mt-1 text-xs text-slate-500">Account email: {editor.email || 'Not available'} · managed by account sign-in</p></div><button type="button" onClick={() => setEditor(null)} className="inline-flex min-h-10 items-center gap-2 border border-slate-300 px-3 text-sm font-bold"><X size={16}/> Close</button></div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-sm font-bold">Display name<input required maxLength={80} value={editor.display_name} onChange={e=>setEditor({...editor,display_name:e.target.value})} className="mt-2 min-h-11 w-full border border-slate-300 px-3 text-sm font-normal"/></label>
          <label className="text-sm font-bold">First name<input maxLength={80} value={editor.first_name || ''} onChange={e=>setEditor({...editor,first_name:e.target.value})} className="mt-2 min-h-11 w-full border border-slate-300 px-3 text-sm font-normal"/></label>
          <label className="text-sm font-bold">Last name<input maxLength={80} value={editor.last_name || ''} onChange={e=>setEditor({...editor,last_name:e.target.value})} className="mt-2 min-h-11 w-full border border-slate-300 px-3 text-sm font-normal"/></label>
          <label className="text-sm font-bold">Rank<select value={editor.rank_id || ''} onChange={e=>setEditor({...editor,rank_id:e.target.value || null})} className="mt-2 min-h-11 w-full border border-slate-300 bg-white px-3 text-sm font-normal"><option value="">Unranked</option>{editableRanks.map(rank=><option key={rank.id} value={rank.id}>{rank.name}</option>)}</select></label>
          <label className="text-sm font-bold">Service<select value={editor.service_id || ''} onChange={e=>setEditor({...editor,service_id:e.target.value || null,division_id:null})} className="mt-2 min-h-11 w-full border border-slate-300 bg-white px-3 text-sm font-normal"><option value="">No service</option>{options.services.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label className="text-sm font-bold">Division<select value={editor.division_id || ''} onChange={e=>setEditor({...editor,division_id:e.target.value || null})} className="mt-2 min-h-11 w-full border border-slate-300 bg-white px-3 text-sm font-normal"><option value="">No division</option>{options.divisions.filter(item=>!editor.service_id || !item.service_id || item.service_id===editor.service_id).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label className="text-sm font-bold">Roblox User ID<input value={editor.roblox_id || ''} onChange={e=>setEditor({...editor,roblox_id:e.target.value})} inputMode="numeric" maxLength={30} className="mt-2 min-h-11 w-full border border-slate-300 px-3 text-sm font-normal"/></label>
          <label className="text-sm font-bold">Discord User ID<input value={editor.discord_id || ''} onChange={e=>setEditor({...editor,discord_id:e.target.value})} maxLength={40} className="mt-2 min-h-11 w-full border border-slate-300 px-3 text-sm font-normal"/></label>
          <label className="text-sm font-bold">Civilian score<input type="number" min="0" max="1000000" value={editor.civ_score} onChange={e=>setEditor({...editor,civ_score:Number(e.target.value)})} className="mt-2 min-h-11 w-full border border-slate-300 px-3 text-sm font-normal"/></label>
          <label className="text-sm font-bold lg:col-span-3">Last online<input type="datetime-local" value={editor.last_online ? new Date(editor.last_online).toISOString().slice(0,16) : ''} onChange={e=>setEditor({...editor,last_online:e.target.value ? new Date(e.target.value).toISOString() : null})} className="mt-2 min-h-11 w-full border border-slate-300 px-3 text-sm font-normal sm:max-w-sm"/></label>
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          <fieldset><legend className="text-sm font-extrabold">User groups</legend><p className="my-2 text-xs text-slate-500">You can only assign groups whose permissions you already hold.</p><div className="grid gap-2 sm:grid-cols-2">{options.userGroups.map(group=><label key={group.id} className="flex items-center gap-2 border border-slate-200 bg-slate-50 p-3 text-sm"><input type="checkbox" checked={editor.user_group_ids.includes(group.id)} onChange={e=>setEditor({...editor,user_group_ids:e.target.checked?[...editor.user_group_ids,group.id]:editor.user_group_ids.filter(id=>id!==group.id)})}/>{group.name}</label>)}</div></fieldset>
          <fieldset><legend className="text-sm font-extrabold">Training groups</legend>{!canManageTraining && <p className="my-2 text-xs text-slate-500">Your account can view these assignments but does not have permission to change them.</p>}<div className="mt-2 grid gap-2 sm:grid-cols-2">{options.trainingGroups.map(group=><label key={group.id} className="flex items-center gap-2 border border-slate-200 bg-slate-50 p-3 text-sm"><input type="checkbox" disabled={!canManageTraining} checked={editor.training_group_ids.includes(group.id)} onChange={e=>setEditor({...editor,training_group_ids:e.target.checked?[...editor.training_group_ids,group.id]:editor.training_group_ids.filter(id=>id!==group.id)})}/>{group.name}</label>)}</div></fieldset>
        </div>
        <div className="flex flex-wrap gap-3"><button disabled={busy || !editor.display_name.trim()} className="inline-flex min-h-11 items-center gap-2 bg-sky-800 px-5 text-sm font-bold text-white disabled:opacity-50"><Save size={16}/>{busy ? 'Saving…' : 'Save member changes'}</button><button type="button" onClick={()=>setEditor(null)} className="min-h-11 border border-slate-300 px-4 text-sm font-bold">Cancel</button></div>
      </form>}

      <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><Users className="text-sky-800"/><div><h2 className="text-xl font-extrabold">Member directory</h2><p className="text-sm text-slate-600">{members.length} registered members</p></div></div><label className="relative block w-full sm:max-w-sm"><Search className="absolute left-3 top-3 text-slate-500" size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search name, rank or division" className="min-h-11 w-full border border-slate-300 bg-white py-2 pl-10 pr-3 text-sm"/></label></div>
      {loading ? <p className="text-sm text-slate-600">Loading members…</p> : <section className="overflow-x-auto border border-slate-200 bg-white"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-slate-100 text-xs uppercase tracking-wide"><tr><th className="p-4">Member</th><th className="p-4">Rank</th><th className="p-4">Service</th><th className="p-4">Division</th><th className="p-4">Joined</th>{canEdit && <th className="p-4 text-right">Actions</th>}</tr></thead><tbody>{visible.map(member=><tr key={member.id} className="border-t border-slate-200"><td className="p-4 font-bold">{member.display_name}</td><td className="p-4">{member.ranks?.name ?? 'Unranked'}</td><td className="p-4">{member.services?.name ?? '—'}</td><td className="p-4">{member.divisions?.name ?? '—'}</td><td className="p-4">{new Date(member.created_at).toLocaleDateString()}</td>{canEdit && <td className="p-4 text-right"><button type="button" disabled={busy} onClick={()=>void openEditor(member.id)} className="inline-flex min-h-9 items-center gap-2 border border-slate-300 px-3 text-xs font-bold hover:bg-slate-50 disabled:opacity-50"><Pencil size={14}/> Edit</button></td>}</tr>)}</tbody></table>{!visible.length&&<p className="p-6 text-sm text-slate-500">No members match that search.</p>}</section>}
      {!canEdit && !loading && <p className="text-xs text-slate-500">Your account has directory access but does not have the members.update permission required to edit profiles.</p>}
    </div>
  </main>
}
