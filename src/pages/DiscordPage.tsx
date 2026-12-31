import { useEffect, useState } from 'react'
import { ArrowUpRight, Users, Globe2 } from 'lucide-react'
import { getPublicDiscordInvites } from '../lib/supabase'
import BackToTop from '../components/BackToTop'

export default function DiscordPage() {
  const [links, setLinks] = useState({ members: '', public: '' })
  const [loading, setLoading] = useState(true)
  useEffect(() => { void getPublicDiscordInvites().then(setLinks).catch(() => {}).finally(() => setLoading(false)) }, [])
  return <main className="gov-shell gov-public min-h-screen bg-[#f5f7fa] text-[#0b0c0c]">
    <header className="border-b border-slate-200 bg-white"><nav className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5"><a href="/" className="font-extrabold tracking-tight">WEST YORKSHIRE ROLEPLAY</a><a href="/" className="text-sm font-bold text-blue-700 hover:underline">Back to website</a></nav></header>
    <section className="mx-auto max-w-5xl px-6 py-20">
      <p className="text-xs font-extrabold tracking-[.2em] text-blue-700">STAY CONNECTED</p>
      <h1 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">Join our Discord community.</h1>
      <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-600">Choose the right space below. The public server is for visitors and people interested in WYRP. The members server is for existing community members.</p>
      <div className="mt-12 grid gap-6 md:grid-cols-2">
        <article className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm"><div className="grid h-12 w-12 place-items-center rounded-xl bg-blue-50 text-blue-700"><Globe2 size={24}/></div><h2 className="mt-6 text-2xl font-extrabold">Public Discord</h2><p className="mt-3 min-h-20 leading-7 text-slate-600">Meet the community, ask questions and learn more about joining West Yorkshire Roleplay.</p><a href={links.public || undefined} target="_blank" rel="noreferrer" aria-disabled={!links.public || loading} className="mt-6 inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-3 font-bold text-white hover:bg-blue-800 aria-disabled:opacity-50">{loading?'Loading invite…':'Join public Discord'} <ArrowUpRight size={17}/></a></article>
        <article className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm"><div className="grid h-12 w-12 place-items-center rounded-xl bg-slate-100 text-slate-800"><Users size={24}/></div><h2 className="mt-6 text-2xl font-extrabold">Members Discord</h2><p className="mt-3 min-h-20 leading-7 text-slate-600">For approved WYRP members to stay connected and access member community spaces.</p><a href={links.members || undefined} target="_blank" rel="noreferrer" aria-disabled={!links.members || loading} className="mt-6 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-3 font-bold text-white hover:bg-slate-700 aria-disabled:opacity-50">{loading?'Loading invite…':'Join members Discord'} <ArrowUpRight size={17}/></a></article>
      </div>
      {!loading && (!links.public || !links.members) && <p className="mt-6 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Discord invites have not been configured yet. Please contact a community administrator.</p>}
    </section><BackToTop/>
  </main>
}
