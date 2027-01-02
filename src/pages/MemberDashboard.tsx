import { useEffect,useState } from 'react'
import { ClipboardCheck,Newspaper,UserRound,Building2,ClipboardList,ShieldCheck,ArrowUpRight } from 'lucide-react'
import { getMyProfile,getMyPermissions,getSession,listNewsArticles,listMyOutstandingCommunityForms,claimCommunityLibraryForm } from '../lib/supabase'
import type { MemberProfile,NewsArticle,OutstandingCommunityForm } from '../lib/supabase'
import { SiteFooter } from '../components/SiteChrome'

export default function MemberDashboard() {
 const [profile,setProfile]=useState<MemberProfile|null>(null)
 const [news,setNews]=useState<NewsArticle[]>([])
 const [permissions,setPermissions]=useState<string[]>([])
 const [outstandingForms,setOutstandingForms]=useState<OutstandingCommunityForm[]>([])
 const [claimingForm,setClaimingForm]=useState<string|null>(null)
 const [loading,setLoading]=useState(true)
 const [error,setError]=useState('')
 useEffect(()=>{
  if(!getSession()){window.location.href='/account';return}
  Promise.all([getMyProfile(),listNewsArticles('members'),getMyPermissions(),listMyOutstandingCommunityForms()]).then(([member,articles,keys,forms])=>{setProfile(member);setNews(articles);setPermissions(keys);setOutstandingForms(forms)}).catch(e=>setError(e instanceof Error?e.message:'Dashboard could not be loaded.')).finally(()=>setLoading(false))
 },[])
 const has=(...keys:string[])=>keys.some(key=>permissions.includes(key))||permissions.includes('web.dev')||permissions.includes('super.admin')
 async function claimForm(id:string){setClaimingForm(id);setError('');try{await claimCommunityLibraryForm(id);setOutstandingForms(await listMyOutstandingCommunityForms())}catch(e){setError(e instanceof Error?e.message:'Could not assign this form.');setOutstandingForms(await listMyOutstandingCommunityForms())}finally{setClaimingForm(null)}}
 const canHr=has('hr.view','hr.reviewer','cot.reviewer','members.read','members.update')
 const canHornbill=has('hornbill.access','web.dev','super.admin','configuration.manage','usergroup.manage','permission.edit')
 const canPermissions=has('permission.edit','usergroup.manage')
 if(loading)return <div className="wyrp-page"><main id="main-content" className="wyrp-main"><h1>Dashboard</h1><p>Loading your member dashboard…</p></main><SiteFooter/></div>
 return <div className="wyrp-page page-enter"><main id="main-content" className="wyrp-main wyrp-main--wide">
  <nav className="wyrp-breadcrumb"><a href="/">Home</a> / Dashboard</nav>
  <p className="wyrp-caption">COMMUNITY ACCOUNT</p><h1>Welcome back, {profile?.display_name||'there'}. </h1>
  {(canHr||canHornbill)&&<section className="wyrp-section"><p className="wyrp-caption">STAFF WORKSPACES</p><h2>Administration</h2><div className="wyrp-grid">{canHr&&<article className="wyrp-panel"><ClipboardList size={25}/><h3>HR</h3><p>Recruitment and member administration.</p><div className="wyrp-button-row"><a className="wyrp-button" href="/hr/engageats">Engageats HR <ArrowUpRight size={16} className="inline"/></a><a className="wyrp-button wyrp-button--secondary" href="/hr/members">HR Members</a></div></article>}{canHornbill&&<article className="wyrp-panel"><Building2 size={25}/><h3>Hornbill</h3><p>Community structure and administration.</p><div className="wyrp-button-row"><a className="wyrp-button" href="/hornbill">Open Hornbill <ArrowUpRight size={16} className="inline"/></a>{canPermissions&&<a className="wyrp-button wyrp-button--secondary" href="/hornbill/permissions"><ShieldCheck size={16} className="inline"/> Permissions</a>}</div></article>}</div></section>}
  <section className="member-welcome"><p>Your community at a glance. Keep up with the latest updates and everything happening across WYRPC.</p><p><strong>Account status:</strong> {profile?.ranks?.name||'Non Member'}{profile?.ranks?.abbreviation ? ` (${profile.ranks.abbreviation})` : ''}</p><div className="wyrp-button-row"><a className="wyrp-button" href="/profile"><UserRound size={17} className="inline"/> View your profile</a><a className="wyrp-button wyrp-button--secondary" href="/my-applications"><ClipboardList size={17} className="inline"/> My Applications</a></div></section>
  {error&&<p className="wyrp-alert" role="alert">{error}</p>}
  <section className="wyrp-section"><h2>Your dashboard</h2><div className="wyrp-grid wyrp-grid--three">
   <section className="wyrp-panel"><ClipboardList size={25}/><h3>My applications</h3><p>Review your current applications, saved drafts and recruitment updates.</p><a className="wyrp-button wyrp-button--secondary" href="/my-applications">Open My Applications <ArrowUpRight size={16} className="inline"/></a></section>
   <section className="wyrp-panel"><Newspaper size={25}/><h3>Community updates</h3><p>Catch up on announcements and information shared with the community.</p><a className="wyrp-button wyrp-button--secondary" href="/news">View community news <ArrowUpRight size={16} className="inline"/></a></section>
   <section className="wyrp-panel"><ClipboardCheck size={25}/><h3>Outstanding actions</h3><p>Forms assigned to you or awaiting a member of your User Groups.</p>{outstandingForms.length?<div className="mt-3 space-y-3">{outstandingForms.map(form=><div key={form.item_id} className="border border-slate-200 p-3"><h4 className="font-bold">{form.title}</h4>{form.description&&<p className="mt-1 text-sm">{form.description}</p>}{form.is_assigned_to_me?<p className="mt-2 text-xs font-bold text-green-800">Assigned to you</p>:<><p className="mt-2 text-xs text-slate-600">Unassigned · available to your User Group</p><button type="button" disabled={claimingForm===form.item_id} onClick={()=>void claimForm(form.item_id)} className="mt-2 min-h-9 bg-sky-800 px-3 text-sm font-bold text-white">{claimingForm===form.item_id?"Assigning…":"Assign to me"}</button></>}<a href={`/forms-documents?item=${encodeURIComponent(form.item_id)}`} className="mt-3 inline-flex min-h-9 items-center bg-sky-800 px-3 text-sm font-bold text-white">{form.is_assigned_to_me ? "Complete form" : "Open form"}</a></div>)}</div>:<span className="wyrp-status">No outstanding forms</span>}</section>
  </div></section>
  <section className="wyrp-section"><p className="wyrp-caption">FROM THE COMMUNITY</p><h2>Latest member news</h2>
   {news.length?<div className="wyrp-grid wyrp-grid--three">{news.slice(0,3).map(article=><article className="home-news-card" key={article.id}>{article.cover_image_url&&<img src={article.cover_image_url} alt=""/>}<h3>{article.title}</h3><p>{article.description}</p><a href={`/news?id=${article.id}`}>Read more</a></article>)}</div>:<p>There are no member news articles yet.</p>}
   <p className="mt-5"><a href="/news?audience=members">View member news</a></p>
  </section>
 </main><SiteFooter/></div>
}
