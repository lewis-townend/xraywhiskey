import { useState } from 'react'
import { ExternalLink } from 'lucide-react'
import logo from '../assets/logo.png'

export function SiteHeader() {
  const [open,setOpen] = useState(false)
  const links = [['Home','/'],['News','/news'],['Discord','/discord'],['Members','/members'],['Engageats','/engageats'],['Member login','/account']]
  return <><a className="wyrp-skip" href="#main-content">Skip to main content</a><header className="wyrp-header">
    <div className="wyrp-header__inner">
      <a className="wyrp-brand" href="/" aria-label="West Yorkshire Roleplay home"><img src={logo} alt=""/><span>WEST YORKSHIRE<small>ROLEPLAY</small></span></a>
      <nav className="wyrp-nav" aria-label="Main navigation">{links.map(([label,url])=><a key={url} href={url}>{label}</a>)}<a className="wyrp-nav__join" href="/discord">Join the community <ExternalLink size={16} aria-hidden="true" /></a></nav>
      <button className="wyrp-menu-toggle" type="button" aria-expanded={open} onClick={()=>setOpen(!open)}>{open?'Close':'Menu'}</button>
    </div>
    {open&&<nav className="wyrp-mobile-nav" aria-label="Mobile navigation">{links.map(([label,url])=><a key={url} href={url}>{label}</a>)}<a href="/discord">Join the community <ExternalLink size={16} aria-hidden="true" /></a></nav>}
  </header></>
}
export function SiteFooter() {
  return <footer className="wyrp-footer"><div className="wyrp-footer__inner"><div><strong>West Yorkshire Roleplay</strong><p className="mt-2 text-base">Community information and member services.</p></div><nav className="wyrp-footer__links" aria-label="Footer navigation"><a href="/">Home</a><a href="/news">News</a><a href="/discord">Discord</a><a href="/account">Member account</a></nav></div></footer>
}
