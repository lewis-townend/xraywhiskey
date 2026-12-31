import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowLeft, ClipboardList, History, LogOut, MessageSquare, RefreshCw, Send, Shield } from 'lucide-react'
import {
  addRecruitmentApplicationComment, getMyPermissions, getSession, listRecruitmentApplications,
  listRecruitmentApplicationComments, listRecruitmentApplicationHistory, moveRecruitmentApplication,
  signOut,
} from '../lib/supabase'
import type {
  RecruitmentApplication, RecruitmentApplicationComment, RecruitmentApplicationHistoryEntry,
  RecruitmentStage,
} from '../lib/supabase'

const stageLabels: Record<RecruitmentStage, string> = {
  submitted: 'Submitted',
  cot_review: 'Chief Officer Team review',
  hr_review: 'HR review',
  interview: 'Interview',
  accepted: 'Accepted',
  rejected: 'Rejected',
}
const dateLabel = (value: string) => new Date(value).toLocaleString()

export default function RecruitmentAdminPage() {
  const [applications, setApplications] = useState<RecruitmentApplication[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [comments, setComments] = useState<RecruitmentApplicationComment[]>([])
  const [history, setHistory] = useState<RecruitmentApplicationHistoryEntry[]>([])
  const [permissions, setPermissions] = useState<string[]>([])
  const [comment, setComment] = useState('')
  const [visibility, setVisibility] = useState<'public' | 'hr_private'>('public')
  const [transitionNote, setTransitionNote] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const selected = applications.find(item => item.id === selectedId) ?? null
  const canCot = permissions.includes('cot.reviewer') || permissions.includes('web.dev') || permissions.includes('super.admin')
  const canHr = permissions.includes('hr.reviewer') || permissions.includes('web.dev') || permissions.includes('super.admin')
  const canAccess = canCot || canHr

  async function load() {
    const [myPermissions, rows] = await Promise.all([getMyPermissions(), listRecruitmentApplications()])
    setPermissions(myPermissions)
    setApplications(rows)
    if (selectedId && !rows.some(row => row.id === selectedId)) setSelectedId('')
    if (!selectedId && rows.length) setSelectedId(rows[0].id)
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
    if (selectedId) loadDetail(selectedId).catch(e => setError(e instanceof Error ? e.message : 'Could not load application history.'))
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
      await moveRecruitmentApplication(selected.id, next, transitionNote)
      setTransitionNote('')
      await load()
      await loadDetail(selected.id)
      setNotice('Application moved to ' + stageLabels[next] + '.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not update application stage.') }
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

  return <main className="wyrp-page page-enter admin-page admin-layout">
    <a className="wyrp-skip" href="#recruitment-main">Skip to main content</a>
    <aside className="admin-sidebar">
      <a href="/" className="flex items-center gap-3 text-sm font-extrabold tracking-tight"><span className="grid h-10 w-10 place-items-center bg-blue-600 text-white">WY</span><span>WEST YORKSHIRE<br/><small>ADMINISTRATION</small></span></a>
      <p>WORKSPACE</p>
      <nav aria-label="Administration navigation">
        <button onClick={() => { window.location.href = '/admin' }}><ClipboardList size={17}/> Overview</button>
        <button aria-current="page"><Shield size={17}/> Applications</button>
      </nav>
      <div><div><p className="truncate text-sm font-bold">Recruitment</p><p className="text-xs">Application review</p></div><button onClick={() => void logout()} className="admin-signout"><LogOut size={16}/> <span>Sign out</span></button></div>
    </aside>
    <div className="admin-layout__main">
      <header className="admin-topbar">
        <div><p>WYRP CONTROL CENTRE</p><h1>Application review</h1></div>
        <div className="admin-topbar__actions">
          <div className="admin-topbar__primary-actions"><a href="/admin"><ArrowLeft size={15}/> Administration</a></div>
          <div className="admin-topbar__icon-actions"><button className="admin-icon-button" aria-label="Refresh applications" onClick={() => void refresh()} disabled={busy}><RefreshCw size={17}/></button></div>
        </div>
      </header>
      <section id="recruitment-main" className="admin-content">
        <p className="text-sm font-bold text-slate-600">RECRUITMENT</p>
        <h2>Review applications</h2>
        <p className="max-w-3xl">Review applications through the COT and HR stages. Public comments are visible to the applicant and reviewers; HR-private comments are restricted to reviewers.</p>
        {error && <div role="alert" className="my-5 border-l-4 border-red-700 bg-slate-50 p-4">{error}</div>}
        {notice && <div role="status" className="my-5 border-l-4 border-green-700 bg-slate-50 p-4">{notice}</div>}
        {loading ? <p>Loading applications…</p> : !canAccess ? <section className="border border-slate-400 p-5"><h3>Access restricted</h3><p>You need the COT reviewer or HR reviewer permission to access this area.</p></section> : <>
          <div className="grid gap-6 xl:grid-cols-[minmax(260px,0.8fr)_minmax(0,2fr)]">
            <section className="border border-slate-300 bg-white">
              <div className="border-b border-slate-200 p-4"><h3 className="mb-1">Applications</h3><p className="text-sm text-slate-600">{applications.length} application(s)</p></div>
              {applications.length ? <ul className="divide-y divide-slate-200">{applications.map(item => <li key={item.id}>
                <button type="button" onClick={() => setSelectedId(item.id)} aria-pressed={selectedId === item.id} className={`w-full p-4 text-left hover:bg-slate-50 ${selectedId === item.id ? 'border-l-4 border-blue-700 bg-blue-50' : ''}`}>
                  <span className="block font-bold">{item.applicant_name}</span>
                  <span className="mt-1 block text-xs text-slate-600">{stageLabels[item.stage]}</span>
                  <span className="mt-1 block text-xs text-slate-500">{dateLabel(item.created_at)}</span>
                </button>
              </li>)}</ul> : <p className="p-5 text-sm text-slate-600">No applications have been submitted.</p>}
            </section>
            <div className="min-w-0 space-y-6">
              {selected ? <>
                <section className="border border-slate-300 bg-white p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold text-slate-600">APPLICATION</p><h3>{selected.applicant_name}</h3><p className="text-sm text-slate-600">Submitted {dateLabel(selected.created_at)}</p></div><span className="border border-slate-400 px-3 py-1 text-sm font-bold">{stageLabels[selected.stage]}</span></div>
                  <h4 className="mt-5 font-bold">Application details</h4>
                  <dl className="mt-2 grid gap-3 sm:grid-cols-2">{Object.entries(selected.application_data ?? {}).map(([key,value]) => <div key={key} className="border-b border-slate-200 pb-2"><dt className="text-xs font-bold uppercase tracking-wide text-slate-500">{key.replace(/_/g,' ')}</dt><dd className="mt-1 whitespace-pre-wrap text-sm">{typeof value === 'string' ? value : JSON.stringify(value)}</dd></div>)}</dl>
                  {(selected.stage === 'submitted' || selected.stage === 'cot_review' || selected.stage === 'hr_review' || selected.stage === 'interview') && <div className="mt-6 border-t border-slate-200 pt-4">
                    <label className="block text-sm font-bold">Update for the applicant (optional)<textarea rows={2} maxLength={1000} value={transitionNote} onChange={e => setTransitionNote(e.target.value)} className="mt-2 w-full border border-slate-300 p-3 text-sm" disabled={busy}/></label>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {selected.stage === 'submitted' && canCot && <><button disabled={busy} onClick={() => void transition('cot_review')} className="wyrp-button">Start COT review</button><button disabled={busy} onClick={() => void transition('rejected')} className="wyrp-button wyrp-button--secondary">Reject</button></>}
                      {selected.stage === 'cot_review' && canCot && <><button disabled={busy} onClick={() => void transition('hr_review')} className="wyrp-button">Forward to HR</button><button disabled={busy} onClick={() => void transition('rejected')} className="wyrp-button wyrp-button--secondary">Reject</button></>}
                      {selected.stage === 'hr_review' && canHr && <><button disabled={busy} onClick={() => void transition('interview')} className="wyrp-button">Arrange interview</button><button disabled={busy} onClick={() => void transition('rejected')} className="wyrp-button wyrp-button--secondary">Reject</button></>}
                      {selected.stage === 'interview' && canHr && <><button disabled={busy} onClick={() => void transition('accepted')} className="wyrp-button">Accept application</button><button disabled={busy} onClick={() => void transition('rejected')} className="wyrp-button wyrp-button--secondary">Reject</button></>}
                    </div>
                  </div>}
                </section>
                <section className="border border-slate-300 bg-white p-5">
                  <h3 className="flex items-center gap-2"><MessageSquare size={18}/> Comments</h3>
                  <div className="mt-4 space-y-3">{comments.map(item => <article key={item.id} className="border border-slate-200 p-3"><div className="flex flex-wrap justify-between gap-2"><strong className="text-sm">{item.author_name}</strong><span className="text-xs text-slate-500">{item.visibility === 'hr_private' ? 'HR / COT only' : 'Visible to applicant'} · {dateLabel(item.created_at)}</span></div><p className="mt-2 whitespace-pre-wrap text-sm">{item.comment}</p></article>)}{!comments.length && <p className="text-sm text-slate-600">No comments yet.</p>}</div>
                  <form onSubmit={sendComment} className="mt-5 border-t border-slate-200 pt-4">
                    <label className="block text-sm font-bold">Add a comment<textarea required rows={3} maxLength={5000} value={comment} onChange={e => setComment(e.target.value)} className="mt-2 w-full border border-slate-300 p-3 text-sm" disabled={busy}/></label>
                    <div className="mt-3 flex flex-wrap items-center gap-3"><label className="text-sm font-bold">Visibility<select value={visibility} onChange={e => setVisibility(e.target.value as 'public'|'hr_private')} className="ml-2 border border-slate-300 p-2" disabled={busy}><option value="public">Applicant and reviewers</option><option value="hr_private">HR and COT reviewers only</option></select></label><button disabled={busy || !comment.trim()} className="wyrp-button"><Send size={15} className="mr-2 inline"/>Add comment</button></div>
                  </form>
                </section>
                <section className="border border-slate-300 bg-white p-5">
                  <h3 className="flex items-center gap-2"><History size={18}/> Application history</h3>
                  <ol className="mt-4 space-y-3">{history.map(item => <li key={item.id} className="border-l-2 border-slate-400 pl-4"><p className="font-bold text-sm">{item.from_stage ? stageLabels[item.from_stage] + ' → ' : ''}{stageLabels[item.to_stage]}</p><p className="text-xs text-slate-600">{item.actor_name} · {dateLabel(item.created_at)}</p>{item.note && <p className="mt-1 text-sm">{item.note}</p>}</li>)}</ol>
                </section>
              </> : <section className="border border-slate-300 bg-white p-6"><p>Select an application to review its details, comments and history.</p></section>}
            </div>
          </div>
        </>}
      </section>
    </div>
  </main>
}
