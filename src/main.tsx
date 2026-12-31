import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import AccountPage from './auth/AccountPage'
import AdminDashboard from './admin/AdminDashboard'
import DiscordPage from './pages/DiscordPage'\nimport ProfilePage from './pages/ProfilePage'
import './index.css'

const route = window.location.pathname.replace(/\/$/, '') || '/'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {route === '/account' ? <AccountPage /> : route === '/profile' ? <ProfilePage /> : route === '/admin' ? <AdminDashboard /> : route === '/discord' ? <DiscordPage /> : <App />}
  </React.StrictMode>,
)
