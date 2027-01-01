import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowRight, Bell, ClipboardList } from 'lucide-react'
import { SiteFooter } from '../components/SiteChrome'
import {
  addRecruitmentApplicationComment, getSession, listRecruitmentApplications,
  listRecruitmentApplicationComments, listRecruitmentApplicationHistory, listMyRecruitmentNotifications,
  markRecruitmentNotificationRead, submitRecruitmentApplication, submitRecruitmentAssessment,
} from '../lib/supabase'
import type { RecruitmentApplication, RecruitmentApplicationComment, RecruitmentApplicationHistoryEntry, RecruitmentNotification } from '../lib/supabase'

const stageLabels: Record<string, string> = {
  submitted: 'Submitted',
  cot_review: 'Chief Officer Team review',
  hr_review: 'HR review',
  assessment: 'Assessment',
  interview: 'Interview',
  accepted: 'Accepted',
  rejected: 'Not successful',
}

export type AssessmentSection = { title: string; scenarios: [string, string] }
export const assessmentQuestions: Record<string, AssessmentSection[]> = {
  'West Yorkshire Police': [
    { title: 'We are emotionally aware', scenarios: ['You attend an incident involving a distressed civilian who refuses to communicate with officers. Your colleague becomes frustrated and starts raising their voice. How would you manage this situation?', 'Following a difficult incident, you notice that your colleague has become unusually quiet and withdrawn. How would you approach and support them?'] },
    { title: 'We take ownership', scenarios: ['During a patrol, you realise that you have made a mistake when dealing with a civilian. Nobody else has noticed your mistake. What would you do and why?', 'You are assigned to an incident, but you are unsure how to deal with it correctly. How would you take responsibility while ensuring the incident is handled appropriately?'] },
    { title: 'We collaborate', scenarios: ['You attend a serious road traffic collision requiring assistance from the ambulance and fire services. How would you work alongside the other emergency services to ensure the incident is managed effectively?', 'You and another officer disagree about how an incident should be handled. How would you resolve this disagreement while maintaining professionalism?'] },
    { title: 'We support and inspire', scenarios: ['A newly trained officer is struggling with their confidence and making minor mistakes during patrol. How would you support their development?', 'You notice that several officers are becoming disengaged during a roleplay session, resulting in a decline in roleplay standards. What would you do to improve the situation?'] },
    { title: 'We analyse critically', scenarios: ['You attend an incident where two civilians provide completely different accounts of what happened. How would you establish the facts and reach a fair decision?', 'A civilian reports suspicious behaviour, but there is limited information or evidence available. What factors would you consider before deciding how to proceed?'] },
    { title: 'We are innovative and open-minded', scenarios: ['You notice that an existing policing procedure regularly causes confusion among officers. How would you identify improvements and raise your suggestions?', 'A senior officer provides constructive feedback about your performance, but you disagree with some of their comments. How would you respond?'] },
  ],
  'West Yorkshire Fire Service': [
    { title: 'Teamwork and collaboration', scenarios: ['You attend a large building fire where multiple fire crews, police officers and ambulance personnel are present. How would you ensure effective teamwork and communication between the emergency services?', 'You and another firefighter disagree about how a task should be completed. How would you resolve the disagreement?'] },
    { title: 'Personal accountability', scenarios: ['During an incident, you realise that you have made a mistake that could potentially affect the safety of your colleagues. What would you do and why?', 'Your Watch Manager assigns you a task that you are unfamiliar with. How would you approach the situation?'] },
    { title: 'Safety and risk awareness', scenarios: ['You arrive at a building fire, and a member of the public informs you that someone may still be inside. Your Incident Commander has instructed you to remain outside. How would you respond?', 'During an equipment inspection, you discover that a piece of essential firefighting equipment is damaged. Your colleague suggests using it anyway. What would you do?'] },
    { title: 'Communication', scenarios: ['You attend a road traffic collision where a trapped civilian is extremely distressed. How would you communicate with them while carrying out your duties?', 'You receive an instruction over the radio but do not fully understand what has been requested. How would you respond?'] },
    { title: 'Problem-solving and decision-making', scenarios: ['Your crew attends an incident where the information provided by the control room is different from what you discover upon arrival. How would you respond?', 'You are attending an incident when conditions unexpectedly deteriorate. What factors would you consider, and how would you communicate your concerns?'] },
    { title: 'Supporting and developing others', scenarios: ['A newly qualified firefighter is struggling to understand departmental procedures and lacks confidence during incidents. How would you support them?', 'During a training exercise, you notice that a colleague repeatedly makes the same mistake. How would you provide constructive feedback?'] },
    { title: 'Courage and integrity', scenarios: ['You witness a senior-ranking firefighter deliberately ignoring safety procedures. How would you address the situation?', 'A close friend within the Fire & Rescue Service breaches departmental regulations and asks you not to report them. What would you do?'] },
    { title: 'Respect and empathy', scenarios: ['Following a house fire, a civilian becomes extremely upset after losing their belongings. How would you support them while maintaining your professional responsibilities?', 'A member of the public becomes verbally aggressive towards your crew because they believe you took too long to arrive. How would you manage the situation?'] },
    { title: 'Commitment to public service', scenarios: ['You are approaching the end of your shift when your appliance is mobilised to another incident. How would you respond?', 'You notice that members of your crew are not maintaining the expected standards of professionalism and roleplay. How would you address this to protect the reputation of the Fire & Rescue Service?'] },
  ],
  'Yorkshire Ambulance Service': [
    { title: 'Teamwork and collaboration', scenarios: ['You attend a serious road traffic collision where police officers and fire crews are already present. How would you work alongside the other emergency services to ensure effective patient care?', 'You and your crewmate disagree about how a patient should be managed. How would you resolve the disagreement while maintaining professional standards?'] },
    { title: 'Personal accountability', scenarios: ['During an incident, you realise that you have made a mistake that could potentially affect a patient’s wellbeing. Nobody else has noticed. What would you do and why?', 'You are asked to carry out a procedure that you have not been trained to perform. How would you respond?'] },
    { title: 'Safety and risk awareness', scenarios: ['You arrive at an incident involving an injured patient, but the surrounding area is unsafe due to an aggressive member of the public. How would you manage the situation?', 'During your vehicle and equipment checks, you discover that an essential piece of medical equipment is not functioning correctly. Your crewmate suggests continuing with the shift. What would you do?'] },
    { title: 'Communication', scenarios: ['You attend a patient who is extremely distressed and refuses to communicate with you. How would you adapt your communication to gain their trust?', 'You are preparing to hand over a patient to hospital staff following a serious incident. How would you ensure that all relevant information is communicated accurately?'] },
    { title: 'Problem-solving and decision-making', scenarios: ['You arrive at an incident involving multiple injured patients, but you are the only ambulance crew currently on scene. How would you assess the situation and prioritise your responsibilities?', 'While treating a patient, their condition unexpectedly deteriorates. How would you respond while ensuring that you remain within your level of training?'] },
    { title: 'Supporting and developing others', scenarios: ['A newly qualified member of ambulance staff is struggling with their confidence when communicating with patients. How would you support their development?', 'During a training exercise, you notice that a colleague repeatedly makes the same mistake. How would you provide constructive feedback without damaging their confidence?'] },
    { title: 'Courage and integrity', scenarios: ['You witness a senior member of ambulance staff deliberately ignoring patient care procedures. How would you address the situation, considering their seniority?', 'A close friend within the Ambulance Service shares confidential patient information with someone who is not authorised to receive it. They ask you not to report them. What would you do?'] },
    { title: 'Respect and empathy', scenarios: ['You attend an elderly patient who is frightened and confused about being taken to hospital. How would you reassure them while respecting their dignity and wishes?', 'You attend a patient experiencing a mental health crisis who refuses your assistance. How would you approach the patient while demonstrating empathy and professionalism?'] },
    { title: 'Commitment to public service', scenarios: ['You are approaching the end of your shift when your ambulance is mobilised to an emergency incident. How would you respond?', 'You notice that members of your crew are displaying unprofessional behaviour towards patients and failing to maintain roleplay standards. How would you address this to protect the reputation of the Ambulance Service?'] },
  ],
}

export default function ApplyPage() {
  const [applications, setApplications] = useState<RecruitmentApplication[]>([])
  const [comments, setComments] = useState<RecruitmentApplicationComment[]>([])
  const [history, setHistory] = useState<RecruitmentApplicationHistoryEntry[]>([])
  const [previousHistory, setPreviousHistory] = useState<Record<string, RecruitmentApplicationHistoryEntry[]>>({})
  const [notifications, setNotifications] = useState<RecruitmentNotification[]>([])
  const [newComment, setNewComment] = useState('')
  const [service, setService] = useState('')
  const [robloxName, setRobloxName] = useState('')
  const [discordName, setDiscordName] = useState('')
  const [experience, setExperience] = useState('')
  const [motivation, setMotivation] = useState('')
  const [availability, setAvailability] = useState('')
  const [assessmentAnswers, setAssessmentAnswers] = useState<Record<string, string>>({})
  const [agreement, setAgreement] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const session = getSession()
  const activeApplication = applications.find(item => item.stage !== 'accepted' && item.stage !== 'rejected')
  const assessmentSections = activeApplication ? assessmentQuestions[String(activeApplication.application_data.service ?? '')] ?? [] : []
  const savedAssessment = activeApplication?.application_data.assessment_answers as Record<string, string> | undefined

  async function loadApplications() {
    if (!session) return
    const [rows, notificationRows] = await Promise.all([listRecruitmentApplications(), listMyRecruitmentNotifications()])
    setNotifications(notificationRows.filter(item => item.notification_type !== 'reviewer_action'))
    const mine = rows.filter(item => item.applicant_profile_id === session.user.id)
    setApplications(mine)
    const closed = mine.filter(item => item.stage === 'accepted' || item.stage === 'rejected')
    const closedHistory = await Promise.all(closed.map(async item => (
      [item.id, await listRecruitmentApplicationHistory(item.id)] as const
    )))
    setPreviousHistory(Object.fromEntries(closedHistory))
    const current = mine.find(item => item.stage !== 'accepted' && item.stage !== 'rejected')
    if (current) {
      const [commentRows, historyRows] = await Promise.all([
        listRecruitmentApplicationComments(current.id), listRecruitmentApplicationHistory(current.id),
      ])
      setComments(commentRows)
      setHistory(historyRows)
    } else { setComments([]); setHistory([]) }
  }

  useEffect(() => {
    if (!session) {
      setLoading(false)
      return
    }
    loadApplications()
      .catch(e => setError(e instanceof Error ? e.message : 'Your applications could not be loaded.'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (!session) return
    const refreshNotifications = () => {
      if (document.visibilityState === 'visible') {
        listMyRecruitmentNotifications()
          .then(rows => setNotifications(rows.filter(item => item.notification_type !== 'reviewer_action')))
          .catch(() => {})
      }
    }
    const timer = window.setInterval(refreshNotifications, 45000)
    window.addEventListener('focus', refreshNotifications)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', refreshNotifications)
    }
  }, [])

  async function markNotificationRead(id: string) {
    try {
      await markRecruitmentNotificationRead(id)
      setNotifications(current => current.map(item => item.id === id ? { ...item, read_at: item.read_at ?? new Date().toISOString() } : item))
    } catch (e) { setError(e instanceof Error ? e.message : 'The notification could not be marked as read.') }
  }

  async function submitAssessment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!activeApplication || busy || savedAssessment) return
    const questionCount = assessmentSections.reduce((count, section) => count + section.scenarios.length, 0)
    if (Object.keys(assessmentAnswers).length !== questionCount || Object.values(assessmentAnswers).some(answer => !answer.trim())) {
      setError('Please answer every assessment scenario before submitting.')
      return
    }
    setBusy(true); setError(''); setNotice('')
    try {
      await submitRecruitmentAssessment(activeApplication.id, assessmentAnswers)
      await loadApplications()
      setNotice('Your assessment has been submitted to the recruitment team.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Your assessment could not be submitted.') }
    finally { setBusy(false) }
  }

  async function sendApplicantComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!activeApplication || !newComment.trim() || busy) return
    setBusy(true)
    setError('')
    try {
      await addRecruitmentApplicationComment(activeApplication.id, newComment, 'public')
      setNewComment('')
      setComments(await listRecruitmentApplicationComments(activeApplication.id))
    } catch (e) { setError(e instanceof Error ? e.message : 'Your comment could not be added.') }
    finally { setBusy(false) }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!agreement || busy) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await submitRecruitmentApplication({
        service,
        roblox_username: robloxName.trim(),
        discord_username: discordName.trim(),
        relevant_experience: experience.trim(),
        why_join: motivation.trim(),
        availability: availability.trim(),
      })
      setService('')
      setRobloxName('')
      setDiscordName('')
      setExperience('')
      setMotivation('')
      setAvailability('')
      setAgreement(false)
      await loadApplications()
      setNotice('Your application has been submitted. You can check its progress below.')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Your application could not be submitted.')
    } finally {
      setBusy(false)
    }
  }

  return <div className="wyrp-page page-enter">
    
    <main id="main-content" className="wyrp-main">
      <nav className="wyrp-breadcrumb"><a href="/">Home</a> / Engageats application</nav>
      <p className="wyrp-caption">JOIN WEST YORKSHIRE ROLEPLAY</p>
      <h1>Engageats application</h1>
      <p className="wyrp-lead">Tell the recruitment team a little about yourself and the roleplay service you are interested in.</p>
      {!session ? <section className="wyrp-panel mt-6">
        <h2>Sign in to apply</h2>
        <p>You need a community account to submit an application and follow its progress.</p>
        <a className="wyrp-button mt-4" href="/account">Go to sign in <ArrowRight size={17} className="inline"/></a>
      </section> : <>
        {error && <p className="wyrp-alert" role="alert">{error}</p>}
        {notice && <p className="wyrp-alert" role="status">{notice}</p>}
        {!loading && notifications.length > 0 && <section className="wyrp-panel mt-6" aria-labelledby="application-notifications-heading">
          <h2 id="application-notifications-heading" className="flex items-center gap-2"><Bell size={19}/> Application notifications</h2>
          <p className="mt-1 text-sm text-slate-600">{notifications.filter(item => !item.read_at).length} unread notification(s)</p>
          <ul className="mt-4 space-y-2">{notifications.map(item => <li key={item.id} className={`border p-3 ${item.read_at ? 'border-slate-200' : 'border-blue-300 bg-blue-50'}`}>
            <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><p className="font-bold text-sm">{item.title}</p><p className="mt-1 text-sm">{item.message}</p>{item.title === 'Application accepted' && <div className="mt-3 flex flex-wrap gap-2">{item.members_discord_url && <a className="wyrp-button" href={item.members_discord_url} target="_blank" rel="noreferrer">Join members Discord <ArrowRight size={16} className="inline"/></a>}{item.roblox_group_url && <a className="wyrp-button wyrp-button--secondary" href={item.roblox_group_url} target="_blank" rel="noreferrer">Join Roblox community <ArrowRight size={16} className="inline"/></a>}{!item.members_discord_url && <a className="text-sm font-bold underline" href="/discord#members">View Discord access information</a>}</div>}<p className="mt-1 text-xs text-slate-500">{new Date(item.created_at).toLocaleString()}</p></div>
            {!item.read_at && <button type="button" onClick={() => void markNotificationRead(item.id)} className="text-sm font-bold text-blue-800 underline">Mark as read</button>}</div>
          </li>)}</ul>
        </section>}
        {loading ? <p>Loading your applications…</p> : <>
          {activeApplication && <section className="wyrp-panel mt-6">
            <h2>Your current application</h2>
            <p>Status: <strong>{stageLabels[activeApplication.stage] ?? activeApplication.stage}</strong></p>
            <p className="text-sm">Submitted {new Date(activeApplication.created_at).toLocaleDateString()}.</p>
            <p className="mt-2">Your application is being processed. You cannot submit another until this one has reached a decision.</p>
            {activeApplication.stage === 'assessment' && <section className="mt-6 border-t border-slate-200 pt-5">
              <h3 className="text-xl font-bold">Assessment</h3>
              <p className="mt-2 text-sm text-slate-600">Answer each scenario in your own words. Explain how you would act, communicate and make decisions while following your training and the relevant roleplay procedures.</p>
              {savedAssessment ? <p className="mt-4 border-l-4 border-green-700 bg-green-50 p-4 font-semibold">Your assessment answers have been submitted and are awaiting review.</p> : <form onSubmit={submitAssessment} className="mt-5 space-y-6">
                {assessmentSections.map((section, sectionIndex) => <fieldset key={section.title} className="border border-slate-300 p-4">
                  <legend className="px-2 font-bold">{sectionIndex + 1}. {section.title}</legend>
                  {section.scenarios.map((question, questionIndex) => {
                    const key = section.title + '_' + (questionIndex + 1)
                    return <label key={key} className="mt-4 block text-sm font-semibold">Scenario {questionIndex + 1}: {question}
                      <textarea required rows={5} maxLength={5000} value={assessmentAnswers[key] ?? ''} onChange={event => setAssessmentAnswers(current => ({ ...current, [key]: event.target.value }))} className="mt-2 block w-full border border-slate-400 bg-white p-3 font-normal" placeholder="Write your response..." />
                    </label>
                  })}
                </fieldset>)}
                <button type="submit" disabled={busy} className="wyrp-button">{busy ? 'Submitting…' : 'Submit assessment'} <ArrowRight size={17} className="inline"/></button>
              </form>}
            </section>}
            {activeApplication.interview_at && <section className="mt-5 border-l-4 border-blue-700 bg-blue-50 p-4" aria-labelledby="interview-details-heading">
              <h3 id="interview-details-heading" className="font-bold">Interview details</h3>
              <p className="mt-2 text-sm"><strong>Date and time:</strong> {new Date(activeApplication.interview_at).toLocaleString()}</p>
              {activeApplication.interview_location && <p className="mt-1 text-sm"><strong>Location or meeting method:</strong> {activeApplication.interview_location}</p>}
              {activeApplication.interview_details && <p className="mt-2 whitespace-pre-wrap text-sm">{activeApplication.interview_details}</p>}
            </section>}
            <div className="mt-5 border-t border-slate-200 pt-4"><h3>Updates and comments</h3>
              <div className="mt-3 space-y-3">{comments.map(item => <article key={item.id} className="border border-slate-200 p-3"><p className="text-sm font-bold">{item.author_name} <span className="font-normal text-slate-500">· {new Date(item.created_at).toLocaleString()}</span></p><p className="mt-2 whitespace-pre-wrap text-sm">{item.comment}</p></article>)}{!comments.length && <p className="text-sm text-slate-600">There are no comments yet.</p>}</div>
              <form onSubmit={sendApplicantComment} className="mt-4"><label className="block text-sm font-bold">Send a message to the recruitment team<textarea required rows={3} maxLength={5000} value={newComment} onChange={e => setNewComment(e.target.value)} className="mt-2 block w-full border border-slate-400 bg-white p-3 font-normal"/></label><button type="submit" disabled={busy || !newComment.trim()} className="wyrp-button mt-3">{busy ? 'Sending…' : 'Send message'}</button></form>
              <h3 className="mt-6">Application progress</h3><ol className="mt-3 space-y-3">{history.map(item => <li key={item.id} className="border-l-2 border-slate-400 pl-3"><p className="text-sm font-bold">{item.from_stage === item.to_stage ? (item.note || stageLabels[item.to_stage] || item.to_stage) : item.from_stage ? stageLabels[item.from_stage] + ' → ' + (stageLabels[item.to_stage] ?? item.to_stage) : (stageLabels[item.to_stage] ?? item.to_stage)}</p><p className="text-xs text-slate-600">{new Date(item.created_at).toLocaleString()}</p>{item.note && <p className="mt-1 text-sm">{item.note}</p>}</li>)}</ol>
            </div>
          </section>}
          {!activeApplication && <form onSubmit={submit} className="mt-7 space-y-6">
            <section className="wyrp-panel">
              <h2>About your application</h2>
              <p className="mb-5 text-sm">Please provide accurate information. The recruitment team will use these details to review your application.</p>
              <div className="grid gap-5 sm:grid-cols-2">
                <label className="block text-sm font-bold">Preferred service
                  <select required value={service} onChange={e => setService(e.target.value)} className="mt-2 block w-full border border-slate-400 bg-white p-3 font-normal">
                    <option value="">Select a service</option>
                    <option value="West Yorkshire Police">West Yorkshire Police</option>
                    <option value="Yorkshire Ambulance Service">Yorkshire Ambulance Service</option>
                    <option value="West Yorkshire Fire Service">West Yorkshire Fire Service</option>
                  </select>
                </label>
                <label className="block text-sm font-bold">Roblox username
                  <input required maxLength={50} value={robloxName} onChange={e => setRobloxName(e.target.value)} className="mt-2 block w-full border border-slate-400 bg-white p-3 font-normal" autoComplete="off"/>
                </label>
                <label className="block text-sm font-bold sm:col-span-2">Discord username
                  <input required maxLength={80} value={discordName} onChange={e => setDiscordName(e.target.value)} className="mt-2 block w-full border border-slate-400 bg-white p-3 font-normal" autoComplete="off"/>
                </label>
              </div>
            </section>
            <section className="wyrp-panel">
              <h2>Tell us more</h2>
              <label className="mt-4 block text-sm font-bold">Relevant roleplay or community experience
                <textarea rows={4} maxLength={3000} value={experience} onChange={e => setExperience(e.target.value)} className="mt-2 block w-full border border-slate-400 bg-white p-3 font-normal" placeholder="You can include previous roleplay communities or relevant experience."/>
              </label>
              <label className="mt-5 block text-sm font-bold">Why would you like to join WYRPC?
                <textarea required rows={5} maxLength={3000} value={motivation} onChange={e => setMotivation(e.target.value)} className="mt-2 block w-full border border-slate-400 bg-white p-3 font-normal"/>
              </label>
              <label className="mt-5 block text-sm font-bold">Typical availability
                <textarea required rows={3} maxLength={1500} value={availability} onChange={e => setAvailability(e.target.value)} className="mt-2 block w-full border border-slate-400 bg-white p-3 font-normal" placeholder="For example, which days or general times you are usually available."/>
              </label>
            </section>
            <section className="wyrp-panel">
              <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={agreement} onChange={e => setAgreement(e.target.checked)} className="mt-1 h-4 w-4" required/><span>I confirm that the information in this application is accurate and understand that submitting it does not guarantee acceptance.</span></label>
            </section>
            <button type="submit" disabled={busy || !agreement} className="wyrp-button">{busy ? 'Submitting…' : 'Submit application'} <ArrowRight size={17} className="inline"/></button>
          </form>}
          {applications.filter(item => item.stage === 'accepted' || item.stage === 'rejected').length > 0 && <section className="wyrp-section"><h2>Previous applications</h2><div className="space-y-3">{applications.filter(item => item.stage === 'accepted' || item.stage === 'rejected').map(item => {
            const decision = previousHistory[item.id]?.find(entry => entry.to_stage === item.stage)
            return <article key={item.id} className="wyrp-panel"><p className="font-bold">{stageLabels[item.stage]}</p><p className="text-sm">Submitted {new Date(item.created_at).toLocaleDateString()}</p>{decision?.note && <p className="mt-3 whitespace-pre-wrap text-sm">{decision.note}</p>}</article>
          })}</div></section>}
        </>}
      </>}
      <section className="mt-10 border-t border-slate-300 pt-6">
        <p className="text-sm text-slate-600"><ClipboardList size={16} className="mr-2 inline"/>Applications are reviewed by the Chief Officer Team and, where appropriate, the HR team. Please allow time for the review process.</p>
      </section>
    </main>
    <SiteFooter/>
  </div>
}
