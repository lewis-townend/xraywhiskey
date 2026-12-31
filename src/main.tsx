import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import AccountPage from './auth/AccountPage'
import AdminDashboard from './admin/AdminDashboard'
import DiscordPage from './pages/DiscordPage'
import ProfilePage from './pages/ProfilePage'\nimport MemberDashboard from './pages/MemberDashboard'\nimport NewsPage from './pages/NewsPage'\nimport NewsAdminPage from './admin/NewsAdminPage'
import './index.css'

const route = window.location.pathname.replace(/\/$/, '') || '/'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {route === '/account' ? <AccountPage /> : route === '/profile' ? <ProfilePage /> : route === '/admin/news' ? <NewsAdminPage /> : route === '/admin' ? <AdminDashboard /> : route === '/discord' ? <DiscordPage /> : route === '/members' ? <MemberDashboard /> : route === '/news' ? <NewsPage /> : <App />}
  </React.StrictMode>,
)
