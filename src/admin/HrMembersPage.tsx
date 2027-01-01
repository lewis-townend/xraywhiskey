import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Pencil, RefreshCw, Search, Users, X, Save } from 'lucide-react'
import {
  getEditableMemberProfile, getMemberProfileOptions, getMyPermissions, getMyProfile,
  getSession, listHrMembers, listRanks, updateMemberProfileHr,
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
    const filtered = term
      ? members.filter(member => [member.first_name, member.last_name, member.display_name, member.ranks?.name, member.services?.name, member.divisions?.name].some(value => value?.toLocaleLowerCase().includes(term)))
      : members
    // Rank sort_id is ordered from the most senior rank (lowest value) down.
    return [...filtered].sort((a, b) => {
      const rankA = a.ranks?.sort_id ?? Number.POSITIVE_INFINITY
      const rankB = b.ranks?.sort_id ?? Number.POSITIVE_INFINITY
      if (rankA !== rankB) return rankA - rankB
      const nameA = [a.first_name, a.last_name].filter(Boolean).join(' ') || a.display_name || ''
      const nameB = [b.first_name, b.last_name].filter(Boolean).join(' ') || b.display_name || ''
      return nameA.localeCompare(nameB)
    })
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
      await updateMemberProfileHr(editor)
      setEditor(null); setNotice('Member profile updated successfully.')
      await refresh()
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not update this member profile.') }
    finally { setBusy(false) }
  }

  const editableRanks = ranks.filter(rank => rank.name !== 'Web Developer' && (
    permissions.includes('web.dev') || permissions.includes('super.admin') ||
    (myProfile?.ranks?.sort_id != null && rank.sort_id > myProfile.ranks.sort_id)
  ))

  return <main className="wyrp-page page-enter member-workspace">
    <header className="member-workspace__hero"><div><p className="wyrp-caption">HUMAN RESOURCES</p><h1>Members</h1><p>Member directory and profile management.</p></div><button type="button" onClick={() => void refresh()} className="wyrp-button inline-flex items-center gap-2"><RefreshCw size={16}/> Refresh</button></header>
    <div className="mx-auto max-w-7xl space-y-5 px-5 py-8 lg:px-8">
      {error && <p role="alert" className="border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>}
      {notice && <p role="status" className="border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</p>}

      {editor && <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/65 p-3 backdrop-blur-sm sm:p-6" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !busy) setEditor(null) }}>
        <form onSubmit={saveEditor} onMouseDown={event => event.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="hr-member-editor-title" className="my-auto max-h-[92vh] w-full max-w-4xl space-y-5 overflow-y-auto border border-slate-200 bg-white p-5 shadow-2xl sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold tracking-widest text-sky-800">MEMBER PROFILE</p><h2 id="hr-member-editor-title" className="mt-1 text-xl font-black">Edit {[editor.first_name, editor.last_name].map(value => value?.trim()).filter(Boolean).join(' ') || 'member'}</h2><p className="mt-1 text-xs text-slate-500">Account email: {editor.email || 'Not available'} · managed by account sign-in</p></div><button type="button" onClick={() => setEditor(null)} className="inline-flex min-h-10 items-center gap-2 border border-slate-300 px-3 text-sm font-bold"><X size={16}/> Close</button></div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-sm font-bold">First name<input maxLength={80} value={editor.first_name || ''} onChange={e=>setEditor({...editor,first_name:e.target.value})} className="mt-2 min-h-11 w-full border border-slate-300 px-3 text-sm font-normal"/></label>
          <label className="text-sm font-bold">Last name<input maxLength={80} value={editor.last_name || ''} onChange={e=>setEditor({...editor,last_name:e.target.value})} className="mt-2 min-h-11 w-full border border-slate-300 px-3 text-sm font-normal"/></label>
          <label className="text-sm font-bold">Rank<select value={editor.rank_id || ''} onChange={e=>setEditor({...editor,rank_id:e.target.value || null})} className="mt-2 min-h-11 w-full border border-slate-300 bg-white px-3 text-sm font-normal"><option value="">Unranked</option>{editableRanks.map(rank=><option key={rank.id} value={rank.id}>{rank.name}{rank.abbreviation ? ` (${rank.abbreviation})` : ''}</option>)}</select></label>
          <label className="text-sm font-bold">Service<select value={editor.service_id || ''} onChange={e=>setEditor({...editor,service_id:e.target.value || null,division_id:null})} className="mt-2 min-h-11 w-full border border-slate-300 bg-white px-3 text-sm font-normal"><option value="">No service</option>{options.services.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label className="text-sm font-bold">Division<select value={editor.division_id || ''} onChange={e=>setEditor({...editor,division_id:e.target.value || null})} className="mt-2 min-h-11 w-full border border-slate-300 bg-white px-3 text-sm font-normal"><option value="">No division</option>{options.divisions.filter(item=>!editor.service_id || !item.service_id || item.service_id===editor.service_id).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label className="text-sm font-bold">Roblox User ID<input value={editor.roblox_id || ''} onChange={e=>setEditor({...editor,roblox_id:e.target.value})} inputMode="numeric" maxLength={30} className="mt-2 min-h-11 w-full border border-slate-300 px-3 text-sm font-normal"/></label>
          <label className="text-sm font-bold">Discord User ID<input value={editor.discord_id || ''} onChange={e=>setEditor({...editor,discord_id:e.target.value})} maxLength={40} className="mt-2 min-h-11 w-full border border-slate-300 px-3 text-sm font-normal"/></label>
          <div className="text-sm font-bold">Last online<div className="mt-2 flex min-h-11 items-center border border-slate-200 bg-slate-50 px-3 text-sm font-normal text-slate-600">{editor.last_online && !Number.isNaN(Date.parse(editor.last_online)) ? new Date(editor.last_online).toLocaleString() : "Never recorded"}</div><p className="mt-1 text-xs font-normal text-slate-500">Automatically recorded activity · read-only</p></div>
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          <fieldset><legend className="text-sm font-extrabold">User groups</legend><p className="my-2 text-xs text-slate-500">You can only assign groups whose permissions you already hold.</p><div className="grid gap-2 sm:grid-cols-2">{options.userGroups.map(group=><label key={group.id} className="flex items-center gap-2 border border-slate-200 bg-slate-50 p-3 text-sm"><input type="checkbox" checked={editor.user_group_ids.includes(group.id)} onChange={e=>setEditor({...editor,user_group_ids:e.target.checked?[...editor.user_group_ids,group.id]:editor.user_group_ids.filter(id=>id!==group.id)})}/>{group.name}</label>)}</div></fieldset>
          <fieldset><legend className="text-sm font-extrabold">Training groups</legend>{!canManageTraining && <p className="my-2 text-xs text-slate-500">Your account can view these assignments but does not have permission to change them.</p>}<div className="mt-2 grid gap-2 sm:grid-cols-2">{options.trainingGroups.map(group=><label key={group.id} className="flex items-center gap-2 border border-slate-200 bg-slate-50 p-3 text-sm"><input type="checkbox" disabled={!canManageTraining} checked={editor.training_group_ids.includes(group.id)} onChange={e=>setEditor({...editor,training_group_ids:e.target.checked?[...editor.training_group_ids,group.id]:editor.training_group_ids.filter(id=>id!==group.id)})}/>{group.name}</label>)}</div></fieldset>
        </div>
        <div className="flex flex-wrap gap-3"><button disabled={busy || !`${editor.first_name || ''}${editor.last_name || ''}`.trim()} className="inline-flex min-h-11 items-center gap-2 bg-sky-800 px-5 text-sm font-bold text-white disabled:opacity-50"><Save size={16}/>{busy ? 'Saving…' : 'Save member changes'}</button><button type="button" onClick={()=>setEditor(null)} className="min-h-11 border border-slate-300 px-4 text-sm font-bold">Cancel</button></div>
        </form>
      </div>}

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="border border-slate-200 bg-white p-4"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Registered members</p><p className="mt-1 text-2xl font-black text-slate-900">{members.length}</p></div>
        <div className="border border-slate-200 bg-white p-4"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Showing results</p><p className="mt-1 text-2xl font-black text-slate-900">{visible.length}</p></div>
        <div className="border border-slate-200 bg-white p-4"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Directory access</p><p className="mt-1 text-sm font-bold text-slate-900">{canEdit ? 'View and edit profiles' : 'View profiles only'}</p></div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><Users className="text-sky-800"/><div><h2 className="text-xl font-extrabold">Member directory</h2><p className="text-sm text-slate-600">Browse and manage community member records</p></div></div><label className="relative block w-full sm:max-w-sm"><Search className="absolute left-3 top-3 text-slate-500" size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search name, rank or division" className="min-h-11 w-full border border-slate-300 bg-white py-2 pl-10 pr-3 text-sm"/></label></div>
      {loading ? <div className="space-y-3" aria-live="polite"><p className="text-sm text-slate-600">Loading member directory…</p><div className="h-16 animate-pulse bg-slate-100"/><div className="h-16 animate-pulse bg-slate-100"/><div className="h-16 animate-pulse bg-slate-100"/></div> : <section className="overflow-x-auto border border-slate-200 bg-white"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-slate-100 text-xs uppercase tracking-wide"><tr><th className="p-4">Member</th><th className="p-4">Rank</th><th className="p-4">Service</th><th className="p-4">Division</th><th className="p-4">Joined</th><th className="p-4">Last online</th>{canEdit && <th className="p-4 text-right">Actions</th>}</tr></thead><tbody>{visible.map(member=><tr key={member.id} className="border-t border-slate-200"><td className="p-4 font-bold">{[member.first_name, member.last_name].filter(Boolean).join(' ') || member.display_name}</td><td className="p-4">{member.ranks?.name ?? 'Unranked'}{member.ranks?.abbreviation ? ` (${member.ranks.abbreviation})` : ''}</td><td className="p-4">{member.services?.name ?? '—'}</td><td className="p-4">{member.divisions?.name ?? '—'}</td><td className="p-4">{new Date(member.created_at).toLocaleDateString()}</td><td className="p-4">{member.last_online && !Number.isNaN(Date.parse(member.last_online)) ? new Date(member.last_online).toLocaleString() : "Never recorded"}</td>{canEdit && <td className="p-4 text-right"><button type="button" disabled={busy} onClick={()=>void openEditor(member.id)} className="inline-flex min-h-9 items-center gap-2 border border-slate-300 px-3 text-xs font-bold hover:bg-slate-50 disabled:opacity-50"><Pencil size={14}/> Edit</button></td>}</tr>)}</tbody></table>{!visible.length&&<p className="p-6 text-sm text-slate-500">No members match that search.</p>}</section>}
      {!loading && visible.length > 0 && <p className="text-xs text-slate-500">Showing {visible.length} of {members.length} members.</p>}
      {!canEdit && !loading && <p className="text-xs text-slate-500">Your account has directory access but does not have the members.update permission required to edit profiles.</p>}
    </div>
  </main>
}
