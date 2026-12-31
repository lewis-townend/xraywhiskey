import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import AccountPage from './auth/AccountPage'
import './index.css'

const isAccountPage = window.location.pathname.replace(/\/$/, '') === '/account'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {isAccountPage ? <AccountPage /> : <App />}
  </React.StrictMode>,
)
