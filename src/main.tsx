import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import AccountPage from './auth/AccountPage'
import HornbillDashboard from './admin/HornbillDashboard'
import StaffDashboard from './admin/StaffDashboard'
import NewsAdminPage from './admin/NewsAdminPage'
import PermissionAdminPage from './admin/PermissionAdminPage'
import RecruitmentAdminPage from './admin/RecruitmentAdminPage'
import HrMembersPage from './admin/HrMembersPage'
import DiscordPage from './pages/DiscordPage'
import MemberDashboard from './pages/MemberDashboard'
import ApplyPage from './pages/ApplyPage'
import NewsPage from './pages/NewsPage'
import ProfilePage from './pages/ProfilePage'
import BackToTop from './components/BackToTop'
import { SiteHeader } from './components/SiteChrome'
import './index.css'

const requestedRoute = window.location.pathname.replace(/\/$/, '') || '/'
if (requestedRoute === '/apply') window.history.replaceState(null, '', '/engageats')
if (requestedRoute === '/admin') window.history.replaceState(null, '', '/hornbill')
if (requestedRoute === '/admin/permissions') window.history.replaceState(null, '', '/hornbill/permissions')
if (requestedRoute === '/admin/news') window.history.replaceState(null, '', '/hornbill/news')
if (requestedRoute === '/engateats' || requestedRoute === '/admin/applications') window.history.replaceState(null, '', '/hr/engageats')
const route = window.location.pathname.replace(/\/$/, '') || '/'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <>
      <SiteHeader />
      {route === '/dashboard' ? <StaffDashboard /> : route === '/account' ? <AccountPage /> : route === '/profile' ? <ProfilePage /> : route === '/hornbill/news' ? <NewsAdminPage /> : route === '/hornbill/permissions' ? <PermissionAdminPage /> : route === '/hr/engageats' ? <RecruitmentAdminPage /> : route === '/hr/members' ? <HrMembersPage /> : route === '/hornbill' ? <HornbillDashboard /> : route === '/discord' ? <DiscordPage /> : route === '/engageats' ? <ApplyPage /> : route === '/members' ? <MemberDashboard /> : route === '/news' ? <NewsPage /> : <App />}
      <BackToTop />
    </>
  </React.StrictMode>,
)
