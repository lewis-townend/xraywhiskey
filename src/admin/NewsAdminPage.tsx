import { useEffect, useState } from 'react'
import { ArrowLeft, Newspaper, Save, Trash2 } from 'lucide-react'
import { deleteNewsArticle, getMyProfile, getSession, listAllNewsArticles, saveNewsArticle } from '../lib/supabase'
import type { NewsArticle } from '../lib/supabase'
import { SiteHeader, SiteFooter } from '../components/SiteChrome'\nimport BackToTop from '../components/BackToTop'

const blank = { title:'', description:'', cover_image_url:'', body_markdown:'', audience:'public' as 'public'|'members', is_published:false }
export default function NewsAdminPage() {
  const [allowed,setAllowed]=useState(false)
  const [rows,setRows]=useState<NewsArticle[]>([])
  const [form,setForm]=useState<typeof blank & {id?:string}>(blank)
  const [loading,setLoading]=useState(true)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [notice,setNotice]=useState('')
  async function load(){ const profile=await getMyProfile(); if(profile?.ranks?.name!=='Web Developer') throw new Error('Only the superadmin can manage news.'); setAllowed(true); setRows(await listAllNewsArticles()) }
  useEffect(()=>{ if(!getSession()){window.location.href='/account';return} load().catch(e=>setError(e instanceof Error?e.message:'Could not load news management.')).finally(()=>setLoading(false)) },[])
  async function save(e:React.FormEvent){e.preventDefault();setBusy(true);setError('');setNotice('');try{await saveNewsArticle(form);setForm(blank);await load();setNotice('News article saved.')}catch(e){setError(e instanceof Error?e.message:'Could not save article.')}finally{setBusy(false)}}
  async function remove(id:string){if(!window.confirm('Delete this news article?'))return;setBusy(true);try{await deleteNewsArticle(id);await load();setNotice('Article deleted.')}catch(e){setError(e instanceof Error?e.message:'Could not delete article.')}finally{setBusy(false)}}
  return <main id="main-content" className="gov-shell min-h-screen bg-[#f5f7fb] text-slate-900"><SiteHeader/><div className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
    <a href="/admin" className="mb-6 inline-flex items-center gap-2 text-sm font-bold text-blue-700"><ArrowLeft size={16}/> Administration</a>
    <div className="mb-8"><p className="text-xs font-extrabold tracking-[.2em] text-blue-700">SUPERADMIN ONLY</p><h1 className="mt-2 text-3xl font-extrabold">News management</h1><p className="mt-2 text-sm text-slate-500">Create public announcements or member-only updates. Articles support Markdown headings, subheadings, paragraphs and inline images.</p></div>
    {error&&<p role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}{notice&&<p role="status" className="mb-4 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-700">{notice}</p>}
    {loading?<p className="rounded-xl bg-white p-6 text-sm text-slate-500">Loading…</p>:!allowed?<div className="rounded-xl border border-red-200 bg-white p-7"><h2 className="font-extrabold">Access restricted</h2><p className="mt-2 text-sm text-slate-500">{error||'Only the superadmin can manage news.'}</p></div>:<div className="grid gap-7 lg:grid-cols-[1.1fr_.9fr]">
      <form onSubmit={save} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between"><h2 className="text-lg font-extrabold">{form.id?'Edit article':'Create article'}</h2><button type="button" onClick={()=>setForm(blank)} className="text-xs font-bold text-slate-500">Clear form</button></div>
        <label className="block text-xs font-bold text-slate-600">Title<input required maxLength={160} value={form.title} onChange={e=>setForm({...form,title:e.target.value})} className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-3 text-sm"/></label>
        <label className="block text-xs font-bold text-slate-600">Short description<textarea required maxLength={500} rows={3} value={form.description} onChange={e=>setForm({...form,description:e.target.value})} className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-3 text-sm"/></label>
        <label className="block text-xs font-bold text-slate-600">16:9 cover image URL<input required type="url" value={form.cover_image_url} onChange={e=>setForm({...form,cover_image_url:e.target.value})} placeholder="https://…" className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-3 text-sm"/><span className="mt-1 block font-normal text-slate-400">Use an image with a 16:9 aspect ratio.</span></label>
        {form.cover_image_url&&<img src={form.cover_image_url} alt="Cover preview" className="aspect-video w-full rounded-xl object-cover"/>}
        <label className="block text-xs font-bold text-slate-600">Audience<select value={form.audience} onChange={e=>setForm({...form,audience:e.target.value as 'public'|'members'})} className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm"><option value="public">Public — visitor homepage and news</option><option value="members">Members — member dashboard only</option></select></label>
        <label className="block text-xs font-bold text-slate-600">Article content<textarea rows={14} value={form.body_markdown} onChange={e=>setForm({...form,body_markdown:e.target.value})} placeholder={'# Main heading\n\nYour article text…\n\n## Subheading\n\nMore details…\n\n![Image description](https://example.com/image.jpg)'} className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-3 font-mono text-sm leading-6"/></label>
        <p className="text-xs leading-5 text-slate-500">Formatting: # Heading, ## Subheading, ### Smaller heading, blank lines for paragraphs, and ![Alt text](image URL) for larger images within the article.</p>
        <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={form.is_published} onChange={e=>setForm({...form,is_published:e.target.checked})}/> Published and visible to its audience</label>
        <button disabled={busy||!form.title.trim()||!form.description.trim()||!form.cover_image_url.trim()} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white disabled:opacity-50"><Save size={16}/>{busy?'Saving…':'Save article'}</button>
      </form>
      <section className="space-y-3"><h2 className="text-lg font-extrabold">Existing articles</h2>{rows.length?rows.map(row=><article key={row.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><img src={row.cover_image_url} alt="" className="aspect-video w-full object-cover"/><div className="p-4"><div className="flex items-start justify-between gap-3"><div><h3 className="font-extrabold">{row.title}</h3><p className="mt-1 text-xs text-slate-500">{row.audience==='public'?'Public':'Members'} · {row.is_published?'Published':'Draft'}</p></div><Newspaper className="shrink-0 text-blue-600"/></div><p className="mt-2 line-clamp-2 text-sm text-slate-500">{row.description}</p><div className="mt-4 flex gap-2"><button onClick={()=>setForm({id:row.id,title:row.title,description:row.description,cover_image_url:row.cover_image_url,body_markdown:row.body_markdown,audience:row.audience,is_published:row.is_published})} className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700">Edit</button><button disabled={busy} onClick={()=>void remove(row.id)} className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-3 py-2 text-xs font-bold text-red-700"><Trash2 size={13}/> Delete</button><a href={`/news?id=${row.id}`} className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold text-slate-600">Preview</a></div></div></article>):<p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-500">No articles created yet.</p>}</section>
    </div>}
  </div><SiteFooter/><BackToTop/></main>
}
