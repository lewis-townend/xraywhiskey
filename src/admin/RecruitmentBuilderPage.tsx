import { useEffect,useState } from 'react'
import { ArrowLeft,Plus,Save,Trash2,RefreshCw } from 'lucide-react'
import { getRecruitmentFormConfig,getMyPermissions,getSession,saveRecruitmentFormConfig } from '../lib/supabase'
import type { RecruitmentFormConfig,RecruitmentFormPage,RecruitmentQuestion,RecruitmentService } from '../lib/supabase'
import BackToTop from '../components/BackToTop'

const slug=(value:string)=>value.toLowerCase().trim().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'')||'new_item'
const blankQuestion=(pageId:string,index:number):RecruitmentQuestion=>({id:slug(pageId+'_question_'+index),label:'New question',type:'textarea',required:true})
export default function RecruitmentBuilderPage(){
 const [config,setConfig]=useState<RecruitmentFormConfig|null>(null)
 const [selectedPage,setSelectedPage]=useState('')
 const [selectedService,setSelectedService]=useState('')
 const [permissions,setPermissions]=useState<string[]>([])
 const [loading,setLoading]=useState(true)
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const [notice,setNotice]=useState('')
 const allowed=permissions.includes('hr.reviewer')||permissions.includes('configuration.manage')||permissions.includes('web.dev')||permissions.includes('super.admin')
 const page=config?.pages.find(p=>p.id===selectedPage)??config?.pages[0]
 const service=config?.services.find(s=>s.id===selectedService)??config?.services[0]
 async function load(){
  const [cfg,keys]=await Promise.all([getRecruitmentFormConfig(),getMyPermissions()])
  setConfig(cfg);setPermissions(keys)
  setSelectedPage(current=>cfg.pages.some(p=>p.id===current)?current:cfg.pages[0]?.id??'')
  setSelectedService(current=>cfg.services.some(s=>s.id===current)?current:cfg.services[0]?.id??'')
 }
 useEffect(()=>{if(!getSession()){window.location.href='/account';return}load().catch(e=>setError(e instanceof Error?e.message:'Recruitment configuration could not be loaded.')).finally(()=>setLoading(false))},[])
 function updatePage(patch:Partial<RecruitmentFormPage>){
  if(!config||!page)return
  setConfig({...config,pages:config.pages.map(p=>p.id===page.id?{...p,...patch}:p)})
 }
 function updateQuestion(index:number,patch:Partial<RecruitmentQuestion>){
  if(!page)return
  updatePage({questions:page.questions.map((q,i)=>i===index?{...q,...patch}:q)})
 }
 function updateService(patch:Partial<RecruitmentService>){
  if(!config||!service)return
  setConfig({...config,services:config.services.map(s=>s.id===service.id?{...s,...patch}:s)})
 }
 async function save(){
  if(!config)return
  setBusy(true);setError('');setNotice('')
  try{await saveRecruitmentFormConfig(config);await load();setNotice('Recruitment form configuration saved. Changes are now available to applicants.')}
  catch(e){setError(e instanceof Error?e.message:'Could not save recruitment settings.')}
  finally{setBusy(false)}
 }
 function addPage(){
  if(!config)return
  const id='stage_'+(config.pages.length+1)
  const next:RecruitmentFormPage={id,title:'New stage',description:'Describe what applicants should complete on this page.',questions:[]}
  setConfig({...config,pages:[...config.pages,next]});setSelectedPage(id)
 }
 function addQuestion(){
  if(!page)return
  updatePage({questions:[...page.questions,blankQuestion(page.id,page.questions.length+1)]})
 }
 function addService(){
  if(!config)return
  const id='service_'+(config.services.length+1)
  const next:RecruitmentService={id,name:'New service',roles:[]}
  setConfig({...config,services:[...config.services,next]});setSelectedService(id)
 }
 function addRole(){
  if(!service)return
  updateService({roles:[...service.roles,{id:slug(service.id+'_role_'+(service.roles.length+1)),name:'New role'}]})
 }
 if(loading)return <main className="wyrp-page member-workspace"><div className="member-workspace__content">Loading recruitment builder…</div></main>
 return <main className="wyrp-page page-enter member-workspace">
  <header className="admin-topbar member-workspace__hero"><div><p>HORNBILL WORKSPACE</p><h1>Engageats form builder</h1><p className="mt-1 text-sm text-slate-300">Configure applicant stages, questions, services and roles.</p></div><div className="admin-topbar__actions"><div className="admin-topbar__primary-actions"><a href="/hornbill"><ArrowLeft size={15}/> Hornbill</a></div><div className="admin-topbar__icon-actions"><button className="admin-icon-button" aria-label="Refresh" onClick={()=>void load()}><RefreshCw size={17}/></button></div></div></header>
  <section className="admin-content">
   <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold tracking-widest text-sky-800">RECRUITMENT CONFIGURATION</p><h2>Application form builder</h2><p className="max-w-3xl text-sm text-slate-600">Build a page-by-page application journey. Changes are saved centrally and used by new and saved draft applications.</p></div><button type="button" onClick={()=>void save()} disabled={!allowed||busy||!config} className="wyrp-button"><Save size={16} className="inline"/>{busy?'Saving…':'Save configuration'}</button></div>
   {error&&<p role="alert" className="my-4 border-l-4 border-red-700 bg-red-50 p-4 text-sm">{error}</p>}{notice&&<p role="status" className="my-4 border-l-4 border-green-700 bg-green-50 p-4 text-sm">{notice}</p>}
   {!allowed?<section className="mt-5 border border-slate-300 bg-white p-5"><h3>Access restricted</h3><p>You need HR reviewer or configuration management permission to edit Engageats.</p></section>:config&&<>
    <section className="mt-6 border border-slate-200 bg-white p-5"><div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold text-sky-800">01 · SERVICES AND ROLES</p><h3 className="text-xl font-bold">Where applicants can apply</h3><p className="text-sm text-slate-600">Each service can contain multiple selectable roles.</p></div><button type="button" onClick={addService} className="wyrp-button"><Plus size={16} className="inline"/> Add service</button></div>
     <div className="mt-4 grid gap-5 lg:grid-cols-[240px_1fr]"><nav className="space-y-2">{config.services.map(s=><button type="button" key={s.id} onClick={()=>setSelectedService(s.id)} className={`block w-full border p-3 text-left text-sm font-bold ${service?.id===s.id?'border-sky-800 bg-sky-50':'border-slate-200'}`}>{s.name}<small className="mt-1 block font-mono text-[10px] font-normal text-slate-500">{s.id}</small></button>)}</nav>
      {service&&<div className="border border-slate-200 p-4"><label className="block text-sm font-bold">Service name<input value={service.name} onChange={e=>updateService({name:e.target.value})} className="mt-1 block w-full border p-2 font-normal"/></label><p className="mt-2 text-xs text-slate-500">Service ID: <code>{service.id}</code></p><p className="mt-4 text-sm font-bold">Roles</p><div className="mt-2 space-y-2">{service.roles.map((r,i)=><div key={r.id} className="flex gap-2"><input aria-label="Role name" value={r.name} onChange={e=>updateService({roles:service.roles.map((role,index)=>index===i?{...role,name:e.target.value}:role)})} className="min-w-0 flex-1 border p-2 text-sm"/><span className="self-center font-mono text-[10px] text-slate-500">{r.id}</span><button type="button" aria-label="Remove role" onClick={()=>updateService({roles:service.roles.filter((_,index)=>index!==i)})} className="border border-red-300 px-3 text-red-700"><Trash2 size={15}/></button></div>)}</div><button type="button" onClick={addRole} className="mt-3 border border-slate-400 px-3 py-2 text-sm font-bold"><Plus size={15} className="inline"/> Add role</button></div>}
     </div>
    </section>
    <section className="mt-6 border border-slate-200 bg-white p-5"><div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold text-sky-800">02 · APPLICATION PAGES</p><h3 className="text-xl font-bold">Stages and questions</h3><p className="text-sm text-slate-600">Each page becomes a step in the applicant's progress bar.</p></div><button type="button" onClick={addPage} className="wyrp-button"><Plus size={16} className="inline"/> Add page</button></div>
     <div className="mt-4 grid gap-5 lg:grid-cols-[240px_1fr]"><nav className="space-y-2">{config.pages.map((p,i)=><button type="button" key={p.id} onClick={()=>setSelectedPage(p.id)} className={`block w-full border p-3 text-left text-sm font-bold ${page?.id===p.id?'border-sky-800 bg-sky-50':'border-slate-200'}`}>{i+1}. {p.title}</button>)}</nav>
      {page&&<div className="space-y-4 border border-slate-200 p-4"><div className="grid gap-3 sm:grid-cols-2"><label className="text-sm font-bold">Page title<input value={page.title} onChange={e=>updatePage({title:e.target.value})} className="mt-1 block w-full border p-2 font-normal"/></label><label className="text-sm font-bold">Page ID<input value={page.id} onChange={e=>{const nextId=slug(e.target.value);setConfig({...config,pages:config.pages.map(item=>item.id===page.id?{...item,id:nextId}:item)});setSelectedPage(nextId)}} className="mt-1 block w-full border p-2 font-mono text-xs font-normal"/></label></div><label className="block text-sm font-bold">Description<textarea rows={2} value={page.description} onChange={e=>updatePage({description:e.target.value})} className="mt-1 block w-full border p-2 font-normal"/></label>
       <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="font-bold">Questions ({page.questions.length})</h4><button type="button" onClick={addQuestion} className="border border-slate-400 px-3 py-2 text-sm font-bold"><Plus size={15} className="inline"/> Add question</button></div>
       {page.questions.map((q,i)=><article key={q.id} className="border border-slate-200 p-3"><div className="grid gap-3 sm:grid-cols-[1fr_160px]"><label className="text-xs font-bold">Question label<input value={q.label} onChange={e=>updateQuestion(i,{label:e.target.value,id:slug(q.id||e.target.value)})} className="mt-1 block w-full border p-2 text-sm font-normal"/></label><label className="text-xs font-bold">Answer type<select value={q.type} onChange={e=>updateQuestion(i,{type:e.target.value as RecruitmentQuestion['type']})} className="mt-1 block w-full border bg-white p-2 text-sm font-normal"><option value="text">Short text</option><option value="textarea">Long answer</option><option value="select">Dropdown</option></select></label></div><div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-xs font-bold">Question ID<input value={q.id} onChange={e=>updateQuestion(i,{id:slug(e.target.value)})} className="mt-1 block w-full border p-2 font-mono text-xs font-normal"/></label><label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={q.required} onChange={e=>updateQuestion(i,{required:e.target.checked})}/> Required question</label></div>
        {q.type==='select'&&<label className="mt-3 block text-xs font-bold">Dropdown options (one per line)<textarea rows={3} value={(q.options??[]).join('\n')} onChange={e=>updateQuestion(i,{options:e.target.value.split('\n').map(v=>v.trim()).filter(Boolean)})} className="mt-1 block w-full border p-2 text-sm font-normal"/></label>}
        <div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-xs font-bold">Limit to service IDs (optional, comma-separated)<input value={(q.service_ids??[]).join(', ')} onChange={e=>updateQuestion(i,{service_ids:e.target.value.split(',').map(v=>slug(v)).filter(Boolean)})} placeholder="police, fire" className="mt-1 block w-full border p-2 text-xs font-normal"/></label><label className="text-xs font-bold">Limit to role IDs (optional, comma-separated)<input value={(q.role_ids??[]).join(', ')} onChange={e=>updateQuestion(i,{role_ids:e.target.value.split(',').map(v=>slug(v)).filter(Boolean)})} placeholder="police_officer" className="mt-1 block w-full border p-2 text-xs font-normal"/></label></div>
        <button type="button" onClick={()=>updatePage({questions:page.questions.filter((_,index)=>index!==i)})} className="mt-3 text-xs font-bold text-red-700 underline">Remove question</button>
       </article>)}
       <button type="button" onClick={()=>{if(!window.confirm('Delete this application page and all its questions?'))return;setConfig({...config,pages:config.pages.filter(p=>p.id!==page.id)});setSelectedPage(config.pages.find(p=>p.id!==page.id)?.id??'')}} className="text-sm font-bold text-red-700 underline">Delete page</button>
      </div>}
     </div>
    </section>
    <section className="mt-6 border border-slate-200 bg-white p-5"><p className="text-xs font-bold text-sky-800">03 · DECLARATIONS</p><h3 className="text-xl font-bold">Required applicant declarations</h3>{config.declarations.map((d,i)=><div key={d.id} className="mt-3 grid gap-3 border p-3 sm:grid-cols-[1fr_180px]"><label className="text-sm font-bold">Declaration text<input value={d.label} onChange={e=>setConfig({...config,declarations:config.declarations.map((item,index)=>index===i?{...item,label:e.target.value}:item)})} className="mt-1 block w-full border p-2 font-normal"/></label><label className="text-xs font-bold">Terms URL (optional)<input value={d.url??''} onChange={e=>setConfig({...config,declarations:config.declarations.map((item,index)=>index===i?{...item,url:e.target.value}:item)})} className="mt-1 block w-full border p-2 font-normal"/></label></div>)}</section>
    <section className="mt-6 border border-slate-200 bg-white p-5"><p className="text-xs font-bold text-sky-800">04 · REVIEW PIPELINE</p><h3 className="text-xl font-bold">Application progress labels</h3><p className="text-sm text-slate-600">These labels appear in the applicant progress tracker. The underlying review transitions remain controlled by the recruitment workflow.</p>{config.pipeline.map((s,i)=><label key={s.id} className="mt-3 block text-sm font-bold">{s.id.replace(/_/g,' ')}<input value={s.label} onChange={e=>setConfig({...config,pipeline:config.pipeline.map((item,index)=>index===i?{...item,label:e.target.value}:item)})} className="mt-1 block w-full max-w-xl border p-2 font-normal"/></label>)}</section>
    <div className="sticky bottom-3 mt-6 flex justify-end"><button type="button" onClick={()=>void save()} disabled={busy} className="wyrp-button shadow-lg"><Save size={16} className="inline"/>{busy?'Saving…':'Save all changes'}</button></div>
   </>}
  </section><BackToTop/>
 </main>
}
