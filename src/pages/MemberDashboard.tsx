import { useEffect,useState } from 'react'
import { CalendarDays,ClipboardCheck,Shield,Newspaper,UserRound } from 'lucide-react'
import { getMyProfile,getSession,listNewsArticles } from '../lib/supabase'
import type { MemberProfile,NewsArticle } from '../lib/supabase'
import { SiteHeader,SiteFooter } from '../components/SiteChrome'
import BackToTop from '../components/BackToTop'

function EmptyPanel({icon:Icon,title,description}:{icon:typeof CalendarDays;title:string;description:string}) {
 return <section className="wyrp-panel"><Icon size={25}/><h2>{title}</h2><p>{description}</p><span className="wyrp-status">Nothing scheduled yet</span></section>
}
export default function MemberDashboard() {
 const [profile,setProfile]=useState<MemberProfile|null>(null)
 const [news,setNews]=useState<NewsArticle[]>([])
 const [loading,setLoading]=useState(true)
 const [error,setError]=useState('')
 useEffect(()=>{
  if(!getSession()){window.location.href='/account';return}
  Promise.all([getMyProfile(),listNewsArticles('members')]).then(([member,articles])=>{setProfile(member);setNews(articles)}).catch(e=>setError(e instanceof Error?e.message:'Dashboard could not be loaded.')).finally(()=>setLoading(false))
 },[])
 if(loading)return <div className="wyrp-page"><SiteHeader/><main id="main-content" className="wyrp-main"><h1>Member dashboard</h1><p>Loading your member dashboard…</p></main><SiteFooter/></div>
 return <div className="wyrp-page page-enter"><SiteHeader/><main id="main-content" className="wyrp-main wyrp-main--wide">
  <nav className="wyrp-breadcrumb"><a href="/">Home</a> / Member dashboard</nav>
  <p className="wyrp-caption">MEMBER SERVICES</p><h1>Welcome back, {profile?.display_name||'member'}.</h1>
  <section className="member-welcome"><p>Your community at a glance. Keep up with the latest updates and everything happening across WYRP.</p><p><strong>Current rank:</strong> {profile?.ranks?.name||'Member'}</p><a className="wyrp-button" href="/profile"><UserRound size={17} className="inline"/> View your profile</a></section>
  {error&&<p className="wyrp-alert" role="alert">{error}</p>}
  <section className="wyrp-section"><h2>Your dashboard</h2><div className="wyrp-grid wyrp-grid--three">
   <EmptyPanel icon={CalendarDays} title="Upcoming patrol" description="Your next organised patrol and its key details will appear here."/>
   <EmptyPanel icon={Newspaper} title="Your events" description="Events relevant to you and your service will be listed here."/>
   <EmptyPanel icon={ClipboardCheck} title="Outstanding actions" description="Actions assigned to you will appear here, with progress and completion tracking."/>
  </div></section>
  <section className="wyrp-section"><p className="wyrp-caption">FROM THE COMMUNITY</p><h2>Latest member news</h2>
   {news.length?<div className="wyrp-grid wyrp-grid--three">{news.slice(0,3).map(article=><article className="home-news-card" key={article.id}>{article.cover_image_url&&<img src={article.cover_image_url} alt=""/>}<h3>{article.title}</h3><p>{article.description}</p><a href={`/news?id=${article.id}`}>Read more</a></article>)}</div>:<p>There are no member news articles yet.</p>}
   <p className="mt-5"><a href="/news?audience=members">View member news</a></p>
  </section>
 </main><SiteFooter/><BackToTop/></div>
}
