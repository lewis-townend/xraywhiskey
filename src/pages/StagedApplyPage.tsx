import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowLeft, ArrowRight, CheckCircle2, ChevronRight, Save } from 'lucide-react'
import { SiteFooter } from '../components/SiteChrome'
import {
  getRecruitmentFormConfig, getSession, listRecruitmentApplications, listRecruitmentApplicationHistory, listRecruitmentApplicationComments,
  saveRecruitmentApplicationDraft, submitRecruitmentApplicationDraft, submitRecruitmentAssessment,
} from '../lib/supabase'
import type { RecruitmentApplication, RecruitmentFormConfig, RecruitmentQuestion, RecruitmentApplicationHistoryEntry, RecruitmentApplicationComment } from '../lib/supabase'
import { assessmentQuestions } from './ApplyPage'

const stageLabels: Record<string,string> = {
  draft:'Draft', submitted:'Submitted', cot_review:'Chief Officer Team review', hr_review:'HR review',
  assessment:'Assessment', interview:'Interview', accepted:'Accepted', rejected:'Not successful',
}
const countries = ["Afghanistan","Albania","Algeria","Andorra","Angola","Antigua and Barbuda","Argentina","Armenia","Australia","Austria","Azerbaijan","Bahamas","Bahrain","Bangladesh","Barbados","Belarus","Belgium","Belize","Benin","Bhutan","Bolivia","Bosnia and Herzegovina","Botswana","Brazil","Brunei","Bulgaria","Burkina Faso","Cambodia","Cameroon","Canada","Chile","China","Colombia","Costa Rica","Croatia","Cyprus","Czechia","Denmark","Dominican Republic","Ecuador","Egypt","Estonia","Ethiopia","Fiji","Finland","France","Georgia","Germany","Ghana","Greece","Hungary","Iceland","India","Indonesia","Iran","Iraq","Ireland","Israel","Italy","Jamaica","Japan","Jordan","Kenya","Kuwait","Latvia","Lebanon","Lithuania","Luxembourg","Malaysia","Maldives","Malta","Mexico","Monaco","Mongolia","Morocco","Nepal","Netherlands","New Zealand","Nigeria","North Korea","Norway","Pakistan","Panama","Peru","Philippines","Poland","Portugal","Qatar","Romania","Russia","Saudi Arabia","Serbia","Singapore","Slovakia","Slovenia","Somalia","South Africa","South Korea","Spain","Sri Lanka","Sweden","Switzerland","Syria","Taiwan","Thailand","Tunisia","Turkey","Ukraine","United Arab Emirates","United Kingdom","United States","Uruguay","Venezuela","Vietnam","Yemen","Zimbabwe","Burundi","Cabo Verde","Central African Republic","Chad","Comoros","Congo","Côte d’Ivoire","Cuba","Democratic Republic of the Congo","Djibouti","Dominica","El Salvador","Equatorial Guinea","Eritrea","Eswatini","Gabon","Gambia","Grenada","Guatemala","Guinea","Guinea-Bissau","Guyana","Haiti","Honduras","Kazakhstan","Kiribati","Kyrgyzstan","Laos","Lesotho","Liberia","Libya","Liechtenstein","Madagascar","Malawi","Mali","Marshall Islands","Mauritania","Mauritius","Micronesia","Moldova","Montenegro","Mozambique","Myanmar","Namibia","Nauru","Nicaragua","Niger","North Macedonia","Oman","Palau","Papua New Guinea","Paraguay","Rwanda","Saint Kitts and Nevis","Saint Lucia","Saint Vincent and the Grenadines","Samoa","San Marino","Sao Tome and Principe","Senegal","Seychelles","Sierra Leone","Solomon Islands","South Sudan","Sudan","Suriname","Tajikistan","Tanzania","Timor-Leste","Togo","Tonga","Trinidad and Tobago","Turkmenistan","Tuvalu","Uganda","Uzbekistan","Vanuatu","Vatican City","Zambia"]
const getVisibleQuestions = (questions: RecruitmentQuestion[], serviceId: string, roleId: string) =>
  questions.filter(q => (!q.service_ids?.length || q.service_ids.includes(serviceId)) && (!q.role_ids?.length || q.role_ids.includes(roleId)))

export default function StagedApplyPage() {
  const [config,setConfig] = useState<RecruitmentFormConfig|null>(null)
  const [applications,setApplications] = useState<RecruitmentApplication[]>([])
  const [draftId,setDraftId] = useState<string|null>(new URLSearchParams(window.location.search).get('draft'))
  const [answers,setAnswers] = useState<Record<string,string>>({})
  const [serviceId,setServiceId] = useState('')
  const [roleId,setRoleId] = useState('')
  const [declarations,setDeclarations] = useState<Record<string,boolean>>({})
  const [pageIndex,setPageIndex] = useState(0)
  const [history,setHistory] = useState<RecruitmentApplicationHistoryEntry[]>([])
   const [teamMessages,setTeamMessages] = useState<RecruitmentApplicationComment[]>([])
  const [assessmentAnswers,setAssessmentAnswers] = useState<Record<string,string>>({})
  const [loading,setLoading] = useState(true)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const [notice,setNotice] = useState('')
  const [sessionMissing,setSessionMissing] = useState(false)

  const active = applications.find(a => a.stage !== 'accepted' && a.stage !== 'rejected')
  const selectedDraft = applications.find(a => a.id === draftId && a.stage === 'draft')
  const pages = config?.pages ?? []
  const reviewIndex = pages.length + 1
  const declarationIndex = pages.length
  const totalSteps = pages.length + 2
  const applicableQuestions = pages.flatMap(p=>getVisibleQuestions(p.questions??[],serviceId,roleId))
  const questionTotal = applicableQuestions.length + 2
  const questionAnswered = applicableQuestions.filter(q=>Boolean(String(answers[q.id]??'').trim())).length + Number(Boolean(serviceId)) + Number(Boolean(roleId))
  const progress = questionTotal ? Math.round(questionAnswered/questionTotal*100) : 0
  const service = config?.services.find(s => s.id === serviceId)
  const role = service?.roles.find(r => r.id === roleId)
  const currentPage = pages[pageIndex]
  const visibleQuestions = useMemo(() => currentPage ? getVisibleQuestions(currentPage.questions ?? [],serviceId,roleId) : [],[currentPage,serviceId,roleId])

  async function reload() {
    const [formConfig,rows] = await Promise.all([getRecruitmentFormConfig(),listRecruitmentApplications()])
    setConfig(formConfig)
    const ownRows = rows.filter(row => row.applicant_profile_id === getSession()?.user.id)
    setApplications(ownRows)
    return ownRows
  }
  useEffect(() => {
    if (!getSession()) { setSessionMissing(true); setLoading(false); return }
    reload().then(rows => {
      const requestedId = new URLSearchParams(window.location.search).get('draft')
      const existing = rows.find(a => a.id === requestedId && a.stage === 'draft') ?? rows.find(a => a.stage === 'draft')
      if (existing) {
        setDraftId(existing.id)
        const data = existing.application_data ?? {}
        setAnswers((data.answers as Record<string,string>) ?? {})
        setServiceId(String(data.service_id ?? ''))
        setRoleId(String(data.role_id ?? ''))
        setDeclarations((data.declarations as Record<string,boolean>) ?? {})
      } else if (requestedId) {
        setDraftId(null)
        setError('That draft could not be found or is no longer editable. You can start a new application.')
      }
      const current = rows.find(a => a.stage !== 'draft' && a.stage !== 'accepted' && a.stage !== 'rejected')
      if (current) {
         Promise.all([listRecruitmentApplicationHistory(current.id),listRecruitmentApplicationComments(current.id)])
           .then(([updates,messages])=>{setHistory(updates);setTeamMessages(messages.filter(message=>message.visibility==='public'))})
           .catch(()=>{})
       }
    }).catch(e => setError(e instanceof Error ? e.message : 'The application form could not be loaded.'))
      .finally(()=>setLoading(false))
  },[])

  function payload() {
    return { service_id:serviceId, role_id:roleId, service:service?.name ?? '', role:role?.name ?? '', answers, declarations }
  }
  async function saveDraft(showNotice = true) {
    if (busy) return
    setBusy(true);setError('');setNotice('')
    try {
      const id = await saveRecruitmentApplicationDraft(draftId,payload())
      setDraftId(id)
      const url = new URL(window.location.href);url.searchParams.set('draft',id);window.history.replaceState(null,'',url)
      await reload()
      if(showNotice)setNotice('Draft saved. You can return to it from My Applications.')
      return id
    } catch(e) { setError(e instanceof Error ? e.message : 'Your draft could not be saved.') }
    finally { setBusy(false) }
  }
  function validateCurrentPage() {
    if (!currentPage) return true
    const missing = visibleQuestions.find(q => q.required && !String(answers[q.id] ?? '').trim())
    if (missing) { setError('Please complete: ' + missing.label); return false }
    if (pageIndex === 0) {
      if (!serviceId || !roleId) { setError('Choose a service and role before continuing.'); return false }
    }
    return true
  }
  async function nextPage() {
    if (!validateCurrentPage()) return
    const id = await saveDraft(false)
    if (!id) return
    setError('');setNotice('');setPageIndex(i=>Math.min(i+1,reviewIndex))
  }
  async function submitApplication(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!config || busy) return
    const missingDeclaration = config.declarations.find(d => d.required && !declarations[d.id])
    if (missingDeclaration) { setError('Please accept: ' + missingDeclaration.label); return }
    setBusy(true);setError('');setNotice('')
    try {
      const id = await saveRecruitmentApplicationDraft(draftId,payload())
      setDraftId(id)
      await submitRecruitmentApplicationDraft(id,payload())
      window.location.href='/my-applications'
    } catch(e) { setError(e instanceof Error ? e.message : 'Your application could not be submitted.') }
    finally { setBusy(false) }
  }
  async function sendAssessment(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!active || busy) return
    const sections = assessmentQuestions[String(active.application_data.service ?? '')] ?? []
    const count = sections.reduce((n,s)=>n+s.scenarios.length,0)
    if(Object.keys(assessmentAnswers).length!==count || Object.values(assessmentAnswers).some(v=>!v.trim())) { setError('Please answer every assessment scenario.');return }
    setBusy(true);setError('')
    try { await submitRecruitmentAssessment(active.id,assessmentAnswers);await reload();setNotice('Your assessment has been submitted.') }
    catch(e){setError(e instanceof Error?e.message:'Your assessment could not be submitted.')}
    finally{setBusy(false)}
  }

  if (loading) return <main className="wyrp-page"><div className="wyrp-main"><p>Loading Engageats…</p></div><SiteFooter/></main>
  if (sessionMissing) return <main className="wyrp-page"><div className="wyrp-main"><h1>Sign in to apply</h1><a className="wyrp-button" href="/account">Sign in</a></div><SiteFooter/></main>
  if (error && !config) return <main className="wyrp-page"><div className="wyrp-main"><h1>Engageats unavailable</h1><p role="alert">{error}</p></div><SiteFooter/></main>
  if (!config) return null

  if (active && active.stage !== 'draft') {
    const stages = config.pipeline.filter(s=>s.id!=='draft')
    const currentStageIndex = stages.findIndex(s=>s.id===active.stage)
    const sections = assessmentQuestions[String(active.application_data.service ?? '')] ?? []
    const savedAssessment = active.application_data.assessment_answers as Record<string,string>|undefined
    return <div className="wyrp-page page-enter"><main className="wyrp-main">
      <nav className="wyrp-breadcrumb"><a href="/">Home</a> / <a href="/my-applications">My Applications</a> / Current application</nav>
      <p className="wyrp-caption">ENGAGEATS</p><h1>Your application</h1>
      <p className="wyrp-lead">Your application is with the recruitment team. You can follow its progress below.</p>
      <section className="wyrp-panel mt-6">
        <div className="flex flex-wrap items-center justify-between gap-3"><h2>{String(active.application_data.role ?? 'Application')}</h2><span className="border px-3 py-1 text-sm font-bold">{stageLabels[active.stage]??active.stage}</span></div>
        <p className="mt-1 text-sm text-slate-600">{String(active.application_data.service??'')} · Submitted {new Date(active.created_at).toLocaleDateString()}</p>
        <div className="mt-5 h-3 overflow-hidden bg-slate-200" role="progressbar" aria-valuenow={Math.max(0,currentStageIndex+1)} aria-valuemin={0} aria-valuemax={stages.length}><div className="h-full bg-sky-800" style={{width:`${Math.max(0,(currentStageIndex+1)/stages.length*100)}%`}}/></div>
        <ol className="mt-4 grid gap-2 sm:grid-cols-3">{stages.map((s,i)=><li key={s.id} className={`border p-3 text-sm ${i<=currentStageIndex?'border-sky-700 bg-sky-50':'border-slate-200'}`}><strong>{i+1}. {s.label}</strong></li>)}</ol>
        {active.interview_at&&<section className="mt-6 border-l-4 border-sky-700 bg-sky-50 p-4" aria-labelledby="applicant-interview-details"><h3 id="applicant-interview-details" className="text-lg font-bold">Interview details</h3><p className="mt-2 text-sm"><strong>Date and time:</strong> {new Date(active.interview_at).toLocaleString()}</p>{active.interview_location&&<p className="mt-1 text-sm"><strong>Location or meeting method:</strong> {active.interview_location}</p>}{active.interview_details&&<div className="mt-3"><p className="text-sm font-bold">Instructions from the recruitment team</p><p className="mt-1 whitespace-pre-wrap text-sm">{active.interview_details}</p></div>}</section>}
        {active.stage==='assessment'&&<section className="mt-7 border-t pt-5"><h3 className="text-xl font-bold">Assessment</h3><p className="mt-2 text-sm text-slate-600">Answer each scenario in your own words.</p>{savedAssessment?<p className="mt-4 border-l-4 border-green-700 bg-green-50 p-4 font-semibold">Your assessment has been submitted and is awaiting review.</p>:<form onSubmit={sendAssessment} className="mt-5 space-y-6">{sections.map((section,si)=><fieldset key={section.title} className="border p-4"><legend className="px-2 font-bold">{si+1}. {section.title}</legend>{section.scenarios.map((question,qi)=>{const key=section.title+'_'+(qi+1);return <label key={key} className="mt-4 block text-sm font-semibold">Scenario {qi+1}: {question}<textarea required rows={5} maxLength={5000} value={assessmentAnswers[key]??''} onChange={e=>setAssessmentAnswers(current=>({...current,[key]:e.target.value}))} className="mt-2 block w-full border p-3 font-normal"/></label>})}</fieldset>)}<button disabled={busy} className="wyrp-button">{busy?'Submitting…':'Submit assessment'}</button></form>}</section>}
        {teamMessages.length>0&&<section className="mt-6 border-t pt-5" aria-labelledby="recruitment-team-messages"><h3 id="recruitment-team-messages" className="text-lg font-bold">Messages from the recruitment team</h3><p className="mt-1 text-sm text-slate-600">Updates and messages shared with you about this application.</p><ol className="mt-3 space-y-3">{teamMessages.map(message=><li key={message.id} className="border-l-4 border-sky-700 bg-sky-50 p-3"><div className="flex flex-wrap justify-between gap-2"><p className="text-sm font-bold">{message.author_name||'Recruitment team'}</p><p className="text-xs text-slate-600">{new Date(message.created_at).toLocaleString()}</p></div><p className="mt-2 whitespace-pre-wrap text-sm">{message.comment}</p></li>)}</ol></section>}
         {history.length>0&&<section className="mt-6 border-t pt-5"><h3 className="font-bold">Application updates</h3><ol className="mt-3 space-y-3">{history.map(item=><li key={item.id} className="border-l-2 border-slate-400 pl-3"><p className="text-sm font-bold">{item.from_stage===item.to_stage?(item.note||stageLabels[item.to_stage]):item.from_stage?stageLabels[item.from_stage]+' → '+stageLabels[item.to_stage]:stageLabels[item.to_stage]}</p><p className="text-xs text-slate-500">{new Date(item.created_at).toLocaleString()}</p>{item.note&&<p className="mt-1 text-sm">{item.note}</p>}</li>)}</ol></section>}
      </section>
      <p className="mt-5"><a className="font-bold underline" href="/my-applications">View all my applications</a></p>
    </main><SiteFooter/></div>
  }

  if (active?.stage==='draft' && !selectedDraft) return <main className="wyrp-page"><div className="wyrp-main"><h1>Continue your draft</h1><p>You already have an application draft.</p><a className="wyrp-button" href={`/engageats?draft=${active.id}`}>Continue application</a></div><SiteFooter/></main>

  const stepTitle = pageIndex < pages.length ? currentPage?.title : pageIndex===declarationIndex ? 'Declarations' : 'Review and submit'
  const stepDescription = pageIndex < pages.length ? currentPage?.description : pageIndex===declarationIndex ? 'Please read and accept both declarations before submitting.' : 'Check your answers before sending your application.'
  return <div className="wyrp-page page-enter"><main className="wyrp-main">
    <nav className="wyrp-breadcrumb"><a href="/">Home</a> / Engageats / <a href="/my-applications">My Applications</a></nav>
    <p className="wyrp-caption">JOIN WEST YORKSHIRE ROLEPLAY</p><h1>Community application</h1>
    <p className="wyrp-lead">You are applying to join West Yorkshire Roleplay Communities. Choose the service and role you are interested in, then complete the questions below.</p>
    {error&&<p className="wyrp-alert" role="alert">{error}</p>}{notice&&<p className="wyrp-alert" role="status">{notice}</p>}
    <section className="wyrp-panel mt-6">
      <div className="flex items-center justify-between gap-3"><p className="text-sm font-bold">Application progress</p><p className="text-sm font-bold tabular-nums">{progress}%</p></div>
      <div className="mt-2 h-5 overflow-hidden bg-slate-200" role="progressbar" aria-label="Questions answered" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}><div className="relative flex h-full items-center justify-end gap-0.5 bg-sky-800 px-1 text-white transition-all" style={{width:progress+'%'}}>{progress>0&&<><ChevronRight size={15} strokeWidth={3}/><ChevronRight size={15} strokeWidth={3}/><ChevronRight size={15} strokeWidth={3}/></>}</div></div><p className="mt-1 text-xs text-slate-600">{questionAnswered} of {questionTotal} questions answered</p>
      <ol className="mt-4 flex flex-wrap gap-2">{[...pages.map(p=>p.title),'Declarations','Review'].map((label,i)=><li key={label} className={`border px-3 py-2 text-xs font-bold ${i===pageIndex?'border-sky-800 bg-sky-50 text-sky-900':i<pageIndex?'border-emerald-700 text-emerald-800':'border-slate-200 text-slate-500'}`}>{i+1}. {label}</li>)}</ol>
    </section>
    <section className="wyrp-panel mt-6">
      <p className="wyrp-caption">STEP {pageIndex+1} OF {totalSteps}</p><h2>{stepTitle}</h2><p className="mt-1 text-sm text-slate-600">{stepDescription}</p>
      {pageIndex < pages.length && currentPage && <form onSubmit={e=>{e.preventDefault();void nextPage()}} className="mt-6 space-y-5">
        {visibleQuestions.map(q=><label key={q.id} className="block text-sm font-bold">{q.label}{q.required&&<span className="text-red-700"> *</span>}
          {q.id==='country'||q.label.toLowerCase().includes('country')?<select required={q.required} value={answers[q.id]??''} onChange={e=>setAnswers(v=>({...v,[q.id]:e.target.value}))} className="mt-2 block w-full border border-slate-400 bg-white p-3 font-normal"><option value="">Choose your country</option>{countries.map(country=><option key={country} value={country}>{country}</option>)}</select>:q.type==='textarea'?<textarea required={q.required} rows={5} maxLength={5000} value={answers[q.id]??''} onChange={e=>setAnswers(v=>({...v,[q.id]:e.target.value}))} className="mt-2 block w-full border border-slate-400 bg-white p-3 font-normal"/>:q.type==='select'?<select required={q.required} value={answers[q.id]??''} onChange={e=>setAnswers(v=>({...v,[q.id]:e.target.value}))} className="mt-2 block w-full border border-slate-400 bg-white p-3 font-normal"><option value="">Choose an option</option>{(q.options??[]).map(option=><option key={option}>{option}</option>)}</select>:<input required={q.required} maxLength={150} value={answers[q.id]??''} onChange={e=>setAnswers(v=>({...v,[q.id]:e.target.value}))} className="mt-2 block w-full border border-slate-400 bg-white p-3 font-normal"/>}
        </label>)}
        {pageIndex===0&&<div className="grid gap-5 sm:grid-cols-2 border-t pt-5"><label className="block text-sm font-bold">Which part of the community would you like to apply to? *<select required value={serviceId} onChange={e=>{setServiceId(e.target.value);setRoleId('')}} className="mt-2 block w-full border border-slate-400 bg-white p-3 font-normal"><option value="">Choose a service</option>{config.services.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label><label className="block text-sm font-bold">Which role are you applying for? *<select required value={roleId} onChange={e=>setRoleId(e.target.value)} disabled={!service} className="mt-2 block w-full border border-slate-400 bg-white p-3 font-normal"><option value="">Choose a role</option>{service?.roles.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label></div>}
        <div className="flex flex-wrap gap-3 pt-3">{pageIndex>0&&<button type="button" disabled={busy} onClick={()=>setPageIndex(p=>Math.max(0,p-1))} className="wyrp-button wyrp-button--secondary"><ArrowLeft size={16} className="inline"/> Back</button>}<button type="button" disabled={busy} onClick={()=>void saveDraft()} className="wyrp-button wyrp-button--secondary"><Save size={16} className="inline"/> Save draft</button><button disabled={busy} className="wyrp-button">{busy?'Saving…':'Continue'} <ArrowRight size={16} className="inline"/></button></div>
      </form>}
      {pageIndex===declarationIndex&&<form onSubmit={e=>{e.preventDefault();setPageIndex(reviewIndex)}} className="mt-6 space-y-5">{config.declarations.map(d=><label key={d.id} className="flex items-start gap-3 border p-4 text-sm font-semibold"><input type="checkbox" required={d.required} checked={Boolean(declarations[d.id])} onChange={e=>setDeclarations(v=>({...v,[d.id]:e.target.checked}))} className="mt-1 h-4 w-4"/><span>{d.url?<a href={d.url} target={d.url.startsWith('http')?'_blank':undefined} rel={d.url.startsWith('http')?'noreferrer':undefined} className="underline">{d.label}</a>:d.label}{d.required&&<strong className="text-red-700">*</strong>}</span></label>)}<div className="flex flex-wrap gap-3"><button type="button" className="wyrp-button wyrp-button--secondary" onClick={()=>setPageIndex(pages.length-1)}><ArrowLeft size={16} className="inline"/> Back</button><button type="button" disabled={busy} className="wyrp-button wyrp-button--secondary" onClick={()=>void saveDraft()}><Save size={16} className="inline"/> Save draft</button><button className="wyrp-button">Review application <ArrowRight size={16} className="inline"/></button></div></form>}
      {pageIndex===reviewIndex&&<form onSubmit={submitApplication} className="mt-6 space-y-5">
        <div className="border p-4"><h3 className="font-bold">Community application</h3><p className="mt-2 text-sm">{service?.name} · {role?.name}</p></div>
        {pages.map(page=><section key={page.id} className="border p-4"><div className="flex items-center justify-between"><h3 className="font-bold">{page.title}</h3><button type="button" className="text-sm font-bold underline" onClick={()=>setPageIndex(pages.findIndex(p=>p.id===page.id))}>Edit</button></div>{getVisibleQuestions(page.questions??[],serviceId,roleId).map(q=><div key={q.id} className="mt-3"><p className="text-xs font-bold text-slate-500">{q.label}</p><p className="whitespace-pre-wrap text-sm">{answers[q.id]||'—'}</p></div>)}</section>)}
        <section className="border p-4"><h3 className="font-bold">Declarations</h3>{config.declarations.map(d=><p key={d.id} className="mt-2 text-sm"><CheckCircle2 size={16} className="mr-2 inline text-emerald-700"/>{d.label}</p>)}</section>
        <div className="flex flex-wrap gap-3"><button type="button" disabled={busy} className="wyrp-button wyrp-button--secondary" onClick={()=>setPageIndex(declarationIndex)}><ArrowLeft size={16} className="inline"/> Back</button><button type="button" disabled={busy} className="wyrp-button wyrp-button--secondary" onClick={()=>void saveDraft()}><Save size={16} className="inline"/> Save draft</button><button disabled={busy} className="wyrp-button">{busy?'Submitting…':'Submit application'} <ArrowRight size={16} className="inline"/></button></div>
      </form>}
    </section>
    <p className="mt-5 text-sm text-slate-600">You can leave and return later. Your saved draft is available from <a href="/my-applications" className="font-bold underline">My Applications</a>.</p>
  </main><SiteFooter/></div>
}
