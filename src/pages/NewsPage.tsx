import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, Newspaper } from 'lucide-react'
import { listNewsArticles } from '../lib/supabase'
import type { NewsArticle } from '../lib/supabase'
import { SiteHeader, SiteFooter } from '../components/SiteChrome'\nimport BackToTop from '../components/BackToTop'

function ArticleBody({ markdown }: { markdown: string }) {
  return <div className="space-y-5 text-base leading-8 text-slate-700">{markdown.split(/\n\s*\n/).filter(Boolean).map((raw, index) => {
    const line = raw.trim()
    if (line.startsWith('### ')) return <h3 key={index} className="pt-3 text-xl font-extrabold text-slate-900">{line.slice(4)}</h3>
    if (line.startsWith('## ')) return <h2 key={index} className="pt-4 text-2xl font-extrabold tracking-tight text-slate-900">{line.slice(3)}</h2>
    if (line.startsWith('# ')) return <h2 key={index} className="pt-4 text-3xl font-extrabold tracking-tight text-slate-900">{line.slice(2)}</h2>
    const image = line.match(/^!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)$/)
    if (image) return <figure key={index}><img src={image[2]} alt={image[1]} className="w-full rounded-2xl object-cover"/>{image[1] && <figcaption className="mt-2 text-center text-sm text-slate-500">{image[1]}</figcaption>}</figure>
    return <p key={index}>{line.split('\n').map((part,i)=><span key={i}>{i>0 && <br/>}{part}</span>)}</p>
  })}</div>
}

export default function NewsPage() {
  const [articles, setArticles] = useState<NewsArticle[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const id = new URLSearchParams(window.location.search).get('id')
  const audience = new URLSearchParams(window.location.search).get('audience')
  useEffect(() => { listNewsArticles().then(setArticles).catch(e=>setError(e instanceof Error ? e.message : 'News could not be loaded.')).finally(()=>setLoading(false)) }, [])
  const article = id ? articles.find(item=>item.id===id) : null
  const visible = audience === 'members' ? articles.filter(item=>item.audience==='members') : articles.filter(item=>item.audience==='public')
  return <main id="main-content" className="gov-shell min-h-screen bg-[#f5f7fb] text-slate-900"><SiteHeader/><div className="mx-auto max-w-6xl px-5 py-10 sm:px-8 lg:py-14">
    <a href="/" className="mb-7 inline-flex items-center gap-2 text-sm font-bold text-blue-700 hover:underline"><ArrowLeft size={16}/> Back to website</a>
    {loading ? <p className="rounded-2xl bg-white p-8 text-sm text-slate-500">Loading news…</p> : error ? <p role="alert" className="rounded-xl bg-red-50 p-5 text-sm text-red-700">{error}</p> : article ? <article className="mx-auto max-w-4xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
      <img src={article.cover_image_url} alt="" className="aspect-video w-full object-cover"/>
      <div className="px-6 py-8 sm:px-10 sm:py-10"><p className="text-xs font-extrabold tracking-[.2em] text-blue-700">{article.audience==='members'?'MEMBER NEWS':'LATEST NEWS'}</p><h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">{article.title}</h1><p className="mt-4 text-lg leading-7 text-slate-500">{article.description}</p><div className="my-8 border-t border-slate-100"/><ArticleBody markdown={article.body_markdown}/></div>
    </article> : <><div className="mb-9"><p className="text-xs font-extrabold tracking-[.2em] text-blue-700">WYRP UPDATES</p><h1 className="mt-2 text-3xl font-extrabold tracking-tight">Latest News</h1><p className="mt-3 text-sm text-slate-500">News, announcements and updates from West Yorkshire Roleplay.</p></div>
      {visible.length ? <div className="grid gap-6 md:grid-cols-2">{visible.map(item=><article key={item.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><img src={item.cover_image_url} alt="" className="aspect-video w-full object-cover"/><div className="p-6"><p className="text-xs font-bold uppercase tracking-wider text-blue-700">{item.audience==='members'?'Member update':'Community news'}</p><h2 className="mt-2 text-xl font-extrabold">{item.title}</h2><p className="mt-3 text-sm leading-6 text-slate-500">{item.description}</p><a href={`/news?id=${item.id}`} className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-blue-700">Read more <ArrowRight size={15}/></a></div></article>)}</div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center"><Newspaper className="mx-auto text-slate-400" size={28}/><p className="mt-3 text-sm text-slate-500">No news articles have been published yet.</p></div>}
    </>}
  </div><SiteFooter/><BackToTop/></main>
}
