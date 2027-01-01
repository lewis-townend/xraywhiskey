import { useEffect, useState, type FormEvent } from 'react'
import { ArrowLeft, Pencil, Plus, RefreshCw, Save, Trash2, X } from 'lucide-react'
import { deleteRank, getMyPermissions, getSession, listRanks, saveRank, type CommunityRank } from '../lib/supabase'

type RankForm = {
  name: string
  abbreviation: string
  sort_id: number
  description: string
  discord_member_rank_id: string
  discord_public_rank_id: string
  roblox_permission_level: number
}
const emptyForm: RankForm = { name: '', abbreviation: '', sort_id: 0, description: '', discord_member_rank_id: '', discord_public_rank_id: '', roblox_permission_level: 0 }
export default function HornbillRanksPage() {
  const [ranks, setRanks] = useState<CommunityRank[]>([])
  const [permissions, setPermissions] = useState<string[]>([])
  const [form, setForm] = useState<RankForm>(emptyForm)
  const [editing, setEditing] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const can = (key: string) => permissions.includes(key) || permissions.includes('web.dev') || permissions.includes('super.admin')
  async function refresh() {
    setLoading(true); setError('')
    try { const [rows, keys] = await Promise.all([listRanks(), getMyPermissions()]); setRanks(rows); setPermissions(keys) }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not load ranks.') }
    finally { setLoading(false) }
  }
  useEffect(() => { if (!getSession()) { window.location.href = '/account'; return }; void refresh() }, [])
  function edit(rank: CommunityRank) {
    setEditing(rank.id)
    setForm({ name: rank.name, abbreviation: rank.abbreviation ?? '', sort_id: rank.sort_id, description: rank.description ?? '', discord_member_rank_id: rank.discord_member_rank_id ?? '', discord_public_rank_id: rank.discord_public_rank_id ?? '', roblox_permission_level: rank.roblox_permission_level ?? 0 })
    setError(''); setNotice('')
  }
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (editing ? !can('ranks.update') : !can('ranks.create')) return
    setBusy(true); setError(''); setNotice('')
    try {
      await saveRank(form, editing ?? undefined)
      setForm(emptyForm); setEditing(null); await refresh()
      setNotice(editing ? 'Rank updated successfully.' : 'Rank created successfully.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save this rank.') }
    finally { setBusy(false) }
  }
  async function remove(rank: CommunityRank) {
    if (!can('ranks.delete') || rank.is_system) return
    if (!window.confirm(`Delete the rank “${rank.name}”? Members assigned to it may need to be reassigned first.`)) return
    setBusy(true); setError(''); setNotice('')
    try { await deleteRank(rank.id); await refresh(); setNotice('Rank deleted successfully.') }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not delete this rank.') }
    finally { setBusy(false) }
  }
  const canCreate = can('ranks.create'), canUpdate = can('ranks.update'), canDelete = can('ranks.delete')
  return <main className="wyrp-page page-enter member-workspace">
    <header className="member-workspace__hero"><div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-7 lg:px-8"><div><p className="wyrp-caption">HORNBILL WORKSPACE</p><h1 className="text-3xl font-black">Rank management</h1><p className="mt-1 text-sm text-slate-300">Maintain British rank names, abbreviations and connected platform settings.</p></div><div className="flex gap-2"><a href="/hornbill" className="inline-flex min-h-10 items-center gap-2 border border-slate-500 px-3 text-sm font-bold"><ArrowLeft size={16}/> Hornbill dashboard</a><button type="button" onClick={() => void refresh()} className="inline-flex min-h-10 items-center gap-2 border border-slate-500 px-3 text-sm font-bold"><RefreshCw size={16}/> Refresh</button></div></div></header>
    <div className="mx-auto max-w-7xl space-y-5 px-5 py-8 lg:px-8">
      {error && <p role="alert" className="border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>}
      {notice && <p role="status" className="border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</p>}
      {(canCreate || (editing && canUpdate)) && <form onSubmit={submit} className="space-y-4 border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between gap-3"><div><h2 className="text-xl font-extrabold">{editing ? 'Edit rank' : 'Create rank'}</h2><p className="text-sm text-slate-600">All rank metadata is maintained here in Hornbill.</p></div>{editing && <button type="button" onClick={() => { setEditing(null); setForm(emptyForm) }} className="inline-flex items-center gap-1 text-sm font-bold"><X size={16}/> Cancel</button>}</div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-sm font-bold">Rank name<input required maxLength={100} value={form.name} onChange={e=>setForm({...form,name:e.target.value})} className="mt-1 min-h-10 w-full border border-slate-300 px-3 font-normal"/></label>
          <label className="text-sm font-bold">British abbreviation<input required maxLength={20} value={form.abbreviation} onChange={e=>setForm({...form,abbreviation:e.target.value})} className="mt-1 min-h-10 w-full border border-slate-300 px-3 font-normal" placeholder="e.g. Sgt"/></label>
          <label className="text-sm font-bold">Display order<input required type="number" min={0} max={10000} value={form.sort_id} onChange={e=>setForm({...form,sort_id:Number(e.target.value)})} className="mt-1 min-h-10 w-full border border-slate-300 px-3 font-normal"/></label>
          <label className="text-sm font-bold sm:col-span-2">Description<textarea maxLength={500} value={form.description} onChange={e=>setForm({...form,description:e.target.value})} className="mt-1 min-h-10 w-full border border-slate-300 px-3 py-2 font-normal"/></label>
          <label className="text-sm font-bold">Roblox permission level<input type="number" min={0} max={1000000} value={form.roblox_permission_level} onChange={e=>setForm({...form,roblox_permission_level:Number(e.target.value)})} className="mt-1 min-h-10 w-full border border-slate-300 px-3 font-normal"/></label>
          <label className="text-sm font-bold">Discord member rank ID<input maxLength={100} value={form.discord_member_rank_id} onChange={e=>setForm({...form,discord_member_rank_id:e.target.value})} className="mt-1 min-h-10 w-full border border-slate-300 px-3 font-normal"/></label>
          <label className="text-sm font-bold">Discord public rank ID<input maxLength={100} value={form.discord_public_rank_id} onChange={e=>setForm({...form,discord_public_rank_id:e.target.value})} className="mt-1 min-h-10 w-full border border-slate-300 px-3 font-normal"/></label>
        </div>
        <button disabled={busy || !form.name.trim() || !form.abbreviation.trim()} className="inline-flex min-h-11 items-center gap-2 bg-sky-800 px-5 text-sm font-bold text-white disabled:opacity-50"><Save size={16}/>{busy ? 'Saving…' : editing ? 'Save rank changes' : 'Create rank'}</button>
      </form>}
      <section className="overflow-hidden border border-slate-200 bg-white"><div className="border-b border-slate-200 bg-slate-100 px-5 py-3 text-sm font-bold">{ranks.length} ranks</div>
        {loading ? <p className="p-5 text-sm text-slate-600">Loading ranks…</p> : <div className="divide-y divide-slate-200">{ranks.map(rank=><article key={rank.id} className="flex flex-wrap items-center justify-between gap-4 p-5"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-bold">{rank.name}</h3><span className="border border-sky-200 bg-sky-50 px-2 py-0.5 text-xs font-bold text-sky-900">{rank.abbreviation || 'No abbreviation'}</span>{rank.is_system && <span className="text-xs text-slate-500">System rank</span>}</div><p className="mt-1 text-sm text-slate-600">{rank.description || 'No description'}</p><p className="mt-1 text-xs text-slate-500">Order {rank.sort_id} · Roblox level {rank.roblox_permission_level}</p></div><div className="flex flex-wrap gap-2">{canUpdate && rank.name !== 'Web Developer' && <button type="button" onClick={()=>edit(rank)} className="inline-flex min-h-9 items-center gap-1 border border-slate-300 px-3 text-sm font-bold"><Pencil size={14}/> Edit</button>}{canDelete && !rank.is_system && <button type="button" onClick={()=>void remove(rank)} disabled={busy} className="inline-flex min-h-9 items-center gap-1 border border-red-300 px-3 text-sm font-bold text-red-700"><Trash2 size={14}/> Delete</button>}</div></article>)}</div>}
      </section>
      {!canCreate && !canUpdate && !canDelete && <p className="text-sm text-slate-600">You can view ranks, but your account does not have permission to change them.</p>}
    </div>
  </main>
}
