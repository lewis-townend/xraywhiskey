import { useEffect,useState } from 'react'
import { ClipboardCheck,Newspaper,UserRound,Building2,ClipboardList,ShieldCheck,ArrowUpRight } from 'lucide-react'
import { getMyProfile,getMyPermissions,getSession,listNewsArticles,listMyOutstandingCommunityForms,listCommunityFormAssignmentTargets,assignCommunityLibraryForm } from '../lib/supabase'
import type { MemberProfile,NewsArticle,OutstandingCommunityForm } from '../lib/supabase'
import { SiteFooter } from '../components/SiteChrome'

export default function MemberDashboard() {
 const [profile,setProfile]=useState<MemberProfile|null>(null)
 const [news,setNews]=useState<NewsArticle[]>([])
 const [permissions,setPermissions]=useState<string[]>([])
 const [outstandingForms,setOutstandingForms]=useState<OutstandingCommunityForm[]>([])
 const [assigningForm,setAssigningForm]=useState<string|null>(null)
 const [assignmentTargets,setAssignmentTargets]=useState<Record<string,{profile_id:string;display_name:string}[]>>({})
 const [selectedAssignees,setSelectedAssignees]=useState<Record<string,string>>({})
 const [loading,setLoading]=useState(true)
 const [error,setError]=useState('')
 useEffect(()=>{
  if(!getSession()){window.location.href='/account';return}
  Promise.all([getMyProfile(),listNewsArticles('members'),getMyPermissions(),listMyOutstandingCommunityForms()]).then(async ([member,articles,keys,forms])=>{
   setProfile(member);setNews(articles);setPermissions(keys);setOutstandingForms(forms)
   const targetRows=await Promise.all(forms.map(async form=>[form.item_id,await listCommunityFormAssignmentTargets(form.item_id).catch(()=>[])] as const))
   setAssignmentTargets(Object.fromEntries(targetRows))
   const currentId=getSession()?.user.id??''
   setSelectedAssignees(Object.fromEntries(forms.map(form=>[form.item_id,form.assigned_profile_id??currentId])))
  }).catch(e=>setError(e instanceof Error?e.message:'Dashboard could not be loaded.')).finally(()=>setLoading(false))
 },[])
 const has=(...keys:string[])=>keys.some(key=>permissions.includes(key))||permissions.includes('web.dev')||permissions.includes('super.admin')
 async function assignForm(id:string){const profileId=selectedAssignees[id];if(!profileId)return;setAssigningForm(id);setError('');try{await assignCommunityLibraryForm(id,profileId);const forms=await listMyOutstandingCommunityForms();setOutstandingForms(forms);const targets=await Promise.all(forms.map(async form=>[form.item_id,await listCommunityFormAssignmentTargets(form.item_id).catch(()=>[])] as const));setAssignmentTargets(Object.fromEntries(targets));setSelectedAssignees(current=>Object.fromEntries(forms.map(form=>[form.item_id,current[form.item_id]??form.assigned_profile_id??getSession()?.user.id??''])))}catch(e){setError(e instanceof Error?e.message:'Could not assign this form.')}finally{setAssigningForm(null)}}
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
   <section className="wyrp-panel"><ClipboardCheck size={25}/><h3>Outstanding actions</h3><p>Forms assigned to you or available through your User Groups. Eligible members and administrators can assign them to any member, regardless of that member’s group.</p>{outstandingForms.length?<div className="mt-3 space-y-3">{outstandingForms.map(form=><div key={form.item_id} className="border border-slate-200 p-3"><h4 className="font-bold">{form.title}</h4>{form.description&&<p className="mt-1 text-sm">{form.description}</p>}<p className="mt-2 text-xs text-slate-600">{form.assigned_profile_id?form.is_assigned_to_me?'Assigned to you':`Assigned to ${form.assigned_name??'another member'}`:'Unassigned'}</p>{(assignmentTargets[form.item_id]?.length??0)>0&&<div className="mt-3 flex flex-wrap items-end gap-2"><label className="min-w-0 flex-1 text-xs font-bold">Assign to<select value={selectedAssignees[form.item_id]??form.assigned_profile_id??''} onChange={e=>setSelectedAssignees(current=>({...current,[form.item_id]:e.target.value}))} className="mt-1 block min-h-10 w-full border border-slate-300 bg-white px-2 text-sm font-normal">{assignmentTargets[form.item_id].map(target=><option key={target.profile_id} value={target.profile_id}>{target.display_name}</option>)}</select></label><button type="button" disabled={assigningForm===form.item_id||!selectedAssignees[form.item_id]} onClick={()=>void assignForm(form.item_id)} className="min-h-10 bg-sky-800 px-3 text-sm font-bold text-white">{assigningForm===form.item_id?'Saving…':'Assign'}</button></div>}{form.is_assigned_to_me&&<a href={`/forms-documents?item=${encodeURIComponent(form.item_id)}`} className="mt-3 inline-flex min-h-9 items-center bg-sky-800 px-3 text-sm font-bold text-white">Complete form</a>}</div>)}</div>:<span className="wyrp-status">No outstanding forms</span>}</section>
  </div></section>
  <section className="wyrp-section"><p className="wyrp-caption">FROM THE COMMUNITY</p><h2>Latest member news</h2>
   {news.length?<div className="wyrp-grid wyrp-grid--three">{news.slice(0,3).map(article=><article className="home-news-card" key={article.id}>{article.cover_image_url&&<img src={article.cover_image_url} alt=""/>}<h3>{article.title}</h3><p>{article.description}</p><a href={`/news?id=${article.id}`}>Read more</a></article>)}</div>:<p>There are no member news articles yet.</p>}
   <p className="mt-5"><a href="/news?audience=members">View member news</a></p>
  </section>
 </main><SiteFooter/></div>
}
