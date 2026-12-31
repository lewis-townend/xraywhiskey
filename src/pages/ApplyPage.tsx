import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowRight, ClipboardList } from 'lucide-react'
import { SiteFooter, SiteHeader } from '../components/SiteChrome'
import {
  getSession, listRecruitmentApplications, submitRecruitmentApplication,
} from '../lib/supabase'
import type { RecruitmentApplication } from '../lib/supabase'

const stageLabels: Record<string, string> = {
  submitted: 'Submitted',
  cot_review: 'Chief Officer Team review',
  hr_review: 'HR review',
  interview: 'Interview',
  accepted: 'Accepted',
  rejected: 'Not successful',
}

export default function ApplyPage() {
  const [applications, setApplications] = useState<RecruitmentApplication[]>([])
  const [service, setService] = useState('')
  const [robloxName, setRobloxName] = useState('')
  const [discordName, setDiscordName] = useState('')
  const [experience, setExperience] = useState('')
  const [motivation, setMotivation] = useState('')
  const [availability, setAvailability] = useState('')
  const [agreement, setAgreement] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const session = getSession()
  const activeApplication = applications.find(item => item.stage !== 'accepted' && item.stage !== 'rejected')

  async function loadApplications() {
    if (!session) return
    const rows = await listRecruitmentApplications()
    setApplications(rows.filter(item => item.applicant_profile_id === session.user.id))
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
    <SiteHeader/>
    <main id="main-content" className="wyrp-main">
      <nav className="wyrp-breadcrumb"><a href="/">Home</a> / Recruitment application</nav>
      <p className="wyrp-caption">JOIN WEST YORKSHIRE ROLEPLAY</p>
      <h1>Recruitment application</h1>
      <p className="wyrp-lead">Tell the recruitment team a little about yourself and the roleplay service you are interested in.</p>
      {!session ? <section className="wyrp-panel mt-6">
        <h2>Sign in to apply</h2>
        <p>You need a community account to submit an application and follow its progress.</p>
        <a className="wyrp-button mt-4" href="/account">Go to sign in <ArrowRight size={17} className="inline"/></a>
      </section> : <>
        {error && <p className="wyrp-alert" role="alert">{error}</p>}
        {notice && <p className="wyrp-alert" role="status">{notice}</p>}
        {loading ? <p>Loading your applications…</p> : <>
          {activeApplication && <section className="wyrp-panel mt-6">
            <h2>Your current application</h2>
            <p>Status: <strong>{stageLabels[activeApplication.stage] ?? activeApplication.stage}</strong></p>
            <p className="text-sm">Submitted {new Date(activeApplication.created_at).toLocaleDateString()}.</p>
            <p className="mt-2">Your application is being processed. You cannot submit another until this one has reached a decision.</p>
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
                    <option value="Force Control Room">Force Control Room</option>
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
              <label className="mt-5 block text-sm font-bold">Why would you like to join WYRP?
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
          {applications.filter(item => item.stage === 'accepted' || item.stage === 'rejected').length > 0 && <section className="wyrp-section"><h2>Previous applications</h2><div className="space-y-3">{applications.filter(item => item.stage === 'accepted' || item.stage === 'rejected').map(item => <article key={item.id} className="wyrp-panel"><p className="font-bold">{stageLabels[item.stage]}</p><p className="text-sm">Submitted {new Date(item.created_at).toLocaleDateString()}</p></article>)}</div></section>}
        </>}
      </>}
      <section className="mt-10 border-t border-slate-300 pt-6">
        <p className="text-sm text-slate-600"><ClipboardList size={16} className="mr-2 inline"/>Applications are reviewed by the Chief Officer Team and, where appropriate, the HR team. Please allow time for the review process.</p>
      </section>
    </main>
    <SiteFooter/>
  </div>
}
