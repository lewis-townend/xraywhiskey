import { useCallback, useEffect, useState } from 'react'
import { Bell } from 'lucide-react'
import logo from '../assets/logo.png'
import { getSession, getMyProfile, getMyPermissions, listMyRecruitmentNotifications, markRecruitmentNotificationRead, listMyCommunityFormNotifications, markCommunityFormNotificationRead, listMyXW365Notifications, markXW365NotificationRead, type RecruitmentNotification, type CommunityFormNotification, type XW365Notification } from '../lib/supabase'

export function SiteHeader() {
  const [open,setOpen] = useState(false)
  const [signedIn, setSignedIn] = useState(Boolean(getSession()))
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [notifications, setNotifications] = useState<Array<(RecruitmentNotification & { kind: 'recruitment' }) | (CommunityFormNotification & { kind: 'form' }) | (XW365Notification & { kind: 'mail' })>>([])
  const [notificationBusy, setNotificationBusy] = useState(false)
  const [permissions, setPermissions] = useState<string[]>([])
  const [nonMember, setNonMember] = useState(false)
  const loadNotifications = useCallback(async () => {
    if (!getSession()) { setNotifications([]); return }
    try { const [recruitment, forms, mail] = await Promise.all([listMyRecruitmentNotifications(), listMyCommunityFormNotifications(), listMyXW365Notifications()]); setNotifications([...recruitment.map(item => ({ ...item, kind: 'recruitment' as const })), ...forms.map(item => ({ ...item, kind: 'form' as const })), ...mail.map(item => ({ ...item, kind: 'mail' as const }))].sort((a,b) => new Date(b.created_at).getTime()-new Date(a.created_at).getTime())) } catch { /* Keep the public header usable if notifications are unavailable. */ }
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
  async function openNotification(item: (RecruitmentNotification & { kind: 'recruitment' }) | (CommunityFormNotification & { kind: 'form' }) | (XW365Notification & { kind: 'mail' })) {
    if (!item.read_at) {
      setNotificationBusy(true)
      try {
        await (item.kind === 'form' ? markCommunityFormNotificationRead(item.id) : item.kind === 'mail' ? markXW365NotificationRead(item.id) : markRecruitmentNotificationRead(item.id))
        setNotifications(current => current.map(row => row.id === item.id ? { ...row, read_at: row.read_at ?? new Date().toISOString() } : row))
      } catch { /* Navigation remains available if marking as read fails. */ }
      finally { setNotificationBusy(false) }
    }
    window.location.href = item.kind === 'mail' ? '/xw365' : item.kind === 'form' ? (item.notification_type === 'new_submission' ? '/form-responses' : '/my-forms') : item.notification_type === 'reviewer_action' ? '/hr/engageats' : '/engageats'
  }
  async function markAllNotificationsRead() {
    const unread = notifications.filter(item => !item.read_at)
    if (!unread.length || notificationBusy) return
    setNotificationBusy(true)
    const results = await Promise.allSettled(unread.map(item => item.kind === 'form' ? markCommunityFormNotificationRead(item.id) : item.kind === 'mail' ? markXW365NotificationRead(item.id) : markRecruitmentNotificationRead(item.id)))
    const completedIds = new Set(unread.filter((_, index) => results[index].status === 'fulfilled').map(item => item.id))
    if (completedIds.size) {
      const readAt = new Date().toISOString()
      setNotifications(current => current.map(item => completedIds.has(item.id) ? { ...item, read_at: item.read_at ?? readAt } : item))
    }
    setNotificationBusy(false)
  }
  const currentPath = window.location.pathname
  const has = (...keys: string[]) => keys.some(key => permissions.includes(key))
  const canSeeHornbill = !nonMember && has('hornbill.access', 'web.dev', 'super.admin')
  const canManageAccess = has('permission.edit', 'usergroup.manage')
  const publicLinks = [['News','/news'],['Discord','/discord']]
  const personalLinks = nonMember
    ? [['XW365 Mail','/xw365']]
    : [['Dashboard','/xw'],['XW365 Mail','/xw365']]
  const canSeeEngageatsHr = signedIn && has('hr.reviewer','cot.reviewer')
  const engageatsLinks = [['Engageats','/engageats'], ...(signedIn ? [['My applications','/my-applications']] : []), ...(canSeeEngageatsHr ? [['EngageATS HR','/hr/engageats']] : [])]
  const myFormsLinks = nonMember
    ? [['My submitted forms','/my-forms']]
    : [['My submitted forms','/my-forms'],['Forms & Documents','/forms-documents']]
  const staffLinks = [
    ...(has('hr.view','members.read','members.update') ? [['Members','/hr/members']] : []),
    ...(canSeeHornbill ? [['Hornbill overview','/hornbill'],['Services','/hornbill?tab=services'],['Divisions','/hornbill?tab=divisions'],['User groups','/hornbill?tab=user_groups'],['Training groups','/hornbill?tab=training_groups']] : []),
    ...(canManageAccess ? [['Permissions','/hornbill/permissions']] : []),
    ...(has('forms_documents.manage') ? [['Manage forms & documents','/forms-documents']] : []),
  ]
  const handleDropdownToggle = (event: React.SyntheticEvent<HTMLDetailsElement>) => {
    const current = event.currentTarget
    if (!current.open) return
    current.closest('header')?.querySelectorAll<HTMLDetailsElement>('details[open]').forEach(other => {
      // Keep the opened menu's parent and any of its own nested menus open.
      // Close unrelated top-level menus and sibling nested menus.
      if (other !== current && !other.contains(current) && !current.contains(other)) other.open = false
    })
  }
  const closeMobile = () => setOpen(false)
  const myWyrpDropdown = (mobile = false) => <details onToggle={handleDropdownToggle} className={mobile ? undefined : 'wyrp-nav-dropdown'}><summary>My WYRPC</summary>{mobile ? <><div className="wyrp-mobile-nav__submenu">{personalLinks.map(([name,url]) => <a key={url} href={url} target={url === '/xw365' ? '_blank' : undefined} rel={url === '/xw365' ? 'noopener noreferrer' : undefined} onClick={closeMobile}>{name}</a>)}</div><details onToggle={handleDropdownToggle} className="wyrp-mobile-nav__nested"><summary>Forms</summary>{myFormsLinks.map(([name,url]) => <a key={url} href={url} onClick={closeMobile}>{name}</a>)}</details></> : <div className="wyrp-nav-dropdown__menu">{personalLinks.map(([name,url]) => <a key={url} href={url} target={url === '/xw365' ? '_blank' : undefined} rel={url === '/xw365' ? 'noopener noreferrer' : undefined}>{name}</a>)}<details onToggle={handleDropdownToggle} className="wyrp-nav-dropdown__nested"><summary>Forms</summary><div className="wyrp-nav-dropdown__submenu">{myFormsLinks.map(([name,url]) => <a key={url} href={url}>{name}</a>)}</div></details></div>}</details>
  const navDropdown = (label: string, items: string[][], mobile = false) => <details onToggle={handleDropdownToggle} className={mobile ? undefined : 'wyrp-nav-dropdown'}><summary>{label}</summary>{!mobile && <div className="wyrp-nav-dropdown__menu">{items.map(([name,url]) => <a key={url} href={url}>{name}</a>)}</div>}{mobile && items.map(([name,url]) => <a key={url} href={url} onClick={closeMobile}>{name}</a>)}</details>
  return <><header className="wyrp-header">
    <div className="wyrp-header__inner">
      <a className="wyrp-brand" href="/" aria-label="West Yorkshire Roleplay home"><img src={logo} alt=""/><span>WEST YORKSHIRE<small>ROLEPLAY</small></span></a>
      <nav className="wyrp-nav" aria-label="Main navigation">
        <a href="/" aria-current={currentPath === '/' ? 'page' : undefined}>Home</a>
        {navDropdown('Engageats', engageatsLinks)}
        {navDropdown('Community', publicLinks)}
        {signedIn && myWyrpDropdown()}
        {staffLinks.length > 0 && navDropdown('Staff', staffLinks)}
        <a className="wyrp-nav__join" href="/profile">{signedIn ? 'Profile' : 'Sign in'}</a>
        <div className="relative wyrp-nav__alerts"><button type="button" onClick={() => setNotificationsOpen(value => !value)} aria-expanded={notificationsOpen} aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'} title={unreadCount ? `Notifications (${unreadCount} unread)` : 'Notifications'} className="relative inline-flex min-h-10 min-w-10 items-center justify-center border border-current p-2"><Bell size={19} aria-hidden="true"/>{unreadCount > 0 && <span aria-hidden="true" className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-red-600 ring-2 ring-white"/>}</button>{notificationsOpen && <section className="absolute right-0 top-full z-50 mt-2 w-[min(90vw,24rem)] border border-slate-300 bg-white p-3 text-slate-900 shadow-xl" aria-label="Notifications"><div className="flex items-center justify-between gap-2"><strong>Notifications</strong><div className="flex items-center gap-3"><button type="button" disabled={notificationBusy || unreadCount === 0} className="text-xs font-bold underline disabled:opacity-40" onClick={() => void markAllNotificationsRead()}>Mark all read</button><button type="button" className="text-xs font-bold underline" onClick={() => setNotificationsOpen(false)}>Close</button></div></div>{notifications.length ? <ul className="mt-2 max-h-80 divide-y divide-slate-200 overflow-y-auto">{notifications.slice(0, 12).map(item => <li key={item.id}><button type="button" disabled={notificationBusy} onClick={() => void openNotification(item)} className={`w-full p-3 text-left hover:bg-slate-50 ${item.read_at ? '' : 'bg-blue-50'}`}><span className="block text-sm font-bold">{item.title}</span><span className="mt-1 block text-xs">{item.message}</span><span className="mt-1 block text-[11px] text-slate-500">{new Date(item.created_at).toLocaleString()}</span></button></li>)}</ul> : <p className="py-4 text-sm text-slate-600">No notifications yet.</p>}<p className="mt-2 text-xs text-slate-500">Select an alert to open the relevant form, Engageats page or XW365 mailbox.</p></section>}</div>
      </nav>
      <button className="wyrp-menu-toggle" type="button" aria-controls="wyrp-mobile-navigation" aria-expanded={open} onClick={()=>setOpen(!open)}>{open?'Close':'Menu'}</button>
    </div>
    {open&&<nav id="wyrp-mobile-navigation" className="wyrp-mobile-nav" aria-label="Mobile navigation">
      <a href="/" onClick={closeMobile}>Home</a>
      {navDropdown('Engageats',engageatsLinks,true)}
      {navDropdown('Community',publicLinks,true)}
      {signedIn && myWyrpDropdown(true)}
      {staffLinks.length > 0 && navDropdown('Staff',staffLinks,true)}
      <a href="/profile" onClick={closeMobile}>{signedIn ? 'Profile' : 'Sign in'}</a>
      <button type="button" onClick={() => setNotificationsOpen(value => !value)} aria-expanded={notificationsOpen} aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'} className="relative inline-flex min-h-10 items-center gap-2 border border-current p-2"><Bell size={18} aria-hidden="true"/>Notifications{unreadCount > 0 && <span className="font-bold">({unreadCount} unread)</span>}</button>
      {notificationsOpen && <div className="border-t border-slate-300 bg-white p-3 text-slate-900"><div className="mb-2 flex items-center justify-between gap-2"><span className="text-xs text-slate-500">{unreadCount} unread</span><button type="button" disabled={notificationBusy || unreadCount === 0} className="text-xs font-bold underline disabled:opacity-40" onClick={() => void markAllNotificationsRead()}>Mark all read</button></div>{notifications.length ? notifications.slice(0,8).map(item => <button key={item.id} type="button" disabled={notificationBusy} onClick={() => void openNotification(item)} className="block w-full border-b border-slate-200 p-3 text-left"><strong className="block text-sm">{item.title}</strong><span className="text-xs">{item.message}</span></button>) : <p className="text-sm">No notifications yet.</p>}</div>}
    </nav>}
  </header></>
}
export function SiteFooter() {
  return <footer className="wyrp-footer"><div className="wyrp-footer__inner"><div><strong>West Yorkshire Roleplay</strong><p className="mt-2 text-base">Community information and member services.</p></div><nav className="wyrp-footer__links" aria-label="Footer navigation"><a href="/">Home</a><a href="/news">News</a><a href="/discord">Discord</a><a href="/engageats">Engageats</a><a href="/xw">Dashboard</a><a href="/profile">Profile / Sign in</a></nav></div></footer>
}
