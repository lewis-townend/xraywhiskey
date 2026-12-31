import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowLeft, LockKeyhole, ShieldCheck, UserRound } from 'lucide-react'
import { getMyProfile, getSession, signIn, signOut, signUp } from '../lib/supabase'
import BackToTop from '../components/BackToTop'
import { SiteFooter, SiteHeader } from '../components/SiteChrome'

type Profile = { display_name: string; ranks?: { name: string; sort_id: number } | null }

export default function AccountPage() {
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [profile, setProfile] = useState<Profile | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (getSession()) getMyProfile().then(setProfile).catch((e: Error) => setError(e.message))
  }, [])

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true); setError(''); setMessage('')
    try {
      if (mode === 'signup') {
        const result = await signUp(email.trim(), password, displayName)
        if (result.access_token) {
          setProfile(await getMyProfile())
          setMessage('Your account has been created.')
        } else {
          setMessage('Account created. Check your inbox for the email verification link, then return here to sign in.')
          setMode('login')
        }
      } else {
        await signIn(email.trim(), password)
        setProfile(await getMyProfile())
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  async function logout() {
    await signOut()
    setProfile(null)
    setMessage('You have been signed out.')
  }

  return (
    <main className="gov-shell gov-account min-h-screen bg-[#F5F7FA] text-[#08090B]">
      <SiteHeader />
      <div id="main-content" className="account-content">
        <a href="/" className="mb-10 inline-flex items-center gap-2 text-sm font-semibold text-gray-500 hover:text-blue-600"><ArrowLeft size={16}/> Back to website</a>
        <div className="account-card rounded-lg border border-black/[0.07] bg-white p-7 shadow-xl shadow-slate-900/[0.04] sm:p-9">
          <div className="mb-7 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600"><ShieldCheck size={24}/></div>
          {profile ? (
            <>
              <p className="text-xs font-extrabold tracking-[0.18em] text-blue-600">MEMBER ACCOUNT</p>
              <h1 className="mt-2 text-3xl font-extrabold tracking-tight">Welcome, {profile.display_name}.</h1>
              <p className="mt-3 text-sm text-gray-500">You are signed in. Your community access will appear here as ranks and permissions are enabled.</p>
              <div className="mt-7 rounded-2xl bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">Current rank</p>
                <p className="mt-1 font-bold">{profile.ranks?.name ?? 'Pending setup'}</p>
              </div>
              <a href="/profile" className="mt-7 block w-full rounded-xl bg-[#00703c] px-5 py-3 text-center text-sm font-bold text-white hover:bg-green-800">View your profile</a>
              <a href="/admin" className="mt-3 block w-full rounded-xl border border-slate-300 px-5 py-3 text-center text-sm font-bold text-slate-700 hover:bg-slate-50">Open community dashboard</a>
              <button onClick={logout} className="mt-3 w-full rounded-xl border border-gray-200 px-5 py-3 text-sm font-bold hover:bg-gray-50">Sign out</button>
            </>
          ) : (
            <>
              <p className="text-xs font-extrabold tracking-[0.18em] text-blue-600">WEST YORKSHIRE ROLEPLAY</p>
              <h1 className="mt-2 text-3xl font-extrabold tracking-tight">{mode === 'login' ? 'Welcome back.' : 'Create your account.'}</h1>
              <p className="mt-3 text-sm leading-6 text-gray-500">{mode === 'login' ? 'Sign in to access your community account.' : 'Register for your West Yorkshire Roleplay account.'}</p>
              <div className="mt-7 grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-sm font-bold">
                <button type="button" onClick={() => {setMode('login');setError('');setMessage('')}} className={`rounded-lg px-3 py-2.5 ${mode === 'login' ? 'bg-white shadow-sm' : 'text-gray-500'}`}>Sign in</button>
                <button type="button" onClick={() => {setMode('signup');setError('');setMessage('')}} className={`rounded-lg px-3 py-2.5 ${mode === 'signup' ? 'bg-white shadow-sm' : 'text-gray-500'}`}>Sign up</button>
              </div>
              <form onSubmit={submit} className="mt-6 space-y-4">
                {mode === 'signup' && <label className="block text-sm font-semibold">Display name<input required minLength={2} maxLength={60} value={displayName} onChange={e=>setDisplayName(e.target.value)} autoComplete="name" className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-blue-500" placeholder="Your community name"/></label>}
                <label className="block text-sm font-semibold">Email address<input required type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-blue-500" placeholder="you@example.com"/></label>
                <label className="block text-sm font-semibold">Password<input required minLength={8} type="password" value={password} onChange={e=>setPassword(e.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-blue-500" placeholder="At least 8 characters"/></label>
                {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
                {message && <p role="status" className="rounded-xl bg-blue-50 p-3 text-sm text-blue-800">{message}</p>}
                <button disabled={busy} className="w-full rounded-xl bg-[#2563EB] px-5 py-3.5 text-sm font-bold text-white transition hover:bg-blue-700 disabled:opacity-60">{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
              </form>
              <p className="mt-5 flex items-center justify-center gap-2 text-xs text-gray-400"><LockKeyhole size={13}/> Your account is secured by Supabase.</p>
            </>
          )}
        </div>
        <p className="mt-6 flex items-center justify-center gap-2 text-center text-xs text-gray-400"><UserRound size={13}/> West Yorkshire Roleplay community portal</p>
      </div>
      <SiteFooter />
      <BackToTop />
    </main>
  )
}
