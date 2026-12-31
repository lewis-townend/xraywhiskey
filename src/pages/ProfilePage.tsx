import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowLeft, ShieldCheck, UserRound, FileDown, Trash2, Clock3 } from 'lucide-react'
import { getMyProfile, getMyPrivacyRequests, getSession, submitPrivacyRequest, updateMyDisplayName } from '../lib/supabase'
import type { PrivacyRequest, MemberProfile } from '../lib/supabase'
import BackToTop from '../components/BackToTop'\nimport { SiteFooter, SiteHeader } from '../components/SiteChrome'

export default function ProfilePage() {
  const [profile, setProfile] = useState<MemberProfile | null>(null)
  const [requests, setRequests] = useState<PrivacyRequest[]>([])
  const [displayName, setDisplayName] = useState('')
  const [requestType, setRequestType] = useState<'access' | 'erasure'>('access')
  const [details, setDetails] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function load() {
    setLoading(true); setError('')
    try {
      const [member, history] = await Promise.all([getMyProfile(), getMyPrivacyRequests()])
      if (!member) throw new Error('Please sign in to view your profile.')
      setProfile(member); setDisplayName(member.display_name ?? ''); setRequests(history)
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not load your profile.') }
    finally { setLoading(false) }
  }
  useEffect(() => { if (getSession()) void load(); else setLoading(false) }, [])

  async function saveProfile(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    try { await updateMyDisplayName(displayName); await load(); setNotice('Your profile has been updated.') }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not update your profile.') }
    finally { setBusy(false) }
  }
  async function submitRequest(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    try {
      await submitPrivacyRequest(requestType, details)
      setDetails(''); setNotice('Your request has been submitted. The community team will review it.')
      setRequests(await getMyPrivacyRequests())
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not submit your request.') }
    finally { setBusy(false) }
  }

  return <main className="gov-shell gov-profile min-h-screen bg-[#f3f2f1] text-[#0b0c0c]">\n    <SiteHeader />
    <div className="profile-content">
      <a href="/" className="mb-7 inline-flex items-center gap-2 text-sm font-bold text-[#1d70b8] underline underline-offset-4"><ArrowLeft size={16}/> Back to website</a>
      <header className="profile-heading mb-7 border-b-4 border-[#1d70b8] bg-white p-6 sm:p-8">
        <p className="text-xs font-extrabold tracking-widest text-[#1d70b8]">WEST YORKSHIRE ROLEPLAY</p>
        <h1 className="mt-2 text-3xl font-extrabold">Your profile</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">Manage your member details and make requests about the personal information held by the community.</p>
      </header>
      {loading ? <p className="bg-white p-6 text-sm text-slate-600">Loading your profile…</p> : !profile ? <section className="bg-white p-6">
        <h2 className="text-xl font-bold">Sign in required</h2><p className="mt-2 text-sm text-slate-600">Sign in to access your profile and privacy controls.</p><a className="mt-4 inline-flex rounded-md bg-[#00703c] px-5 py-3 font-bold text-white" href="/account">Go to sign in</a>
      </section> : <div className="space-y-6">
        {error && <p role="alert" className="rounded-md border border-red-300 bg-red-50 p-4 text-sm text-red-800">{error}</p>}
        {notice && <p role="status" className="rounded-md border border-green-300 bg-green-50 p-4 text-sm text-green-900">{notice}</p>}
        <section className="rounded-md border border-slate-200 bg-white p-6 sm:p-8">
          <div className="mb-5 flex items-center gap-3"><UserRound className="text-[#1d70b8]"/><h2 className="text-xl font-bold">Profile information</h2></div>
          <form onSubmit={saveProfile} className="max-w-xl space-y-4">
            <label className="block text-sm font-bold">Display name<input required minLength={2} maxLength={60} value={displayName} onChange={e=>setDisplayName(e.target.value)} className="mt-2 block w-full rounded-md border border-slate-400 px-3 py-3 font-normal focus:border-blue-600 focus:outline-2 focus:outline-blue-200"/></label>
            <div className="text-sm"><span className="font-bold">Email address</span><p className="mt-1 text-slate-600">{profile.email || 'Not available'}</p><p className="mt-1 text-xs text-slate-500">Contact the community team if your account email needs changing.</p></div>
            <div className="text-sm"><span className="font-bold">Current rank</span><p className="mt-1 text-slate-600">{profile.ranks?.name ?? 'Pending setup'}</p></div>
            <button disabled={busy || displayName.trim().length < 2} className="rounded-md bg-[#00703c] px-5 py-3 text-sm font-bold text-white hover:bg-[#005a30] disabled:opacity-50">Save profile</button>
          </form>
        </section>
        <section className="rounded-md border border-slate-200 bg-white p-6 sm:p-8">
          <div className="mb-3 flex items-center gap-3"><ShieldCheck className="text-[#1d70b8]"/><h2 className="text-xl font-bold">Your data and privacy</h2></div>
          <p className="mb-5 text-sm leading-6 text-slate-600">You can ask the community to provide a copy of personal information associated with your account, or request erasure. Submitting a request does not immediately delete your account or information. The team will review it and contact you if clarification is needed. Some information may need to be retained where there is a valid reason.</p>
          <form onSubmit={submitRequest} className="max-w-2xl space-y-4">
            <label className="block text-sm font-bold">Request type<select value={requestType} onChange={e=>setRequestType(e.target.value as 'access'|'erasure')} className="mt-2 block w-full rounded-md border border-slate-400 bg-white px-3 py-3 font-normal"><option value="access">Request a copy of my personal data</option><option value="erasure">Request erasure of my personal data</option></select></label>
            <label className="block text-sm font-bold">Additional details (optional)<textarea maxLength={2000} rows={4} value={details} onChange={e=>setDetails(e.target.value)} placeholder="Tell us anything that may help us process your request." className="mt-2 block w-full rounded-md border border-slate-400 px-3 py-3 font-normal"/></label>
            <button disabled={busy} className="rounded-md bg-[#00703c] px-5 py-3 text-sm font-bold text-white hover:bg-[#005a30] disabled:opacity-50">{busy ? 'Submitting…' : 'Submit privacy request'}</button>
          </form>
        </section>
        <section className="rounded-md border border-slate-200 bg-white p-6 sm:p-8">
          <div className="mb-4 flex items-center gap-3"><Clock3 className="text-[#1d70b8]"/><h2 className="text-xl font-bold">Request history</h2></div>
          {requests.length ? <div className="divide-y divide-slate-200">{requests.map(request=><div key={request.id} className="flex flex-wrap items-start justify-between gap-3 py-4 text-sm"><div><p className="font-bold">{request.request_type === 'erasure' ? 'Personal data erasure' : 'Personal data access'}</p><p className="mt-1 text-slate-500">Submitted {new Date(request.created_at).toLocaleString()}</p></div><span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold capitalize text-blue-800">{request.status}</span></div>)}</div> : <p className="text-sm text-slate-600">You have not submitted any privacy requests.</p>}
        </section>
      </div>}
      <p className="mt-6 text-xs text-slate-500">For urgent account-security concerns, contact the community team through an official channel.</p>
    </div><SiteFooter/><BackToTop/>
  </main>
}
