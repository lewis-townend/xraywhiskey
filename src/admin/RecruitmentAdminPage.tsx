import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowLeft, ClipboardList, History, LogOut, MessageSquare, RefreshCw, Search, Send, Shield } from 'lucide-react'
import {
  addRecruitmentApplicationComment, decideRecruitmentApplication, deleteRecruitmentApplication, getMyPermissions, getSession, listRecruitmentApplications,
  listRecruitmentApplicationComments, listRecruitmentApplicationHistory, listMyRecruitmentNotifications,
  markRecruitmentNotificationRead, moveRecruitmentApplication,
  scheduleRecruitmentInterview,
  signOut,
} from '../lib/supabase'
import type {
  RecruitmentApplication, RecruitmentApplicationComment, RecruitmentApplicationHistoryEntry,
  RecruitmentNotification, RecruitmentStage,
} from '../lib/supabase'
import { assessmentQuestions } from '../pages/ApplyPage'

const stageLabels: Record<RecruitmentStage, string> = {
  draft: 'Draft',
  submitted: 'Submitted',
  cot_review: 'Chief Officer Team review',
  hr_review: 'HR review',
  assessment: 'Assessment',
  interview: 'Interview',
  accepted: 'Accepted',
  rejected: 'Rejected',
}
const dateLabel = (value: string) => new Date(value).toLocaleString()
const toLocalDateTimeInput = (value: string | null) => {
  if (!value) return ''
  const date = new Date(value)
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000)
  return local.toISOString().slice(0, 16)
}

export default function RecruitmentAdminPage() {
  const [applications, setApplications] = useState<RecruitmentApplication[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [stageFilter, setStageFilter] = useState<'all' | RecruitmentStage>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [comments, setComments] = useState<RecruitmentApplicationComment[]>([])
  const [history, setHistory] = useState<RecruitmentApplicationHistoryEntry[]>([])
  const [reviewerNotifications, setReviewerNotifications] = useState<RecruitmentNotification[]>([])
  const [permissions, setPermissions] = useState<string[]>([])
  const [comment, setComment] = useState('')
  const [visibility, setVisibility] = useState<'public' | 'hr_private'>('public')
  const [transitionNote, setTransitionNote] = useState('')
  const [reviewerDecisionNote, setReviewerDecisionNote] = useState('')
  const [interviewAt, setInterviewAt] = useState('')
  const [interviewLocation, setInterviewLocation] = useState('')
  const [interviewDetails, setInterviewDetails] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const selected = applications.find(item => item.id === selectedId) ?? null
  const selectedAssessmentSections = selected
    ? assessmentQuestions[String(selected.application_data.service ?? '')] ?? []
    : []
  const selectedAssessmentAnswers = selected?.application_data.assessment_answers as Record<string, string> | undefined
  const assessmentQuestionCount = selectedAssessmentSections.reduce((count, section) => count + section.scenarios.length, 0)
  const assessmentAnsweredCount = selectedAssessmentAnswers ? Object.keys(selectedAssessmentAnswers).filter(key => Boolean(selectedAssessmentAnswers[key]?.trim())).length : 0
  const detailLabel = (key: string) => ({
    service: 'Service', role: 'Role', service_id: 'Service reference', role_id: 'Role reference',
    first_name: 'First name', last_name: 'Last name', country: 'Country',
    roblox_id: 'Roblox username / ID', roblox_username: 'Roblox username',
    discord_id: 'Discord username / ID', discord_username: 'Discord username',
    relevant_experience: 'Relevant experience', why_join: 'Why they want to join',
    availability: 'Availability', contribution: 'What you can contribute',
    role_scenario: 'Role scenario response', paramedic_role: 'Paramedic role',
    role_understanding: 'Understanding of the role', police_officer_role: 'Police officer role',
    vetting_declaration: 'Vetting declaration', tos_agreement: 'Terms of Service accepted',
    truth_declaration: 'Truth declaration',
  } as Record<string, string>)[key] ?? key.replace(/_/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase())
  const selectedDetailEntries = selected ? [
    ...Object.entries(selected.application_data ?? {}).filter(([key]) => !['answers', 'declarations', 'assessment_answers'].includes(key)),
    ...Object.entries((selected.application_data?.answers as Record<string, unknown> | undefined) ?? {}),
    ...Object.entries((selected.application_data?.declarations as Record<string, unknown> | undefined) ?? {}),
  ] : []
  const canCot = permissions.includes('cot.reviewer') || permissions.includes('web.dev') || permissions.includes('super.admin')
  const canHr = permissions.includes('hr.reviewer') || permissions.includes('web.dev') || permissions.includes('super.admin')
  const canAccess = canCot || canHr
  const canDelete = canAccess
  const queueLabel = (item: RecruitmentApplication) => {
    if (item.stage === 'submitted') return canCot ? 'Action needed · COT' : 'Awaiting COT review'
    if (item.stage === 'cot_review') return canCot ? 'In COT review' : 'Awaiting COT review'
    if (item.stage === 'hr_review') return canHr ? 'Action needed · HR' : 'Awaiting HR review'
    if (item.stage === 'assessment') return canHr ? 'Assessment submitted / in progress' : 'Awaiting assessment review'
    if (item.stage === 'interview') return canHr && !item.interview_at ? 'Interview details needed' : canHr ? 'Interview stage' : 'Awaiting HR decision'
    return 'Closed'
  }
  const queuePriority = (item: RecruitmentApplication) => {
    if (item.stage === 'submitted' && canCot) return 0
    if (item.stage === 'cot_review' && canCot) return 1
    if (item.stage === 'hr_review' && canHr) return 2
    if (item.stage === 'assessment' && canHr) return 3
    if (item.stage === 'interview' && canHr) return 4
    if (item.stage === 'submitted' || item.stage === 'cot_review' || item.stage === 'hr_review' || item.stage === 'assessment' || item.stage === 'interview') return 4
    return 5
  }
  const filteredApplications = applications.filter(item => {
    if (stageFilter !== 'all' && item.stage !== stageFilter) return false
    const query = searchQuery.trim().toLocaleLowerCase()
    if (!query) return true
    const searchable = [item.applicant_name, stageLabels[item.stage], ...Object.values(item.application_data ?? {}).map(value => typeof value === 'string' ? value : JSON.stringify(value))].join(' ').toLocaleLowerCase()
    return searchable.includes(query)
  }).sort((a, b) => queuePriority(a) - queuePriority(b) || new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
  const actionableCount = applications.filter(item => (item.stage === 'submitted' || item.stage === 'cot_review') && canCot || (item.stage === 'hr_review' || item.stage === 'interview') && canHr).length

  async function load() {
    const [myPermissions, rows, notificationRows] = await Promise.all([
      getMyPermissions(), listRecruitmentApplications(), listMyRecruitmentNotifications(),
    ])
    setPermissions(myPermissions)
    setApplications(rows)
    setReviewerNotifications(notificationRows.filter(item => item.notification_type === 'reviewer_action'))
    if (selectedId && !rows.some(row => row.id === selectedId)) setSelectedId('')
    if (!selectedId && rows.length) setSelectedId(rows[0].id)
  }

  async function openReviewerNotification(item: RecruitmentNotification) {
    setSelectedId(item.application_id)
    if (item.read_at) return
    try {
      await markRecruitmentNotificationRead(item.id)
      setReviewerNotifications(current => current.map(row => row.id === item.id
        ? { ...row, read_at: row.read_at ?? new Date().toISOString() }
        : row))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The reviewer notification could not be marked as read.')
    }
  }

  async function loadDetail(id: string) {
    if (!id) { setComments([]); setHistory([]); return }
    const [commentRows, historyRows] = await Promise.all([
      listRecruitmentApplicationComments(id), listRecruitmentApplicationHistory(id),
    ])
    setComments(commentRows)
    setHistory(historyRows)
  }

  useEffect(() => {
    if (!getSession()) { window.location.href = '/account'; return }
    load().catch(e => setError(e instanceof Error ? e.message : 'Could not load applications.'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (selectedId) {
      loadDetail(selectedId).catch(e => setError(e instanceof Error ? e.message : 'Could not load application history.'))
      const application = applications.find(item => item.id === selectedId)
      setInterviewAt(toLocalDateTimeInput(application?.interview_at ?? null))
      setInterviewLocation(application?.interview_location ?? '')
      setInterviewDetails(application?.interview_details ?? '')
    }
  }, [selectedId, applications])

  useEffect(() => {
    if (!getSession()) return
    const refreshReviewerQueue = () => {
      if (document.visibilityState !== 'visible') return
      load().catch(() => {})
      if (selectedId) loadDetail(selectedId).catch(() => {})
    }
    const timer = window.setInterval(refreshReviewerQueue, 45000)
    window.addEventListener('focus', refreshReviewerQueue)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', refreshReviewerQueue)
    }
  }, [selectedId])

  async function refresh() {
    setBusy(true); setError(''); setNotice('')
    try { await load(); if (selectedId) await loadDetail(selectedId); setNotice('Applications refreshed.') }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not refresh applications.') }
    finally { setBusy(false) }
  }

  async function transition(next: RecruitmentStage) {
    if (!selected) return
    setBusy(true); setError(''); setNotice('')
    try {
      if (next === 'interview') {
        if (!interviewAt.trim()) throw new Error('Set the interview date and time before moving this application to interview.')
        if (!interviewLocation.trim()) throw new Error('Set the interview location or meeting method before moving this application to interview.')
        const scheduledAt = new Date(interviewAt)
        if (Number.isNaN(scheduledAt.getTime()) || scheduledAt.getTime() <= Date.now()) {
          throw new Error('Choose a valid future interview date and time.')
        }
        await scheduleRecruitmentInterview(selected.id, scheduledAt.toISOString(), interviewLocation, interviewDetails)
      }
      await moveRecruitmentApplication(selected.id, next, transitionNote)
      setTransitionNote('')
      await load()
      await loadDetail(selected.id)
      setNotice(next === 'interview' ? 'Interview details saved and application moved to interview.' : 'Application moved to ' + stageLabels[next] + '.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not update application stage.') }
    finally { setBusy(false) }
  }

  async function decide(decision: 'accepted' | 'rejected') {
    if (!selected) return
    setBusy(true); setError(''); setNotice('')
    try {
      await decideRecruitmentApplication(selected.id, decision, transitionNote, reviewerDecisionNote)
      setTransitionNote('')
      setReviewerDecisionNote('')
      await load()
      await loadDetail(selected.id)
      setNotice('Application decision recorded: ' + stageLabels[decision] + '.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not record the application decision.') }
    finally { setBusy(false) }
  }

  async function saveInterview() {
    if (!selected || !interviewAt) return
    setBusy(true); setError(''); setNotice('')
    try {
      const scheduledAt = new Date(interviewAt)
      if (Number.isNaN(scheduledAt.getTime())) throw new Error('Enter a valid interview date and time.')
      await scheduleRecruitmentInterview(selected.id, scheduledAt.toISOString(), interviewLocation, interviewDetails)
      await load()
      setNotice('Interview details saved and made visible to the applicant.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save interview details.') }
    finally { setBusy(false) }
  }

  async function removeSelectedApplication() {
    if (!selected || !canDelete || busy) return
    const applicant = selected.applicant_name || 'this applicant'
    if (!window.confirm('Permanently delete the application from ' + applicant + '? This also removes its comments, history and notifications. This cannot be undone.')) return
    setBusy(true); setError(''); setNotice('')
    try {
      await deleteRecruitmentApplication(selected.id)
      setApplications(current => current.filter(item => item.id !== selected.id))
      setSelectedId('')
      setComments([]); setHistory([])
      setNotice('Application permanently deleted.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not delete application.') }
    finally { setBusy(false) }
  }

  async function sendComment(event: FormEvent) {
    event.preventDefault()
    if (!selected || !comment.trim()) return
    setBusy(true); setError(''); setNotice('')
    try {
      await addRecruitmentApplicationComment(selected.id, comment, visibility)
      setComment('')
      setComments(await listRecruitmentApplicationComments(selected.id))
      setNotice('Comment added.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not add comment.') }
    finally { setBusy(false) }
  }

  async function logout() { await signOut(); window.location.href = '/account' }

  return <main className="wyrp-page page-enter admin-layout member-workspace">
    <aside className="admin-sidebar">
      <a href="/" className="flex items-center gap-3 text-sm font-extrabold tracking-tight"><span className="grid h-10 w-10 place-items-center bg-blue-600 text-white">WY</span><span>WEST YORKSHIRE<br/><small>ENGAGEATS</small></span></a>
      <p>ENGAGEATS WORKSPACE</p>
      <nav aria-label="Administration navigation">
        <button onClick={() => { window.location.href = '/admin' }}><ClipboardList size={17}/> Overview</button>
        <button aria-current="page"><Shield size={17}/> Applications</button>
      </nav>
      <div><div><p className="truncate text-sm font-bold">Engageats</p><p className="text-xs">Application management</p></div><button onClick={() => void logout()} className="admin-signout"><LogOut size={16}/> <span>Sign out</span></button></div>
    </aside>
    <div className="admin-layout__main member-workspace__body">
      <header className="admin-topbar member-workspace__hero">
        <div><p>WYRPC ENGAGEATS</p><h1>Engageats</h1></div>
        <div className="admin-topbar__actions">
          <div className="admin-topbar__primary-actions"><a href="/"><ArrowLeft size={15}/> Website</a></div>
          <div className="admin-topbar__icon-actions"><button className="admin-icon-button" aria-label="Refresh applications" onClick={() => void refresh()} disabled={busy}><RefreshCw size={17}/></button></div>
        </div>
      </header>
      <section id="recruitment-main" className="admin-content">
        <p className="text-sm font-bold text-slate-600">ENGAGEATS</p>
        <h2>Application management</h2>
        <p className="max-w-3xl">Review applications through the COT and HR stages. Public comments are visible to the applicant and reviewers; HR-private comments are restricted to reviewers.</p>
        {error && <div role="alert" className="my-5 border-l-4 border-red-700 bg-slate-50 p-4">{error}</div>}
        {notice && <div role="status" className="my-5 border-l-4 border-green-700 bg-slate-50 p-4">{notice}</div>}
        {!loading && canAccess && reviewerNotifications.length > 0 && <section className="my-5 border border-slate-300 bg-white p-5" aria-labelledby="reviewer-notifications-heading">
          <h3 id="reviewer-notifications-heading" className="flex items-center gap-2"><MessageSquare size={18}/> Reviewer notifications</h3>
          <p className="mt-1 text-sm text-slate-600">{reviewerNotifications.filter(item => !item.read_at).length} unread notification(s)</p>
          <ul className="mt-3 space-y-2">{reviewerNotifications.map(item => <li key={item.id} className={`flex flex-wrap items-center justify-between gap-3 border p-3 ${item.read_at ? 'border-slate-200' : 'border-blue-300 bg-blue-50'}`}>
            <div><p className="text-sm font-bold">{item.title}</p><p className="mt-1 text-sm">{item.message}</p><p className="mt-1 text-xs text-slate-500">{dateLabel(item.created_at)}</p></div>
            <button type="button" onClick={() => void openReviewerNotification(item)} className="wyrp-button">Open application</button>
          </li>)}</ul>
        </section>}
        {loading ? <p>Loading applications…</p> : !canAccess ? <section className="border border-slate-400 p-5"><h3>Access restricted</h3><p>You need the COT reviewer or HR reviewer permission to access this area.</p></section> : <>
          <div className="grid gap-6 xl:grid-cols-[minmax(260px,0.8fr)_minmax(0,2fr)]">
            <section className="border border-slate-300 bg-white">
              <div className="border-b border-slate-200 p-4">
                <h3 className="mb-1">Applications</h3>
                <p className="text-sm text-slate-600">{filteredApplications.length} of {applications.length} application(s)</p><p className="mt-1 text-xs font-semibold text-blue-800">{actionableCount} awaiting action within your reviewer permissions</p>
                <label className="mt-3 block text-xs font-bold uppercase tracking-wide text-slate-600">Search applications
                  <span className="relative mt-1 block"><Search size={15} className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-slate-500"/><input type="search" value={searchQuery} onChange={event => setSearchQuery(event.target.value)} placeholder="Name or application details" className="member-workspace-search w-full border border-slate-300 py-2 pr-3 text-sm font-normal" /></span>
                </label>
                <label className="mt-3 block text-xs font-bold uppercase tracking-wide text-slate-600">Filter by stage
                  <select value={stageFilter} onChange={event => setStageFilter(event.target.value as 'all' | RecruitmentStage)} className="mt-1 w-full border border-slate-300 bg-white p-2 text-sm font-normal">
                    <option value="all">All stages ({applications.length})</option>
                    {(Object.keys(stageLabels) as RecruitmentStage[]).map(stage => <option key={stage} value={stage}>{stageLabels[stage]} ({applications.filter(item => item.stage === stage).length})</option>)}
                  </select>
                </label>
              </div>
              {filteredApplications.length ? <ul className="divide-y divide-slate-200">{filteredApplications.map(item => <li key={item.id}>
                <button type="button" onClick={() => setSelectedId(item.id)} aria-pressed={selectedId === item.id} className={`w-full p-4 text-left hover:bg-slate-50 ${selectedId === item.id ? 'border-l-4 border-blue-700 bg-blue-50' : ''}`}>
                  <span className="block font-bold">{item.applicant_name}</span>
                  <span className="mt-1 block text-xs text-slate-600">{stageLabels[item.stage]}</span><span className={`mt-2 inline-block border px-2 py-1 text-[11px] font-bold ${queuePriority(item) < 4 ? "border-blue-300 bg-blue-50 text-blue-900" : "border-slate-200 text-slate-600"}`}>{queueLabel(item)}</span>
                  <span className="mt-1 block text-xs text-slate-500">{dateLabel(item.created_at)}</span>
                </button>
              </li>)}</ul> : <p className="p-5 text-sm text-slate-600">{applications.length ? "No applications match these filters." : "No applications have been submitted."}</p>}
            </section>
            <div className="min-w-0 space-y-6">
              {selected ? <>
                <section className="border border-slate-300 bg-white p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold text-slate-600">APPLICATION</p><h3>{selected.applicant_name}</h3><p className="text-sm text-slate-600">Submitted {dateLabel(selected.created_at)}</p></div><div className="flex flex-wrap items-center gap-2"><span className="border border-slate-400 px-3 py-1 text-sm font-bold">{stageLabels[selected.stage]}</span>{canDelete && <button type="button" disabled={busy} onClick={() => void removeSelectedApplication()} className="wyrp-button wyrp-button--secondary border-red-300 text-red-800 hover:bg-red-50">Delete application</button>}</div></div>
                  <h4 className="mt-5 font-bold">Application details</h4>
                  <dl className="mt-2 grid gap-3 sm:grid-cols-2">{selectedDetailEntries.map(([key,value]) => <div key={key} className="min-w-0 border-b border-slate-200 pb-3"><dt className="text-xs font-bold uppercase tracking-wide text-slate-500">{detailLabel(key)}</dt><dd className="mt-1 whitespace-pre-wrap break-words text-sm leading-6">{typeof value === 'boolean' ? (value ? 'Yes' : 'No') : typeof value === 'string' ? value : value == null ? 'Not provided' : JSON.stringify(value)}</dd></div>)}</dl>
                  {(selected.stage === 'assessment' || Boolean(selectedAssessmentAnswers)) && <section className="mt-6 border border-slate-300 bg-slate-50 p-4 sm:p-5" aria-labelledby="assessment-review-heading">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div><p className="text-xs font-bold uppercase tracking-wide text-slate-500">HR assessment review</p><h4 id="assessment-review-heading" className="mt-1 text-lg font-bold">Written assessment responses</h4><p className="mt-1 text-sm text-slate-600">Review each scenario response below before progressing the application.</p></div>
                      <span className="border border-slate-300 bg-white px-3 py-2 text-sm font-bold">{assessmentAnsweredCount} / {assessmentQuestionCount} answered</span>
                    </div>
                    {!selectedAssessmentAnswers || !assessmentAnsweredCount ? <p className="mt-4 border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">The applicant has not submitted their assessment responses yet.</p> : <div className="mt-5 space-y-5">
                      {selectedAssessmentSections.map((section, sectionIndex) => <section key={section.title} className="border border-slate-200 bg-white p-4">
                        <h5 className="font-bold">{sectionIndex + 1}. {section.title}</h5>
                        <div className="mt-3 space-y-4">{section.scenarios.map((scenario, scenarioIndex) => {
                          const answerKey = section.title + '_' + (scenarioIndex + 1)
                          const answer = selectedAssessmentAnswers[answerKey]
                          return <article key={answerKey} className="border-t border-slate-200 pt-3">
                            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Scenario {scenarioIndex + 1}</p>
                            <p className="mt-1 text-sm font-semibold leading-6">{scenario}</p>
                            <div className="mt-3 border-l-4 border-blue-600 bg-slate-50 p-3 sm:p-4">
                              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Applicant response</p>
                              <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-7">{answer?.trim() || 'No response provided.'}</p>
                            </div>
                          </article>
                        })}</div>
                      </section>)}
                    </div>}
                  </section>}
                  {(selected.stage === 'submitted' || selected.stage === 'cot_review' || selected.stage === 'hr_review' || selected.stage === 'assessment' || selected.stage === 'interview') && <div className="mt-6 border-t border-slate-200 pt-4">
                    <label className="block text-sm font-bold">Update for the applicant (optional)<textarea rows={2} maxLength={1000} value={transitionNote} onChange={e => setTransitionNote(e.target.value)} className="mt-2 w-full border border-slate-300 p-3 text-sm" disabled={busy}/></label>
                    {selected.stage === 'interview' && canHr && <label className="mt-3 block text-sm font-bold">Private reviewer note (HR/COT only, optional)<textarea rows={3} maxLength={5000} value={reviewerDecisionNote} onChange={e => setReviewerDecisionNote(e.target.value)} className="mt-2 w-full border border-slate-300 p-3 text-sm" disabled={busy}/></label>}
                    <div className="mt-3 flex flex-wrap gap-2">
                      {selected.stage === 'submitted' && canCot && <><button disabled={busy} onClick={() => void transition('cot_review')} className="wyrp-button">Start COT review</button><button disabled={busy} onClick={() => void transition('rejected')} className="wyrp-button wyrp-button--secondary">Reject</button></>}
                      {selected.stage === 'cot_review' && canCot && <><button disabled={busy} onClick={() => void transition('hr_review')} className="wyrp-button">Forward to HR</button><button disabled={busy} onClick={() => void transition('rejected')} className="wyrp-button wyrp-button--secondary">Reject</button></>}
                      {selected.stage === 'hr_review' && canHr && <><button disabled={busy} onClick={() => void transition('assessment')} className="wyrp-button">Send to assessment</button><button disabled={busy} onClick={() => void transition('rejected')} className="wyrp-button wyrp-button--secondary">Reject</button></>}
                      {selected.stage === 'assessment' && canHr && <><button disabled={busy || !selectedAssessmentAnswers || assessmentAnsweredCount !== assessmentQuestionCount || !interviewAt || !interviewLocation.trim()} onClick={() => void transition('interview')} className="wyrp-button">Save details & move to interview</button><button disabled={busy} onClick={() => void transition('rejected')} className="wyrp-button wyrp-button--secondary">Reject</button></>}
                      {selected.stage === 'interview' && canHr && <><button disabled={busy || !selected.interview_at} onClick={() => void decide('accepted')} className="wyrp-button">Accept application</button><button disabled={busy || !selected.interview_at} onClick={() => void decide('rejected')} className="wyrp-button wyrp-button--secondary">Reject</button></>}
                    </div>
                  </div>}
                </section>
                {(selected.stage === 'assessment' || selected.stage === 'interview') && canHr && <section className="border border-slate-300 bg-white p-5">
                  <h3>Interview scheduling</h3>
                  <p className="mt-1 text-sm text-slate-600">{selected.stage === 'assessment' ? 'Complete these details before moving the applicant to interview. They will become visible to the applicant when the stage changes.' : 'Update the interview details shown to the applicant.'}</p>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <label className="block text-sm font-bold">Date and time
                      <input type="datetime-local" required value={interviewAt} onChange={e => setInterviewAt(e.target.value)} className="mt-2 block w-full border border-slate-300 p-3 text-sm" disabled={busy}/>
                    </label>
                    <label className="block text-sm font-bold">Location or meeting method
                      <input maxLength={500} value={interviewLocation} onChange={e => setInterviewLocation(e.target.value)} placeholder="For example, Discord voice interview" className="mt-2 block w-full border border-slate-300 p-3 text-sm" disabled={busy}/>
                    </label>
                  </div>
                  <label className="mt-4 block text-sm font-bold">Instructions for the applicant
                    <textarea rows={3} maxLength={3000} value={interviewDetails} onChange={e => setInterviewDetails(e.target.value)} className="mt-2 block w-full border border-slate-300 p-3 text-sm" disabled={busy}/>
                  </label>
                  {selected.interview_at && <p className="mt-3 text-sm text-slate-700">Currently scheduled: <strong>{dateLabel(selected.interview_at)}</strong>{selected.interview_location ? ` · ${selected.interview_location}` : ''}</p>}
                  <button type="button" onClick={() => void saveInterview()} disabled={busy || !interviewAt} className="wyrp-button mt-4">Save interview details</button>
                </section>}
                <section className="border border-slate-300 bg-white p-5">
                  <h3 className="flex items-center gap-2"><MessageSquare size={18}/> Application comments</h3><p className="mt-1 text-sm text-slate-600">Public comments are shown to the applicant. HR / COT-only notes remain private to reviewers.</p>
                  <div className="mt-4 space-y-3">{comments.map(item => <article key={item.id} className="border border-slate-200 p-3"><div className="flex flex-wrap justify-between gap-2"><strong className="text-sm">{item.author_name}</strong><span className="text-xs text-slate-500">{item.visibility === 'hr_private' ? 'HR / COT only' : 'Visible to applicant'} · {dateLabel(item.created_at)}</span></div><p className="mt-2 whitespace-pre-wrap text-sm">{item.comment}</p></article>)}{!comments.length && <p className="text-sm text-slate-600">No comments yet.</p>}</div>
                  <form onSubmit={sendComment} className="mt-5 border-t border-slate-200 pt-4">
                    <label className="block text-sm font-bold">Add a comment<textarea required rows={3} maxLength={5000} value={comment} onChange={e => setComment(e.target.value)} className="mt-2 w-full border border-slate-300 p-3 text-sm" disabled={busy}/></label>
                    <div className="mt-3 flex flex-wrap items-center gap-3"><label className="text-sm font-bold">Visibility<select value={visibility} onChange={e => setVisibility(e.target.value as 'public'|'hr_private')} className="ml-2 border border-slate-300 p-2" disabled={busy}><option value="public">Applicant and reviewers</option><option value="hr_private">HR and COT reviewers only</option></select></label><button disabled={busy || !comment.trim()} className="wyrp-button"><Send size={15} className="mr-2 inline"/>Add comment</button></div>
                  </form>
                </section>
                <section className="border border-slate-300 bg-white p-5">
                  <h3 className="flex items-center gap-2"><History size={18}/> Application history</h3>
                  <ol className="mt-4 space-y-3">{history.map(item => <li key={item.id} className="border-l-2 border-slate-400 pl-4"><p className="font-bold text-sm">{item.from_stage === item.to_stage ? (item.note || stageLabels[item.to_stage]) : item.from_stage ? stageLabels[item.from_stage] + ' → ' + stageLabels[item.to_stage] : stageLabels[item.to_stage]}</p><p className="text-xs text-slate-600">{item.actor_name} · {dateLabel(item.created_at)}</p>{item.note && <p className="mt-1 text-sm">{item.note}</p>}</li>)}</ol>
                </section>
              </> : <section className="border border-slate-300 bg-white p-6"><p>Select an application to review its details, comments and history.</p></section>}
            </div>
          </div>
        </>}
      </section>
    </div>
  </main>
}
