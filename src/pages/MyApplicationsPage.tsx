import { useEffect,useState } from 'react'
import { ArrowRight,ChevronRight,ClipboardList,Clock3,FilePlus2 } from 'lucide-react'
import { getRecruitmentFormConfig,getSession,listRecruitmentApplications } from '../lib/supabase'
import type { RecruitmentApplication,RecruitmentFormConfig } from '../lib/supabase'
import { SiteFooter } from '../components/SiteChrome'

export default function MyApplicationsPage(){
 const [rows,setRows]=useState<RecruitmentApplication[]>([])
 const [config,setConfig]=useState<RecruitmentFormConfig|null>(null)
 const [loading,setLoading]=useState(true)
 const [error,setError]=useState('')
 useEffect(()=>{
  const session=getSession()
  if(!session){window.location.href='/account';return}
  Promise.all([listRecruitmentApplications(),getRecruitmentFormConfig()]).then(([apps,cfg])=>{
   setRows(apps.filter(a=>a.applicant_profile_id===session.user.id));setConfig(cfg)
  }).catch(e=>setError(e instanceof Error?e.message:'Your applications could not be loaded.')).finally(()=>setLoading(false))
 },[])
 const labels=Object.fromEntries((config?.pipeline??[]).map(s=>[s.id,s.label]))
 const progress=(app:RecruitmentApplication)=>{
  if(app.stage==='draft'){
   const data=app.application_data??{}
   const serviceId=String(data.service_id??'')
   const roleId=String(data.role_id??'')
   const questions=(config?.pages??[]).flatMap(page=>page.questions??[]).filter(q=>(!q.service_ids?.length||q.service_ids.includes(serviceId))&&(!q.role_ids?.length||q.role_ids.includes(roleId)))
   const answers=(data.answers as Record<string,string>)??{}
   const answered=questions.filter(q=>Boolean(String(answers[q.id]??'').trim())).length+Number(Boolean(serviceId))+Number(Boolean(roleId))
   return questions.length+2?Math.round(answered/(questions.length+2)*100):0
  }
  if(app.stage==='rejected')return 100
  const stages=(config?.pipeline??[]).filter(s=>s.id!=='rejected'&&s.id!=='draft')
  const index=stages.findIndex(s=>s.id===app.stage)
  return index<0?0:Math.round((index+1)/stages.length*100)
 }
 return <div className="wyrp-page page-enter"><main className="wyrp-main">
  <nav className="wyrp-breadcrumb"><a href="/">Home</a> / <a href="/xw">Community dashboard</a> / My Applications</nav>
  <p className="wyrp-caption">ENGAGEATS</p><h1>My Applications</h1>
  <p className="wyrp-lead">Track your application to join West Yorkshire Roleplay Communities, or continue a saved draft.</p>
  <div className="mt-6 flex flex-wrap gap-3"><a href="/engageats" className="wyrp-button"><FilePlus2 size={17} className="inline"/> Start an application</a><a href="/xw" className="wyrp-button wyrp-button--secondary">Member dashboard</a></div>
  {error&&<p role="alert" className="wyrp-alert mt-5">{error}</p>}
  {loading?<p className="mt-6">Loading your applications…</p>:rows.length===0?<section className="wyrp-panel mt-6"><ClipboardList size={28}/><h2>No applications yet</h2><p>You have not started an application. When you do, you can track it here.</p><a className="wyrp-button mt-4" href="/engageats">Start an application <ArrowRight size={16} className="inline"/></a></section>:
   <div className="mt-6 space-y-4">{rows.map(app=>{
    const draft=app.stage==='draft'
    const data=app.application_data??{}
    const stageLabel=draft?'Draft':labels[app.stage]??(app.stage==='accepted'?'Accepted':app.stage==='rejected'?'Not successful':app.stage)
    return <article key={app.id} className="wyrp-panel">
     <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="wyrp-caption">{draft?'SAVED DRAFT':'APPLICATION'}</p><h2 className="text-xl">{String(data.role??'Community application')}</h2><p className="mt-1 text-sm text-slate-600">{String(data.service??'Service not selected')} · {draft?'Last saved':'Started'} {new Date(app.updated_at).toLocaleDateString()}</p></div><span className="border border-slate-400 px-3 py-1 text-sm font-bold">{stageLabel}</span></div>
     {app.stage!=='rejected'&&<div className="mt-5"><div className="flex justify-between text-xs font-bold"><span>{draft?'Draft completion':'Application progress'}</span><span>{progress(app)}%</span></div><div className="mt-2 h-5 overflow-hidden bg-slate-200"><div className="flex h-full items-center justify-end gap-0.5 bg-sky-800 px-1 text-white" style={{width:progress(app)+'%'}}>{draft&&progress(app)>0&&<><ChevronRight size={14} strokeWidth={3}/><ChevronRight size={14} strokeWidth={3}/><ChevronRight size={14} strokeWidth={3}/></>}</div></div></div>}
     {draft?<p className="mt-3 text-sm text-slate-600">This application has not been submitted yet. You can continue where you left off.</p>:<p className="mt-3 text-sm text-slate-600">{app.stage==='accepted'?'Your application was successful.':app.stage==='rejected'?'This application has been closed.':'Your application is being reviewed. We will update this page when its stage changes.'}</p>}
     <div className="mt-4 flex flex-wrap items-center gap-3">{draft?<a className="wyrp-button" href={`/engageats?draft=${app.id}`}>Continue draft <ArrowRight size={16} className="inline"/></a>:app.stage==='accepted'||app.stage==='rejected'?<span className="text-sm font-semibold text-slate-600">Application closed</span>:<a className="font-bold underline" href="/engageats">View current application</a>}<span className="text-xs text-slate-500">Updated {new Date(app.updated_at).toLocaleString()}</span></div>
    </article>
   })}</div>}
  <section className="mt-8 border-t border-slate-300 pt-5"><p className="flex items-center gap-2 text-sm text-slate-600"><Clock3 size={16}/> Applications may take time to move between review stages. You can return here at any time to check for updates.</p></section>
 </main><SiteFooter/></div>
}
