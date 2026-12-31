import { useEffect,useState } from 'react'
import { ArrowLeft,ArrowRight,Newspaper } from 'lucide-react'
import { listNewsArticles } from '../lib/supabase'
import type { NewsArticle } from '../lib/supabase'
import { SiteHeader,SiteFooter } from '../components/SiteChrome'
import BackToTop from '../components/BackToTop'

function ArticleBody({markdown}:{markdown:string}) {
 return <div className="news-article">{markdown.split(/\n\s*\n/).filter(Boolean).map((raw,index)=>{
  const line=raw.trim()
  if(line.startsWith('### '))return <h3 key={index}>{line.slice(4)}</h3>
  if(line.startsWith('## '))return <h2 key={index}>{line.slice(3)}</h2>
  if(line.startsWith('# '))return <h2 key={index}>{line.slice(2)}</h2>
  const image=line.match(/^!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)$/)
  if(image)return <figure key={index}><img src={image[2]} alt={image[1]}/>{image[1]&&<figcaption>{image[1]}</figcaption>}</figure>
  return <p key={index}>{line.split('\n').map((part,i)=><span key={i}>{i>0&&<br/>}{part}</span>)}</p>
 })}</div>
}
export default function NewsPage() {
 const [articles,setArticles]=useState<NewsArticle[]>([])
 const [loading,setLoading]=useState(true)
 const [error,setError]=useState('')
 const params=new URLSearchParams(window.location.search)
 const id=params.get('id')
 const audience=params.get('audience')
 useEffect(()=>{listNewsArticles().then(setArticles).catch(e=>setError(e instanceof Error?e.message:'News could not be loaded.')).finally(()=>setLoading(false))},[])
 const article=id?articles.find(item=>item.id===id):null
 const visible=audience==='members'?articles.filter(item=>item.audience==='members'):articles.filter(item=>item.audience==='public')
 return <div className="wyrp-page page-enter"><SiteHeader/><main id="main-content" className="wyrp-main">
  <nav className="wyrp-breadcrumb"><a href="/">Home</a> / News</nav>
  {article?<><a href="/news" className="inline-flex items-center gap-2"><ArrowLeft size={16}/> All news</a><article className="mt-7"><p className="wyrp-caption">COMMUNITY NEWS</p><h1>{article.title}</h1><p className="wyrp-lead">{article.description}</p>{article.cover_image_url&&<img className="mb-8 w-full" src={article.cover_image_url} alt=""/>}<ArticleBody markdown={article.body_markdown}/></article></>:<>
   <p className="wyrp-caption">WEST YORKSHIRE ROLEPLAY</p><h1>News and updates</h1><p className="wyrp-lead">Announcements and information from across the community.</p>
   {loading?<p>Loading news…</p>:error?<p className="wyrp-alert" role="alert">{error}</p>:visible.length?<div className="news-list">{visible.map(item=><article className="news-card" key={item.id}>{item.cover_image_url&&<img src={item.cover_image_url} alt=""/>}<div><p className="wyrp-caption">{item.audience==='members'?'MEMBER UPDATE':'COMMUNITY NEWS'}</p><h2>{item.title}</h2><p>{item.description}</p><a href={`/news?id=${item.id}`}>Read this update <ArrowRight size={16} className="inline"/></a></div></article>)}</div>:<section className="wyrp-section"><Newspaper size={28}/><p>No news articles have been published yet.</p></section>}
  </>}
 </main><SiteFooter/><BackToTop/></div>
}
