import { useEffect,useState } from 'react'
import { ArrowLeft,FileText,LayoutDashboard,LogOut,Newspaper,Save,Trash2 } from 'lucide-react'
import { deleteNewsArticle,getMyProfile,getSession,listAllNewsArticles,saveNewsArticle,signOut } from '../lib/supabase'
import type { NewsArticle } from '../lib/supabase'
import BackToTop from '../components/BackToTop'

const blank={title:'',description:'',cover_image_url:'',body_markdown:'',audience:'public' as 'public'|'members',is_published:false}
export default function NewsAdminPage(){
 const [allowed,setAllowed]=useState(false)
 const [rows,setRows]=useState<NewsArticle[]>([])
 const [form,setForm]=useState<typeof blank&{id?:string}>(blank)
 const [loading,setLoading]=useState(true)
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const [notice,setNotice]=useState('')
 async function load(){const profile=await getMyProfile();if(profile?.ranks?.name!=='Web Developer')throw new Error('Only the superadmin can manage news.');setAllowed(true);setRows(await listAllNewsArticles())}
 useEffect(()=>{if(!getSession()){window.location.href='/account';return}load().catch(e=>setError(e instanceof Error?e.message:'Could not load news management.')).finally(()=>setLoading(false))},[])
 async function save(e:React.FormEvent){e.preventDefault();setBusy(true);setError('');setNotice('');try{await saveNewsArticle(form);setForm(blank);await load();setNotice('News article saved.')}catch(e){setError(e instanceof Error?e.message:'Could not save article.')}finally{setBusy(false)}}
 async function remove(id:string){if(!window.confirm('Delete this news article?'))return;setBusy(true);try{await deleteNewsArticle(id);await load();setNotice('Article deleted.')}catch(e){setError(e instanceof Error?e.message:'Could not delete article.')}finally{setBusy(false)}}
 async function logout(){await signOut();window.location.href='/account'}
 return <main className="wyrp-page page-enter admin-page admin-layout">
  <a className="wyrp-skip" href="#admin-news-main">Skip to main content</a>
  <aside className="admin-sidebar">
   <a href="/" className="flex items-center gap-3 text-sm font-extrabold tracking-tight"><span className="grid h-10 w-10 place-items-center bg-blue-600 text-white">WY</span><span>WEST YORKSHIRE<br/><small>ADMINISTRATION</small></span></a>
   <p>WORKSPACE</p>
   <nav aria-label="Administration navigation">
    <button onClick={()=>window.location.href='/admin'}><LayoutDashboard size={17}/> Overview</button>
    <button aria-current="page"><Newspaper size={17}/> News management</button>
   </nav>
   <div><div><p className="truncate text-sm font-bold">News administration</p><p className="text-xs">Web Developer</p></div><button onClick={logout} className="admin-signout"><LogOut size={16}/> <span>Sign out</span></button></div>
  </aside>
  <div className="admin-layout__main">
   <header className="admin-topbar">
    <div><p>WYRPC CONTROL CENTRE</p><h1>News management</h1></div>
    <div className="admin-topbar__actions"><div className="admin-topbar__primary-actions"><a href="/admin"><ArrowLeft size={15}/> Administration</a></div><div className="admin-topbar__icon-actions"><button type="button" className="admin-icon-button" aria-label="Back to administration" onClick={()=>window.location.href='/admin'}><LayoutDashboard size={17}/></button></div></div>
   </header>
   <section id="admin-news-main" className="admin-content admin-news-content">
    <p className="text-sm font-bold text-slate-600">WEB DEVELOPER ACCESS</p>
    <h2>Manage community news</h2>
    <p className="max-w-3xl text-base">Create public announcements and member-only updates. Published articles appear to their selected audience.</p>
    {error&&<div role="alert" className="my-5 border-l-4 border-red-700 bg-slate-50 p-4 text-base">{error}</div>}
    {notice&&<div role="status" className="my-5 border-l-4 border-green-700 bg-slate-50 p-4 text-base">{notice}</div>}
    {loading?<p>Loading news management…</p>:!allowed?<section className="border border-slate-400 p-5"><h3>Access restricted</h3><p>{error||'Only the superadmin can manage news.'}</p></section>:<div className="admin-news-grid">
     <form onSubmit={save}>
      <h3>{form.id?'Edit article':'Create an article'}</h3>
      <p className="text-sm text-slate-600">Fields marked as required must be completed.</p>
      <div className="mb-5"><label className="mb-2 block font-bold" htmlFor="article-title">Article title</label><input id="article-title" required maxLength={160} value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/></div>
      <div className="mb-5"><label className="mb-2 block font-bold" htmlFor="article-description">Short description</label><textarea id="article-description" required maxLength={500} rows={3} value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/><p className="mt-2 text-sm text-slate-600">Maximum 500 characters.</p></div>
      <div className="mb-5"><label className="mb-2 block font-bold" htmlFor="cover-url">Cover image URL</label><input id="cover-url" required type="url" value={form.cover_image_url} onChange={e=>setForm({...form,cover_image_url:e.target.value})} placeholder="https://…"/><p className="mt-2 text-sm text-slate-600">Use a wide image where possible.</p></div>
      {form.cover_image_url&&<img className="mb-5 max-h-52 w-full object-cover" src={form.cover_image_url} alt="Cover image preview"/>}
      <div className="mb-5"><label className="mb-2 block font-bold" htmlFor="audience">Who can read this article?</label><select id="audience" value={form.audience} onChange={e=>setForm({...form,audience:e.target.value as 'public'|'members'})}><option value="public">Everyone — public website and news</option><option value="members">Signed-in members only</option></select></div>
      <div className="mb-5"><label className="mb-2 block font-bold" htmlFor="article-body">Article content</label><textarea id="article-body" rows={14} value={form.body_markdown} onChange={e=>setForm({...form,body_markdown:e.target.value})} placeholder={'# Main heading\n\nYour article text…\n\n## Subheading\n\nMore details…'}/></div>
      <details><summary>Formatting help</summary><p className="mt-3 text-sm">Use <strong>#</strong> for a main heading, <strong>##</strong> for a subheading and a blank line between paragraphs. Markdown images can be included using the usual image syntax.</p></details>
      <label className="my-5 flex items-center gap-3 font-bold"><input className="!block !w-5 !min-h-0" type="checkbox" checked={form.is_published} onChange={e=>setForm({...form,is_published:e.target.checked})}/> Publish this article</label>
      <div className="flex flex-wrap gap-3"><button disabled={busy||!form.title.trim()||!form.description.trim()||!form.cover_image_url.trim()}>{busy?'Saving…':<><Save size={16} className="mr-2 inline"/> Save article</>}</button><button type="button" onClick={()=>setForm(blank)} className="border-slate-500">Clear form</button></div>
     </form>
     <section>
      <h3>Existing articles</h3>
      <p className="text-sm text-slate-600">Select an article to edit, preview or delete it.</p>
      {rows.length?<div className="admin-news-list">{rows.map(row=><article className="admin-news-item" key={row.id}>
       {row.cover_image_url&&<img src={row.cover_image_url} alt=""/>}
       <p className="mb-2 text-sm font-bold text-slate-600">{row.audience==='public'?'PUBLIC':'MEMBERS'} · {row.is_published?'PUBLISHED':'DRAFT'}</p>
       <h3>{row.title}</h3><p>{row.description}</p>
       <div className="flex flex-wrap gap-3"><button type="button" className="border-slate-500" onClick={()=>setForm({id:row.id,title:row.title,description:row.description,cover_image_url:row.cover_image_url,body_markdown:row.body_markdown,audience:row.audience,is_published:row.is_published})}>Edit</button><button type="button" disabled={busy} className="border-red-500" onClick={()=>void remove(row.id)}><Trash2 size={15} className="mr-1 inline"/> Delete</button><a href={`/news?id=${row.id}`}>Preview article</a></div>
      </article>)}</div>:<p>No articles have been created yet.</p>}
     </section>
    </div>}
   </section>
  </div>
  <BackToTop/>
 </main>
}
