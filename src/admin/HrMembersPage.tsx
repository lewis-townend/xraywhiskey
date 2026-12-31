import { useEffect, useMemo, useState } from 'react'
import { Search, Users, RefreshCw } from 'lucide-react'
import { getMyPermissions, getSession, listMembers, type CommunityMember } from '../lib/supabase'

export default function HrMembersPage() {
  const [members, setMembers] = useState<CommunityMember[]>([])
  const [permissions, setPermissions] = useState<string[]>([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  async function refresh() {
    setLoading(true); setError('')
    try {
      const [myPermissions, rows] = await Promise.all([getMyPermissions(), listMembers()])
      setPermissions(myPermissions); setMembers(rows)
      if (!myPermissions.some(key => ['hr.view','members.read','web.dev','super.admin'].includes(key))) throw new Error('HR member-directory access is required.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not load the member directory.') }
    finally { setLoading(false) }
  }
  useEffect(() => { if (!getSession()) { window.location.href = '/account'; return }; void refresh() }, [])
  const visible = useMemo(() => {
    const term = query.trim().toLocaleLowerCase()
    if (!term) return members
    return members.filter(member => [member.display_name, member.ranks?.name, member.services?.name, member.divisions?.name].some(value => value?.toLocaleLowerCase().includes(term)))
  }, [members, query])
  return <main className="min-h-[80vh] bg-slate-50 text-slate-900">
    <section className="bg-slate-950 text-white"><div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-8 lg:px-8"><div><p className="text-xs font-bold tracking-[.2em] text-sky-300">HUMAN RESOURCES</p><h1 className="mt-2 text-3xl font-black">Members</h1><p className="mt-1 text-sm text-slate-300">Member directory and organisation overview.</p></div><button type="button" onClick={() => void refresh()} className="inline-flex min-h-11 items-center gap-2 border border-slate-600 px-4 text-sm font-bold hover:bg-slate-800"><RefreshCw size={16}/> Refresh</button></div></section>
    <div className="mx-auto max-w-7xl space-y-5 px-5 py-8 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><Users className="text-sky-800"/><div><h2 className="text-xl font-extrabold">Member directory</h2><p className="text-sm text-slate-600">{members.length} registered members</p></div></div><label className="relative block w-full sm:max-w-sm"><Search className="absolute left-3 top-3 text-slate-500" size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search name, rank or division" className="min-h-11 w-full border border-slate-300 bg-white py-2 pl-10 pr-3 text-sm"/></label></div>
      {error && <p role="alert" className="border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>}
      {loading ? <p className="text-sm text-slate-600">Loading members…</p> : <section className="overflow-x-auto border border-slate-200 bg-white"><table className="w-full min-w-[640px] text-left text-sm"><thead className="bg-slate-100 text-xs uppercase tracking-wide"><tr><th className="p-4">Member</th><th className="p-4">Rank</th><th className="p-4">Service</th><th className="p-4">Division</th><th className="p-4">Joined</th></tr></thead><tbody>{visible.map(member=><tr key={member.id} className="border-t border-slate-200"><td className="p-4 font-bold">{member.display_name}</td><td className="p-4">{member.ranks?.name ?? 'Unranked'}</td><td className="p-4">{member.services?.name ?? '—'}</td><td className="p-4">{member.divisions?.name ?? '—'}</td><td className="p-4">{new Date(member.created_at).toLocaleDateString()}</td></tr>)}</tbody></table>{!visible.length&&<p className="p-6 text-sm text-slate-500">No members match that search.</p>}</section>}
    </div>
  </main>
}
