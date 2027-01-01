import React, { useEffect, useState } from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import HornbillDashboard from './admin/HornbillDashboard'
import HornbillRanksPage from './admin/HornbillRanksPage'
import NewsAdminPage from './admin/NewsAdminPage'
import PermissionAdminPage from './admin/PermissionAdminPage'
import RecruitmentAdminPage from './admin/RecruitmentAdminPage'
import HrMembersPage from './admin/HrMembersPage'
import DiscordPage from './pages/DiscordPage'
import MemberDashboard from './pages/MemberDashboard'
import StagedApplyPage from './pages/StagedApplyPage'
import MyApplicationsPage from './pages/MyApplicationsPage'
import RecruitmentBuilderPage from './admin/RecruitmentBuilderPage'
import NewsPage from './pages/NewsPage'
import ProfilePage from './pages/ProfilePage'
import FormsDocumentsPage from './pages/FormsDocumentsPage'
import CommunityFormSubmissionsPage from './pages/CommunityFormSubmissionsPage'
import XW365Page from './pages/XW365Page'
import DesktopPage from './pages/DesktopPage'
import BackToTop from './components/BackToTop'
import { SiteHeader } from './components/SiteChrome'
import { getMyProfile, getSession } from './lib/supabase'
import './index.css'

const requestedRoute = window.location.pathname.replace(/\/$/, '') || '/'
if (requestedRoute === '/account') window.history.replaceState(null, '', '/profile')
if (requestedRoute === '/members') window.history.replaceState(null, '', '/xw')
if (requestedRoute === '/apply') window.history.replaceState(null, '', '/engageats')
if (requestedRoute === '/admin') window.history.replaceState(null, '', '/hornbill')
if (requestedRoute === '/admin/permissions') window.history.replaceState(null, '', '/hornbill/permissions')
if (requestedRoute === '/admin/news') window.history.replaceState(null, '', '/hornbill/news')
if (requestedRoute === '/engateats' || requestedRoute === '/admin/applications') window.history.replaceState(null, '', '/hr/engageats')
const route = window.location.pathname.replace(/\/$/, '') || '/'
const pageNames: Record<string, string> = {
  '/profile': 'Profile',
  '/discord': 'Discord',
  '/xw': 'Dashboard',
  '/news': 'News',
  '/engageats': 'Engageats',
  '/my-applications': 'My Applications',
  '/forms-documents': 'Forms & Documents',
  '/my-forms': 'My Submitted Forms',
  '/form-responses': 'Form Responses',
  '/xw365': 'Desktop',
  '/desktop': 'Desktop',
  '/hr/engageats': 'Engageats',
  '/hr/members': 'HR Members',
}
const pageTitle = route === '/'
  ? 'West Yorkshire Roleplay'
  : route === '/engageats' || route === '/hr/engageats'
    ? 'Engageats'
    : route.startsWith('/hornbill')
      ? 'Hornbill'
      : `XrayWhiskey - ${pageNames[route] ?? route.split('/').filter(Boolean).map(part => part.replace(/[-_]/g, ' ').replace(/\\b\\w/g, letter => letter.toUpperCase())).join(' - ')}`
document.title = pageTitle

function RouteAccess({ route, children }: { route: string; children: React.ReactNode }) {
  const [checking, setChecking] = useState(Boolean(getSession()))
  const [restricted, setRestricted] = useState(false)
  useEffect(() => {
    if (!getSession()) { setChecking(false); return }
    getMyProfile().then(profile => {
      const nonMember = !profile || String(profile.ranks?.name ?? 'Non Member').toLowerCase() === 'non member'
      const allowed = ['/', '/profile', '/engageats', '/my-applications', '/my-forms', '/xw365', '/desktop', '/news', '/discord']
      setRestricted(nonMember && !allowed.includes(route))
    }).catch(() => setRestricted(true)).finally(() => setChecking(false))
  }, [route])
  useEffect(() => { if (!checking && restricted) window.location.replace('/engageats') }, [checking, restricted])
  if (checking) return <main className="wyrp-page"><div className="wyrp-main"><p>Checking community access…</p></div></main>
  if (restricted) return <main className="wyrp-page"><div className="wyrp-main"><h1>Community access</h1><p>Your account is not yet a community member. You can access Engageats to manage your application.</p><a className="wyrp-button" href="/engageats">Open Engageats</a></div></main>
  return <>{children}</>
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <>
      {route !== '/desktop' && route !== '/xw365' && <SiteHeader />}
      <RouteAccess route={route}>{route === '/profile' ? <ProfilePage /> : route === '/hornbill/recruitment' ? <RecruitmentBuilderPage /> : route === '/my-applications' ? <MyApplicationsPage /> : route === '/forms-documents' ? <FormsDocumentsPage /> : route === '/my-forms' || route === '/form-responses' ? <CommunityFormSubmissionsPage /> : route === '/desktop' ? <DesktopPage /> : route === '/xw365' ? <DesktopPage initialApp="xw365" /> : route === '/hornbill/news' ? <NewsAdminPage /> : route === '/hornbill/ranks' ? <HornbillRanksPage /> : route === '/hornbill/permissions' ? <PermissionAdminPage /> : route === '/hr/engageats' ? <RecruitmentAdminPage /> : route === '/hr/members' ? <HrMembersPage /> : route === '/hornbill' ? <HornbillDashboard /> : route === '/discord' ? <DiscordPage /> : route === '/engageats' ? <StagedApplyPage /> : route === '/xw' ? <MemberDashboard /> : route === '/news' ? <NewsPage /> : <App />}</RouteAccess>
      <BackToTop />
    </>
  </React.StrictMode>,
)
