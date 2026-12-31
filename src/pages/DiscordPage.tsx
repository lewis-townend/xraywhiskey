import { useEffect, useState } from 'react'
import { ArrowUpRight, Users, Globe2 } from 'lucide-react'
import { getPublicDiscordInvites } from '../lib/supabase'
import BackToTop from '../components/BackToTop'
import { SiteFooter, SiteHeader } from '../components/SiteChrome'

export default function DiscordPage() {
  const [links,setLinks]=useState({members:'',public:''})
  const [loading,setLoading]=useState(true)
  useEffect(()=>{void getPublicDiscordInvites().then(setLinks).catch(()=>{}).finally(()=>setLoading(false))},[])
  return <div className="wyrp-page page-enter"><SiteHeader/><main id="main-content" className="wyrp-main">
    <nav className="wyrp-breadcrumb"><a href="/">Home</a> / Discord</nav>
    <p className="wyrp-caption">WEST YORKSHIRE ROLEPLAY</p><h1>Discord community</h1>
    <p className="wyrp-lead">Our Discord servers are where visitors and members can connect with the community.</p>
    <div className="wyrp-grid">
      <section className="discord-choice"><Globe2 size={30}/><h2>Public Discord</h2><p>Meet the community, ask questions and learn more about joining West Yorkshire Roleplay.</p><a className="wyrp-button" href={links.public||undefined} target="_blank" rel="noreferrer" aria-disabled={!links.public||loading}>{loading?'Loading invite…':'Join public Discord'} <ArrowUpRight className="inline" size={17}/></a></section>
      <section className="discord-choice"><Users size={30}/><h2>Members Discord</h2><p>For approved WYRP members to stay connected and access member community spaces.</p><a className="wyrp-button wyrp-button--secondary" href={links.members||undefined} target="_blank" rel="noreferrer" aria-disabled={!links.members||loading}>{loading?'Loading invite…':'Join members Discord'} <ArrowUpRight className="inline" size={17}/></a></section>
    </div>
    {!loading&&(!links.public||!links.members)&&<p className="wyrp-alert">Discord invites have not been configured yet. Please contact a community administrator.</p>}
  </main><SiteFooter/><BackToTop/></div>
}
