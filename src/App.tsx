import { useEffect, useState } from 'react'
import { ArrowRight, ExternalLink, ShieldCheck, Users, ClipboardList, Newspaper, Link2, Building2 } from 'lucide-react'
import { SiteFooter } from './components/SiteChrome'
import logo from './assets/logo.png'
import { getPublicDiscordInvites, listNewsArticles, getSession, getMyProfile } from './lib/supabase'
import type { NewsArticle } from './lib/supabase'

const services: [string,string,string][] = [
  ['WYP','West Yorkshire Police','Police operations and community patrols.'],
  ['YAS','Yorkshire Ambulance Service','Medical response and patient care scenarios.'],
  ['WYFS','West Yorkshire Fire Service','Fire and rescue operations.'],
  ['FCR','Force Control Room','Communications and incident coordination.'],
]
const features: [typeof Users,string,string][] = [
  [Users,'Member management','Maintain member records and service assignments in one place.'],
  [ShieldCheck,'Ranks and permissions','Give staff access to tools that match their responsibilities.'],
  [ClipboardList,'Community operations','Coordinate the everyday administration of the roleplay community.'],
  [Newspaper,'News and updates','Share public announcements and member-only information.'],
  [Link2,'Roblox connection','Connect member accounts with in-game permissions and notifications.'],
  [Building2,'Service structure','Keep departments and teams organised across the community.'],
]
export default function App() {
  const [invite,setInvite] = useState('')
  const [news,setNews] = useState<NewsArticle[]>([])
  const signedIn = Boolean(getSession())
  const [nonMember,setNonMember] = useState(false)
  const dashboardHref = signedIn ? (nonMember ? '/engageats' : '/xw') : '/profile'
  const dashboardLabel = signedIn ? (nonMember ? 'Continue application' : 'Open dashboard') : 'Sign in'
  useEffect(() => {
    void getPublicDiscordInvites().then(v=>setInvite(v.public)).catch(()=>{})
    void listNewsArticles('public').then(setNews).catch(()=>{})
    if (signedIn) void getMyProfile().then(profile => setNonMember(!profile || String(profile.ranks?.name ?? 'Non Member').toLowerCase() === 'non member')).catch(() => setNonMember(true))
  },[])
  return <div className="wyrp-page page-enter">
    
    <main id="main-content">
      <section className="home-hero">
        <div className="home-hero__inner">
          <div>
            <p className="wyrp-caption">WEST YORKSHIRE ROLEPLAY · COMMUNITY SERVICES</p>
            <h1>West Yorkshire Roleplay</h1>
            <p className="home-hero__intro">A British Roblox emergency services roleplay community, supported by a connected member and staff management platform.</p>
            <p>Find out about our services, keep up with community news or join us on Discord.</p>
            <div className="wyrp-button-row"><a className="wyrp-button" href={invite||'/discord'} target={invite?'_blank':undefined} rel={invite?'noreferrer':undefined}>Join the community <ExternalLink size={18} className="inline"/></a><a className="wyrp-button wyrp-button--secondary" href="/engageats">Engageats <ArrowRight size={18} className="inline"/></a><a className="wyrp-button wyrp-button--secondary" href={dashboardHref}>{dashboardLabel} <ArrowRight size={18} className="inline"/></a></div>
            <p className="text-base text-[#505a5f]">Built for organised, friendly and structured roleplay.</p>
          </div>
          <aside className="home-hero__visual" aria-label="Community overview">
            <img src={logo} alt="West Yorkshire Roleplay logo"/>
            <p className="wyrp-caption">THE WYRPC COMMUNITY</p>
            <h2>Four services. One community.</h2>
            <ul className="home-service-list">{services.map(([code,name,desc])=><li key={code}><strong>{name}</strong><span>{code} · {desc}</span></li>)}</ul>
          </aside>
        </div>
      </section>
      <section className="wyrp-section">
        <div className="wyrp-main wyrp-main--wide">
          <p className="wyrp-caption">ABOUT THE COMMUNITY</p><h2>Roleplay built around teamwork</h2>
          <p className="wyrp-lead">West Yorkshire Roleplay brings together players who enjoy emergency services roleplay in a structured community.</p>
          <p>Our website provides information for visitors and a connected workspace for members and authorised staff. It brings member administration, service assignments, permissions, announcements and Roblox integration into one place.</p>
          <div className="home-join-community-wrap"><a className="wyrp-button wyrp-button--secondary home-join-community" href="/discord">Find out how to join the community <ArrowRight size={18} aria-hidden="true"/></a></div>
        </div>
      </section>
      <section className="wyrp-section">
        <div className="wyrp-main wyrp-main--wide">
          <p className="wyrp-caption">COMMUNITY MANAGEMENT</p><h2>Tools for running the community</h2>
          <div className="wyrp-grid wyrp-grid--three">{features.map(([Icon,title,desc])=><article className="wyrp-panel" key={String(title)}><div className="wyrp-panel__heading"><Icon size={26} aria-hidden="true"/><h3>{String(title)}</h3></div><p>{String(desc)}</p></article>)}</div>
          <div className="home-member-workspace-wrap"><a className="wyrp-button wyrp-button--secondary home-member-workspace" href={dashboardHref}>{signedIn ? dashboardLabel : 'Sign in to your account'} <ArrowRight size={18} aria-hidden="true"/></a></div>
        </div>
      </section>
      <section className="wyrp-section">
        <div className="wyrp-main wyrp-main--wide">
          <p className="wyrp-caption">OUR SERVICES</p><h2>Find your place in WYRPC</h2>
          <div className="wyrp-grid">{services.map(([code,name,desc])=><article className="wyrp-panel" key={code}><p className="wyrp-caption">{code}</p><h3>{name}</h3><p>{desc}</p></article>)}</div>
        </div>
      </section>
      <section className="wyrp-section">
        <div className="wyrp-main wyrp-main--wide">
          <p className="wyrp-caption">HOW TO JOIN</p><h2>Start with the community</h2>
          <ol className="wyrp-list wyrp-steps"><li><span className="wyrp-step-number" aria-hidden="true">1</span><span>Visit our Discord community and read the information provided.</span></li><li><span className="wyrp-step-number" aria-hidden="true">2</span><span>Learn about the available services and community expectations.</span></li><li><span className="wyrp-step-number" aria-hidden="true">3</span><span>Follow the recruitment information shared by the team.</span></li><li><span className="wyrp-step-number" aria-hidden="true">4</span><span>Once accepted, use the member area to access community information.</span></li></ol>
          <div className="wyrp-button-row"><a className="wyrp-button" href="/engageats">Apply to join WYRPC <ArrowRight size={18} className="inline"/></a><a className="wyrp-button wyrp-button--secondary" href="/discord">View Discord information</a></div>
        </div>
      </section>
      <section className="wyrp-section">
        <div className="wyrp-main wyrp-main--wide">
          <p className="wyrp-caption">COMMUNITY UPDATES</p><h2>Latest news</h2>
          {news.length ? <div className="wyrp-grid wyrp-grid--three">{news.slice(0,3).map(item=><article className="home-news-card" key={item.id}>{item.cover_image_url&&<img className="home-news-card__image" src={item.cover_image_url} alt=""/>}<div className="home-news-card__body"><p className="wyrp-caption">{item.audience==='members'?'Member update':'Community news'}</p><h3>{item.title}</h3><p className="home-news-card__description">{item.description}</p><a className="home-news-card__link" href={`/news?id=${item.id}`}>Read this update <ArrowRight size={16} aria-hidden="true"/></a></div></article>)}</div> : <p>There are no public news articles at the moment.</p>}
          <div className="home-news-all-wrap"><a className="wyrp-button wyrp-button--secondary home-news-all" href="/news">View all news <ArrowRight size={18} aria-hidden="true"/></a></div>
        </div>
      </section>
    </main>
    <SiteFooter/>
  </div>
}
