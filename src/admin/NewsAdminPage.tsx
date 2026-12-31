import { useEffect,useState } from 'react'
import { Newspaper,Save,Trash2 } from 'lucide-react'
import { deleteNewsArticle,getMyProfile,getSession,listAllNewsArticles,saveNewsArticle } from '../lib/supabase'
import type { NewsArticle } from '../lib/supabase'
import { SiteHeader,SiteFooter } from '../components/SiteChrome'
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
 return <div className="wyrp-page page-enter"><SiteHeader/><main id="main-content" className="wyrp-main wyrp-main--wide">
  <nav className="wyrp-breadcrumb"><a href="/">Home</a> / <a href="/admin">Administration</a> / News management</nav>
  <p className="wyrp-caption">WEB DEVELOPER ACCESS</p><h1>News management</h1><p className="wyrp-lead">Create public announcements and member-only updates for the WYRP community.</p>
  <p>Articles support Markdown headings, subheadings, paragraphs and inline images.</p>
  {error&&<p className="wyrp-alert" role="alert">{error}</p>}{notice&&<p className="wyrp-alert wyrp-alert--success" role="status">{notice}</p>}
  {loading?<p>Loading news management…</p>:!allowed?<section className="wyrp-panel"><h2>Access restricted</h2><p>{error||'Only the superadmin can manage news.'}</p></section>:<div className="wyrp-grid">
   <form onSubmit={save} className="wyrp-panel">
    <h2>{form.id?'Edit article':'Create article'}</h2><button type="button" className="wyrp-button wyrp-button--secondary mb-5" onClick={()=>setForm(blank)}>Clear form</button>
    <div className="wyrp-form-group"><label className="wyrp-label" htmlFor="article-title">Title</label><input id="article-title" className="wyrp-input" required maxLength={160} value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/></div>
    <div className="wyrp-form-group"><label className="wyrp-label" htmlFor="article-description">Short description</label><textarea id="article-description" className="wyrp-textarea" required maxLength={500} rows={3} value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></div>
    <div className="wyrp-form-group"><label className="wyrp-label" htmlFor="cover-url">Cover image URL</label><span className="wyrp-hint">Use a 16:9 image.</span><input id="cover-url" className="wyrp-input" required type="url" value={form.cover_image_url} onChange={e=>setForm({...form,cover_image_url:e.target.value})} placeholder="https://…"/></div>
    {form.cover_image_url&&<img className="mb-5 w-full" src={form.cover_image_url} alt="Cover preview"/>}
    <div className="wyrp-form-group"><label className="wyrp-label" htmlFor="audience">Audience</label><select id="audience" className="wyrp-select" value={form.audience} onChange={e=>setForm({...form,audience:e.target.value as 'public'|'members'})}><option value="public">Public — visitor homepage and news</option><option value="members">Members — member dashboard only</option></select></div>
    <div className="wyrp-form-group"><label className="wyrp-label" htmlFor="article-body">Article content</label><textarea id="article-body" className="wyrp-textarea" rows={14} value={form.body_markdown} onChange={e=>setForm({...form,body_markdown:e.target.value})} placeholder={'# Main heading\n\nYour article text…\n\n## Subheading\n\nMore details…'}/><span className="wyrp-hint">Use # for headings, ## for subheadings and blank lines between paragraphs.</span></div>
    <label className="block mb-5"><input type="checkbox" checked={form.is_published} onChange={e=>setForm({...form,is_published:e.target.checked})}/> Published and visible to its audience</label>
    <button className="wyrp-button" disabled={busy||!form.title.trim()||!form.description.trim()||!form.cover_image_url.trim()}><Save size={16} className="inline"/> {busy?'Saving…':'Save article'}</button>
   </form>
   <section><h2>Existing articles</h2>{rows.length?rows.map(row=><article className="wyrp-panel mb-5" key={row.id}>{row.cover_image_url&&<img src={row.cover_image_url} alt="" className="mb-4 w-full"/>}<p className="wyrp-caption">{row.audience==='public'?'PUBLIC':'MEMBERS'} · {row.is_published?'PUBLISHED':'DRAFT'}</p><h3>{row.title}</h3><p>{row.description}</p><div className="wyrp-button-row"><button className="wyrp-button wyrp-button--secondary" onClick={()=>setForm({id:row.id,title:row.title,description:row.description,cover_image_url:row.cover_image_url,body_markdown:row.body_markdown,audience:row.audience,is_published:row.is_published})}>Edit</button><button disabled={busy} className="wyrp-button wyrp-button--secondary" onClick={()=>void remove(row.id)}><Trash2 size={15} className="inline"/> Delete</button><a className="wyrp-button wyrp-button--secondary" href={`/news?id=${row.id}`}>Preview</a></div></article>):<p>No articles created yet.</p>}</section>
  </div>}
 </main><SiteFooter/><BackToTop/></div>
}
