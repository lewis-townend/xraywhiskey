import { useEffect, useState } from 'react'
import { ArrowRight, CalendarDays, ClipboardCheck, Shield, Newspaper, UserRound } from 'lucide-react'
import { getMyProfile, getSession, listNewsArticles } from '../lib/supabase'
import type { MemberProfile, NewsArticle } from '../lib/supabase'
import { SiteHeader, SiteFooter } from '../components/SiteChrome'\nimport BackToTop from '../components/BackToTop'

function EmptyPanel({ icon: Icon, title, description }: { icon: typeof CalendarDays; title: string; description: string }) {
  return <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
    <div className="flex items-start gap-4"><div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700"><Icon size={20}/></div><div><h2 className="text-lg font-extrabold">{title}</h2><p className="mt-2 text-sm leading-6 text-slate-500">{description}</p><p className="mt-5 inline-flex rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-500">Nothing scheduled yet</p></div></div>
  </section>
}

export default function MemberDashboard() {
  const [profile, setProfile] = useState<MemberProfile | null>(null)
  const [news, setNews] = useState<NewsArticle[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!getSession()) { window.location.href = '/account'; return }
    Promise.all([getMyProfile(), listNewsArticles('members')])
      .then(([member, articles]) => { setProfile(member); setNews(articles) })
      .catch(e => setError(e instanceof Error ? e.message : 'Dashboard could not be loaded.'))
      .finally(() => setLoading(false))
  }, [])
  if (loading) return <main className="min-h-screen bg-slate-50 p-10 text-center text-sm text-slate-500">Loading your member dashboard…</main>
  return <main id="main-content" className="gov-shell min-h-screen bg-[#f5f7fb] text-slate-900"><SiteHeader/>
    <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:py-14">
      <div className="relative overflow-hidden rounded-3xl bg-[#101b32] px-7 py-9 text-white shadow-xl sm:px-10 sm:py-12">
        <div className="pointer-events-none absolute -right-10 -top-24 h-72 w-72 rounded-full bg-blue-500/20 blur-3xl"/>
        <p className="text-xs font-extrabold tracking-[.22em] text-blue-300">WEST YORKSHIRE ROLEPLAY · MEMBER PORTAL</p>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">Welcome back, {profile?.display_name || 'member'}.</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300">Your community at a glance. Keep up with the latest updates and everything happening across WYRP.</p>
        <div className="mt-7 flex flex-wrap gap-3"><span className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-sm font-semibold"><Shield size={16}/> {profile?.ranks?.name || 'Member'}</span><a href="/profile" className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-slate-900 hover:bg-blue-50"><UserRound size={16}/> View profile</a></div>
      </div>
      {error && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      <div className="mt-8 grid gap-5 lg:grid-cols-3">
        <EmptyPanel icon={CalendarDays} title="Upcoming Patrol" description="Your next organised patrol and its key details will appear here."/>
        <EmptyPanel icon={Newspaper} title="Your Events" description="Events relevant to you and your service will be listed here."/>
        <EmptyPanel icon={ClipboardCheck} title="Outstanding Actions" description="Actions assigned to you will appear here, with progress and completion tracking."/>
      </div>
      <section className="mt-10">
        <div className="mb-5 flex items-end justify-between gap-4"><div><p className="text-xs font-extrabold tracking-[.2em] text-blue-700">FROM THE COMMUNITY</p><h2 className="mt-2 text-2xl font-extrabold tracking-tight">Latest News</h2></div><a href="/news?audience=members" className="inline-flex items-center gap-2 text-sm font-bold text-blue-700 hover:underline">All news <ArrowRight size={16}/></a></div>
        {news.length ? <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">{news.slice(0,3).map(article=><article key={article.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><img src={article.cover_image_url} alt="" className="aspect-video w-full object-cover"/><div className="p-5"><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Member update</p><h3 className="mt-2 text-lg font-extrabold">{article.title}</h3><p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-500">{article.description}</p><a href={`/news?id=${article.id}`} className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-blue-700">Read more <ArrowRight size={15}/></a></div></article>)}</div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-sm text-slate-500">There are no member news articles yet.</div>}
      </section>
    </div><SiteFooter/><BackToTop/></main>
}
