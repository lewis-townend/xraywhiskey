import { useEffect,useState } from 'react'
import { CalendarDays,ClipboardCheck,Newspaper,UserRound,Building2,ClipboardList,ShieldCheck,ArrowUpRight } from 'lucide-react'
import { getMyProfile,getMyPermissions,getSession,listNewsArticles } from '../lib/supabase'
import type { MemberProfile,NewsArticle } from '../lib/supabase'
import { SiteFooter } from '../components/SiteChrome'

function EmptyPanel({icon:Icon,title,description}:{icon:typeof CalendarDays;title:string;description:string}) {
 return <section className="wyrp-panel"><Icon size={25}/><h2>{title}</h2><p>{description}</p><span className="wyrp-status">Nothing scheduled yet</span></section>
}
export default function MemberDashboard() {
 const [profile,setProfile]=useState<MemberProfile|null>(null)
 const [news,setNews]=useState<NewsArticle[]>([])
 const [permissions,setPermissions]=useState<string[]>([])
 const [loading,setLoading]=useState(true)
 const [error,setError]=useState('')
 useEffect(()=>{
  if(!getSession()){window.location.href='/account';return}
  Promise.all([getMyProfile(),listNewsArticles('members'),getMyPermissions()]).then(([member,articles,keys])=>{setProfile(member);setNews(articles);setPermissions(keys)}).catch(e=>setError(e instanceof Error?e.message:'Dashboard could not be loaded.')).finally(()=>setLoading(false))
 },[])
 const has=(...keys:string[])=>keys.some(key=>permissions.includes(key))||permissions.includes('web.dev')||permissions.includes('super.admin')
 const canHr=has('hr.view','hr.reviewer','cot.reviewer','members.read','members.update')
 const canHornbill=has('hornbill.access','web.dev','super.admin','configuration.manage','usergroup.manage','permission.edit')
 const canPermissions=has('permission.edit','usergroup.manage')
 if(loading)return <div className="wyrp-page"><main id="main-content" className="wyrp-main"><h1>Community dashboard</h1><p>Loading your member dashboard…</p></main><SiteFooter/></div>
 return <div className="wyrp-page page-enter"><main id="main-content" className="wyrp-main wyrp-main--wide">
  <nav className="wyrp-breadcrumb"><a href="/">Home</a> / Community dashboard</nav>
  <p className="wyrp-caption">COMMUNITY ACCOUNT</p><h1>Welcome back, {profile?.display_name||'there'}. </h1>
  {(canHr||canHornbill)&&<section className="wyrp-section"><p className="wyrp-caption">STAFF WORKSPACES</p><h2>Administration</h2><div className="wyrp-grid">{canHr&&<article className="wyrp-panel"><ClipboardList size={25}/><h3>HR</h3><p>Recruitment and member administration.</p><div className="wyrp-button-row"><a className="wyrp-button" href="/hr/engageats">Engageats HR <ArrowUpRight size={16} className="inline"/></a><a className="wyrp-button wyrp-button--secondary" href="/hr/members">HR Members</a></div></article>}{canHornbill&&<article className="wyrp-panel"><Building2 size={25}/><h3>Hornbill</h3><p>Community structure and administration.</p><div className="wyrp-button-row"><a className="wyrp-button" href="/hornbill">Open Hornbill <ArrowUpRight size={16} className="inline"/></a>{canPermissions&&<a className="wyrp-button wyrp-button--secondary" href="/hornbill/permissions"><ShieldCheck size={16} className="inline"/> Permissions</a>}</div></article>}</div></section>}
  <section className="member-welcome"><p>Your community at a glance. Keep up with the latest updates and everything happening across WYRP.</p><p><strong>Account status:</strong> {profile?.ranks?.name||'Non Member'}</p><div className="wyrp-button-row"><a className="wyrp-button" href="/profile"><UserRound size={17} className="inline"/> View your profile</a><a className="wyrp-button wyrp-button--secondary" href="/my-applications"><ClipboardList size={17} className="inline"/> My Applications</a></div></section>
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
 </main><SiteFooter/></div>
}
