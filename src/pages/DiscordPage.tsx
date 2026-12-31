import { useEffect, useState } from 'react'
import { ArrowUpRight, Users, Globe2 } from 'lucide-react'
import { getMyMemberDiscordInvite, getPublicDiscordInvites, getSession } from '../lib/supabase'
import BackToTop from '../components/BackToTop'
import { SiteFooter, SiteHeader } from '../components/SiteChrome'

export default function DiscordPage() {
  const [links,setLinks]=useState({members:'',public:''})
  const [loading,setLoading]=useState(true)
  useEffect(()=>{void Promise.all([getPublicDiscordInvites(), getSession() ? getMyMemberDiscordInvite() : Promise.resolve('')]).then(([publicLinks, members])=>setLinks({public:publicLinks.public,members})).catch(()=>{}).finally(()=>setLoading(false))},[])
  return <div className="wyrp-page page-enter"><SiteHeader/><main id="main-content" className="wyrp-main">
    <nav className="wyrp-breadcrumb"><a href="/">Home</a> / Discord</nav>
    <p className="wyrp-caption">WEST YORKSHIRE ROLEPLAY</p><h1>Discord community</h1>
    <p className="wyrp-lead">Our Discord servers are where visitors and members can connect with the community.</p>
    <div className="wyrp-grid">
      <section className="discord-choice"><Globe2 size={30}/><h2>Public Discord</h2><p>Meet the community, ask questions and learn more about joining West Yorkshire Roleplay.</p><a className="wyrp-button" href={links.public||undefined} target="_blank" rel="noreferrer" aria-disabled={!links.public||loading}>{loading?'Loading invite…':'Join public Discord'} <ArrowUpRight className="inline" size={17}/></a></section>
      <section id="members" className="discord-choice"><Users size={30}/><h2>Members Discord</h2><p>For approved WYRP members to stay connected and access member community spaces.</p>{links.members ? <a className="wyrp-button wyrp-button--secondary" href={links.members} target="_blank" rel="noreferrer">Join members Discord <ArrowUpRight className="inline" size={17}/></a> : <p className="text-sm">The members invite is available after your Engageats application has been accepted. Sign in to your account to access it.</p>}</section>
    </div>
    {!loading&&(!links.public||!links.members)&&<p className="wyrp-alert">Discord invites have not been configured yet. Please contact a community administrator.</p>}
  </main><SiteFooter/><BackToTop/></div>
}
