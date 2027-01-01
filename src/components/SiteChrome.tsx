import { useCallback, useEffect, useState } from 'react'
import { Bell, ExternalLink } from 'lucide-react'
import logo from '../assets/logo.png'
import { getSession, getMyProfile, getMyPermissions, listMyRecruitmentNotifications, markRecruitmentNotificationRead, type RecruitmentNotification } from '../lib/supabase'

export function SiteHeader() {
  const [open,setOpen] = useState(false)
  const [signedIn, setSignedIn] = useState(Boolean(getSession()))
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [notifications, setNotifications] = useState<RecruitmentNotification[]>([])
  const [notificationBusy, setNotificationBusy] = useState(false)
  const [permissions, setPermissions] = useState<string[]>([])
  const [nonMember, setNonMember] = useState(false)
  const loadNotifications = useCallback(async () => {
    if (!getSession()) { setNotifications([]); return }
    try { setNotifications(await listMyRecruitmentNotifications()) } catch { /* Keep the public header usable if notifications are unavailable. */ }
  }, [])
  useEffect(() => {
    const syncSession = () => setSignedIn(Boolean(getSession()))
    window.addEventListener('focus', syncSession)
    window.addEventListener('storage', syncSession)
    if (getSession()) {
      void getMyPermissions().then(setPermissions).catch(() => setPermissions([]))
      void getMyProfile().then(profile => setNonMember(!profile || String(profile.ranks?.name ?? 'Non Member').toLowerCase() === 'non member')).catch(() => setNonMember(true))
    } else { setPermissions([]); setNonMember(false) }
    void loadNotifications()
    const timer = window.setInterval(() => void loadNotifications(), 45000)
    const refresh = () => { if (document.visibilityState === 'visible') void loadNotifications() }
    window.addEventListener('focus', refresh)
    return () => { window.clearInterval(timer); window.removeEventListener('focus', refresh); window.removeEventListener('storage', syncSession) }
  }, [loadNotifications])
  const unreadCount = notifications.filter(item => !item.read_at).length
  async function openNotification(item: RecruitmentNotification) {
    if (!item.read_at) {
      setNotificationBusy(true)
      try {
        await markRecruitmentNotificationRead(item.id)
        setNotifications(current => current.map(row => row.id === item.id ? { ...row, read_at: row.read_at ?? new Date().toISOString() } : row))
      } catch { /* Navigation remains available if marking as read fails. */ }
      finally { setNotificationBusy(false) }
    }
    window.location.href = item.notification_type === 'reviewer_action' ? '/hr/engageats' : '/engageats'
  }
  async function markAllNotificationsRead() {
    const unread = notifications.filter(item => !item.read_at)
    if (!unread.length || notificationBusy) return
    setNotificationBusy(true)
    const results = await Promise.allSettled(unread.map(item => markRecruitmentNotificationRead(item.id)))
    const completedIds = new Set(unread.filter((_, index) => results[index].status === 'fulfilled').map(item => item.id))
    if (completedIds.size) {
      const readAt = new Date().toISOString()
      setNotifications(current => current.map(item => completedIds.has(item.id) ? { ...item, read_at: item.read_at ?? readAt } : item))
    }
    setNotificationBusy(false)
  }
  const currentPath = window.location.pathname
  const isHrArea = currentPath.startsWith('/hr/')
  const isHornbillArea = currentPath.startsWith('/hornbill')
  const isAdminArea = currentPath.startsWith('/admin') || isHrArea || isHornbillArea
  const has = (...keys: string[]) => keys.some(key => permissions.includes(key))
  const canSeeHr = !nonMember && has('hr.view', 'hr.reviewer', 'cot.reviewer', 'members.read', 'members.update')
  const canSeeHornbill = !nonMember && has('hornbill.access', 'web.dev', 'super.admin')
  const canManageAccess = has('permission.edit', 'usergroup.manage')
  const showHrMenu = isHrArea && canSeeHr
  const showHornbillMenu = isHornbillArea && (canSeeHornbill || canManageAccess)
  const links = !signedIn ? [['Engageats','/engageats'],['News','/news'],['Discord','/discord']] : nonMember ? [['Engageats','/engageats'],['My applications','/my-applications'],['My submitted forms','/my-forms'],['News','/news'],['Discord','/discord']] : [['Engageats','/engageats'],['Dashboard','/xw'],['My applications','/my-applications'],['News','/news'],['Discord','/discord'],['Forms & Documents','/forms-documents'],['My submitted forms','/my-forms']]
  return <><header className="wyrp-header">
    <div className="wyrp-header__inner">
      <a className="wyrp-brand" href="/" aria-label="West Yorkshire Roleplay home"><img src={logo} alt=""/><span>WEST YORKSHIRE<small>ROLEPLAY</small></span></a>
      <nav className="wyrp-nav" aria-label="Main navigation">{isAdminArea && <><a className="wyrp-nav__workspace-home" href="/">Home</a><a className="wyrp-nav__workspace-home" href="/xw">Dashboard</a><a className="wyrp-nav__workspace-home" href="/engageats">Engageats</a><a className="wyrp-nav__join" href="/account">Account</a></>}{!isAdminArea && <><a href="/" aria-current={currentPath === '/' ? 'page' : undefined}>Home</a>{links.map(([label,url])=><a key={url} href={url} aria-current={currentPath === url || (url === '/xw' && currentPath === '/profile') ? 'page' : undefined}>{label}</a>)}<a className="wyrp-nav__join" href="/account">{signedIn ? 'Account' : 'Sign in'}</a></>}{showHrMenu && <details className="wyrp-nav-dropdown"><summary>HR</summary><div className="wyrp-nav-dropdown__menu">{has("hr.reviewer","cot.reviewer") && <a href="/hr/engageats" onClick={()=>setOpen(false)}>Engageats HR</a>}{has("hr.view","members.read","members.update") && <a href="/hr/members" onClick={()=>setOpen(false)}>Members</a>}</div></details>}{showHornbillMenu && <details className="wyrp-nav-dropdown"><summary>Hornbill</summary><div className="wyrp-nav-dropdown__menu"><a href="/hornbill" onClick={()=>setOpen(false)}>Overview</a><a href="/hornbill?tab=members" onClick={()=>setOpen(false)}>Members</a><a href="/hornbill?tab=services" onClick={()=>setOpen(false)}>Services</a><a href="/hornbill?tab=divisions" onClick={()=>setOpen(false)}>Divisions</a><a href="/hornbill?tab=user_groups" onClick={()=>setOpen(false)}>User groups</a><a href="/hornbill?tab=training_groups" onClick={()=>setOpen(false)}>Training groups</a>{canManageAccess && <a href="/hornbill/permissions" onClick={()=>setOpen(false)}>Permissions</a>}{has('forms_documents.manage') && <a href="/forms-documents" onClick={()=>setOpen(false)}>Forms &amp; Documents</a>}</div></details>}<div className="relative wyrp-nav__alerts"><button type="button" onClick={() => setNotificationsOpen(value => !value)} aria-expanded={notificationsOpen} aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'} title={unreadCount ? `Notifications (${unreadCount} unread)` : 'Notifications'} className="relative inline-flex min-h-10 min-w-10 items-center justify-center border border-current p-2"><Bell size={19} aria-hidden="true"/>{unreadCount > 0 && <span aria-hidden="true" className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-red-600 ring-2 ring-white"/>}</button>{notificationsOpen && <section className="absolute right-0 top-full z-50 mt-2 w-[min(90vw,24rem)] border border-slate-300 bg-white p-3 text-slate-900 shadow-xl" aria-label="Notifications"><div className="flex items-center justify-between gap-2"><strong>Notifications</strong><div className="flex items-center gap-3"><button type="button" disabled={notificationBusy || unreadCount === 0} className="text-xs font-bold underline disabled:opacity-40" onClick={() => void markAllNotificationsRead()}>Mark all read</button><button type="button" className="text-xs font-bold underline" onClick={() => setNotificationsOpen(false)}>Close</button></div></div>{notifications.length ? <ul className="mt-2 max-h-80 divide-y divide-slate-200 overflow-y-auto">{notifications.slice(0, 12).map(item => <li key={item.id}><button type="button" disabled={notificationBusy} onClick={() => void openNotification(item)} className={`w-full p-3 text-left hover:bg-slate-50 ${item.read_at ? '' : 'bg-blue-50'}`}><span className="block text-sm font-bold">{item.title}</span><span className="mt-1 block text-xs">{item.message}</span><span className="mt-1 block text-[11px] text-slate-500">{new Date(item.created_at).toLocaleString()}</span></button></li>)}</ul> : <p className="py-4 text-sm text-slate-600">No notifications yet.</p>}<p className="mt-2 text-xs text-slate-500">Select an alert to open the relevant Engageats page.</p></section>}</div></nav>
      <button className="wyrp-menu-toggle" type="button" aria-controls="wyrp-mobile-navigation" aria-expanded={open} onClick={()=>setOpen(!open)}>{open?'Close':'Menu'}</button>
    </div>
    {open&&<nav id="wyrp-mobile-navigation" className="wyrp-mobile-nav" aria-label="Mobile navigation">{isAdminArea && <><a href="/" onClick={()=>setOpen(false)}>Home</a><a href="/xw" onClick={()=>setOpen(false)}>Dashboard</a><a href="/engageats" onClick={()=>setOpen(false)}>Engageats</a><a href="/account" onClick={()=>setOpen(false)}>Account</a></>}{!isAdminArea && <><a href="/" onClick={()=>setOpen(false)} aria-current={currentPath === '/' ? 'page' : undefined}>Home</a>{links.map(([label,url])=><a key={url} href={url} onClick={()=>setOpen(false)} aria-current={currentPath === url || (url === '/xw' && currentPath === '/profile') ? 'page' : undefined}>{label}</a>)}<a href="/account" onClick={()=>setOpen(false)}>{signedIn ? 'Account' : 'Sign in'}</a></>}{showHrMenu && <details><summary>HR</summary>{has("hr.reviewer","cot.reviewer") && <a href="/hr/engageats" onClick={()=>setOpen(false)}>Engageats HR</a>}{has("hr.view","members.read") && <a href="/hr/members" onClick={()=>setOpen(false)}>Members</a>}</details>}{showHornbillMenu && <details><summary>Hornbill</summary><a href="/hornbill" onClick={()=>setOpen(false)}>Overview</a><a href="/hornbill?tab=members" onClick={()=>setOpen(false)}>Members</a><a href="/hornbill?tab=services" onClick={()=>setOpen(false)}>Services</a><a href="/hornbill?tab=divisions" onClick={()=>setOpen(false)}>Divisions</a><a href="/hornbill?tab=user_groups" onClick={()=>setOpen(false)}>User groups</a><a href="/hornbill?tab=training_groups" onClick={()=>setOpen(false)}>Training groups</a>{canManageAccess && <a href="/hornbill/permissions" onClick={()=>setOpen(false)}>Permissions</a>}</details>}{<><button type="button" onClick={() => setNotificationsOpen(value => !value)} aria-expanded={notificationsOpen} aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'} title={unreadCount ? `Notifications (${unreadCount} unread)` : 'Notifications'} className="relative inline-flex min-h-10 min-w-10 items-center justify-center border border-current p-2"><Bell size={18} aria-hidden="true"/>{unreadCount > 0 && <span aria-hidden="true" className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-red-600 ring-2 ring-white"/>}</button>{notificationsOpen && <div className="border-t border-slate-300 bg-white p-3 text-slate-900"><div className="mb-2 flex items-center justify-between gap-2"><span className="text-xs text-slate-500">{unreadCount} unread</span><button type="button" disabled={notificationBusy || unreadCount === 0} className="text-xs font-bold underline disabled:opacity-40" onClick={() => void markAllNotificationsRead()}>Mark all read</button></div>{notifications.length ? notifications.slice(0,8).map(item => <button key={item.id} type="button" disabled={notificationBusy} onClick={() => void openNotification(item)} className="block w-full border-b border-slate-200 p-3 text-left"><strong className="block text-sm">{item.title}</strong><span className="text-xs">{item.message}</span></button>) : <p className="text-sm">No notifications yet.</p>}</div>}</>}</nav>}
  </header></>
}
export function SiteFooter() {
  return <footer className="wyrp-footer"><div className="wyrp-footer__inner"><div><strong>West Yorkshire Roleplay</strong><p className="mt-2 text-base">Community information and member services.</p></div><nav className="wyrp-footer__links" aria-label="Footer navigation"><a href="/">Home</a><a href="/news">News</a><a href="/discord">Discord</a><a href="/engageats">Engageats</a><a href="/xw">Dashboard</a><a href="/account">Account / Sign in</a></nav></div></footer>
}
