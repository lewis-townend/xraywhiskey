import { useEffect,useState } from 'react'
import type { FormEvent } from 'react'
import { getMyProfile,getMyPrivacyRequests,getSession,submitPrivacyRequest,updateMyDisplayName } from '../lib/supabase'
import type { PrivacyRequest,MemberProfile } from '../lib/supabase'
import BackToTop from '../components/BackToTop'
import { SiteFooter,SiteHeader } from '../components/SiteChrome'

export default function ProfilePage() {
 const [profile,setProfile]=useState<MemberProfile|null>(null)
 const [requests,setRequests]=useState<PrivacyRequest[]>([])
 const [displayName,setDisplayName]=useState('')
 const [requestType,setRequestType]=useState<'access'|'erasure'>('access')
 const [details,setDetails]=useState('')
 const [busy,setBusy]=useState(false)
 const [loading,setLoading]=useState(true)
 const [error,setError]=useState('')
 const [notice,setNotice]=useState('')
 async function load(){setLoading(true);setError('');try{const [member,history]=await Promise.all([getMyProfile(),getMyPrivacyRequests()]);if(!member)throw new Error('Please sign in to view your profile.');setProfile(member);setDisplayName(member.display_name??'');setRequests(history)}catch(e){setError(e instanceof Error?e.message:'Could not load your profile.')}finally{setLoading(false)}}
 useEffect(()=>{if(getSession())void load();else setLoading(false)},[])
 async function saveProfile(event:FormEvent){event.preventDefault();setBusy(true);setError('');setNotice('');try{await updateMyDisplayName(displayName);await load();setNotice('Your profile has been updated.')}catch(e){setError(e instanceof Error?e.message:'Could not update your profile.')}finally{setBusy(false)}}
 async function submitRequest(event:FormEvent){event.preventDefault();setBusy(true);setError('');setNotice('');try{await submitPrivacyRequest(requestType,details);setDetails('');setNotice('Your request has been submitted. The community team will review it.');setRequests(await getMyPrivacyRequests())}catch(e){setError(e instanceof Error?e.message:'Could not submit your request.')}finally{setBusy(false)}}
 return <div className="wyrp-page page-enter"><SiteHeader/><main id="main-content" className="wyrp-main">
  <nav className="wyrp-breadcrumb"><a href="/">Home</a> / <a href="/members">Member dashboard</a> / Profile</nav>
  <p className="wyrp-caption">MEMBER SERVICES</p><h1>Your profile</h1><p className="wyrp-lead">Manage your member details and make requests about the personal information held by the community.</p>
  {loading?<p>Loading your profile…</p>:!profile?<section className="wyrp-panel"><h2>Sign in required</h2><p>Sign in to access your profile and privacy controls.</p><a className="wyrp-button" href="/account">Go to sign in</a></section>:<>
   {error&&<p className="wyrp-alert" role="alert">{error}</p>}{notice&&<p className="wyrp-alert wyrp-alert--success" role="status">{notice}</p>}
   <section className="profile-section"><h2>Profile information</h2><form onSubmit={saveProfile}>
    <div className="wyrp-form-group"><label className="wyrp-label" htmlFor="display-name">Display name</label><input id="display-name" className="wyrp-input" required minLength={2} maxLength={60} value={displayName} onChange={e=>setDisplayName(e.target.value)}/></div>
    <div className="wyrp-form-group"><strong>Email address</strong><p>{profile.email||'Not available'}</p><span className="wyrp-hint">Contact the community team if your account email needs changing.</span></div>
    <div className="wyrp-form-group"><strong>Current rank</strong><p>{profile.ranks?.name??'Pending setup'}</p></div>
    <button className="wyrp-button" disabled={busy||displayName.trim().length<2}>Save profile</button>
   </form></section>
   <section className="profile-section"><h2>Your data and privacy</h2><p>You can ask the community to provide a copy of personal information associated with your account, or request erasure. Submitting a request does not immediately delete your account or information. The team will review it and contact you if clarification is needed. Some information may need to be retained where there is a valid reason.</p>
    <form onSubmit={submitRequest}>
     <div className="wyrp-form-group"><label className="wyrp-label" htmlFor="request-type">Request type</label><select id="request-type" className="wyrp-select" value={requestType} onChange={e=>setRequestType(e.target.value as 'access'|'erasure')}><option value="access">Request a copy of my personal data</option><option value="erasure">Request erasure of my personal data</option></select></div>
     <div className="wyrp-form-group"><label className="wyrp-label" htmlFor="request-details">Additional details (optional)</label><textarea id="request-details" className="wyrp-textarea" maxLength={2000} rows={4} value={details} onChange={e=>setDetails(e.target.value)} placeholder="Tell us anything that may help us process your request."/></div>
     <button className="wyrp-button" disabled={busy}>{busy?'Submitting…':'Submit privacy request'}</button>
    </form>
   </section>
   <section className="profile-section"><h2>Request history</h2>{requests.length?<div className="wyrp-table-wrap"><table className="wyrp-table"><thead><tr><th>Request</th><th>Submitted</th><th>Status</th></tr></thead><tbody>{requests.map(request=><tr key={request.id}><td>{request.request_type==='erasure'?'Personal data erasure':'Personal data access'}</td><td>{new Date(request.created_at).toLocaleString()}</td><td><span className="wyrp-status">{request.status}</span></td></tr>)}</tbody></table></div>:<p>You have not submitted any privacy requests.</p>}</section>
  </>}
  <p className="wyrp-hint">For urgent account-security concerns, contact the community team through an official channel.</p>
 </main><SiteFooter/><BackToTop/></div>
}
