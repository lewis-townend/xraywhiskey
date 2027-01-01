import { useEffect,useState } from 'react'
import type { FormEvent } from 'react'
import { LockKeyhole } from 'lucide-react'
import { getMyProfile,getSession,signIn,signOut,signUp } from '../lib/supabase'
import BackToTop from '../components/BackToTop'
import { SiteFooter } from '../components/SiteChrome'
type Profile={display_name:string;ranks?:{name:string;sort_id:number}|null}
export default function AccountPage() {
 const [mode,setMode]=useState<'login'|'signup'>('login')
 const [email,setEmail]=useState('')
 const [password,setPassword]=useState('')
 const [displayName,setDisplayName]=useState('')
 const [profile,setProfile]=useState<Profile|null>(null)
 const [busy,setBusy]=useState(false)
 const [message,setMessage]=useState('')
 const [error,setError]=useState('')
 useEffect(()=>{if(getSession())getMyProfile().then(setProfile).catch((e:Error)=>setError(e.message))},[])
 async function submit(event:FormEvent){
  event.preventDefault();setBusy(true);setError('');setMessage('')
  try{
   if(mode==='signup'){
    const result=await signUp(email.trim(),password,displayName)
    if(result.access_token){setProfile(await getMyProfile());setMessage('Your account has been created.')}
    else{setMessage('Account created. Check your inbox for the email verification link, then return here to sign in.');setMode('login')}
   }else{await signIn(email.trim(),password);setProfile(await getMyProfile());window.location.href='/xw'}
  }catch(e){setError(e instanceof Error?e.message:'Something went wrong.')}finally{setBusy(false)}
 }
 async function logout(){await signOut();window.location.href='/'}
 return <div className="wyrp-page page-enter"><main id="main-content" className="wyrp-main">
  <nav className="wyrp-breadcrumb"><a href="/">Home</a> / Community account</nav>
  <p className="wyrp-caption">WEST YORKSHIRE ROLEPLAY</p><h1>Community account</h1>
  <div className="account-box">
   {profile?<><h2>Welcome, {profile.display_name}.</h2><p>You are signed in. Your account starts as a Non Member. You become a community member only after your application is accepted and membership is assigned.</p><div className="wyrp-section"><p><strong>Current rank</strong><br/>{profile.ranks?.name??'Non Member'}{profile.ranks?.abbreviation ? ` (${profile.ranks.abbreviation})` : ''}</p></div><div className="wyrp-button-row"><a className="wyrp-button" href="/xw">Community dashboard</a><a className="wyrp-button wyrp-button--secondary" href="/profile">View your profile</a></div><button className="wyrp-button wyrp-button--secondary" onClick={logout}>Sign out</button></>
   :<><h2>{mode==='login'?'Sign in':'Create your account'}</h2><p>{mode==='login'?'Sign in to access your community account.':'Create your West Yorkshire Roleplay community account.'}</p>
    <div className="wyrp-button-row"><button type="button" className={mode==='login'?'wyrp-button':'wyrp-button wyrp-button--secondary'} onClick={()=>{setMode('login');setError('');setMessage('')}}>Sign in</button><button type="button" className={mode==='signup'?'wyrp-button':'wyrp-button wyrp-button--secondary'} onClick={()=>{setMode('signup');setError('');setMessage('')}}>Sign up</button></div>
    <form onSubmit={submit}>
     {mode==='signup'&&<div className="wyrp-form-group"><label className="wyrp-label" htmlFor="display-name">Display name</label><input className="wyrp-input" id="display-name" required minLength={2} maxLength={60} value={displayName} onChange={e=>setDisplayName(e.target.value)} autoComplete="name"/></div>}
     <div className="wyrp-form-group"><label className="wyrp-label" htmlFor="email">Email address</label><input className="wyrp-input" id="email" required type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email"/></div>
     <div className="wyrp-form-group"><label className="wyrp-label" htmlFor="password">Password</label><span className="wyrp-hint">Use at least 8 characters.</span><input className="wyrp-input" id="password" required minLength={8} type="password" value={password} onChange={e=>setPassword(e.target.value)} autoComplete={mode==='login'?'current-password':'new-password'}/></div>
     {error&&<p className="wyrp-alert" role="alert">{error}</p>}{message&&<p className="wyrp-alert wyrp-alert--success" role="status">{message}</p>}
     <button className="wyrp-button" disabled={busy}>{busy?'Please wait…':mode==='login'?'Sign in':'Create account'}</button>
    </form>
    <p className="mt-5 text-base text-[#505a5f]"><LockKeyhole size={15} className="inline"/> Your account is secured by Supabase.</p>
   </>}
  </div>
 </main><SiteFooter/><BackToTop/></div>
}
