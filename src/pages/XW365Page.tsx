import { FormEvent, useEffect, useState } from 'react'
import { getSession, getMyProfile, signIn, signOut, listXW365Mailbox, markXW365MessageRead, searchXW365Directory, sendXW365Message, type XW365Contact, type XW365Message } from '../lib/supabase'
import { SiteFooter } from '../components/SiteChrome'

export default function XW365Page() {
  const [signedIn, setSignedIn] = useState(Boolean(getSession()))
  const [loginEmail, setLoginEmail] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [myName, setMyName] = useState('')
  const [myAddress, setMyAddress] = useState('')
  const [mailbox, setMailbox] = useState<'inbox' | 'sent'>('inbox')
  const [messages, setMessages] = useState<XW365Message[]>([])
  const [selected, setSelected] = useState<XW365Message | null>(null)
  const [contacts, setContacts] = useState<XW365Contact[]>([])
  const [recipientQuery, setRecipientQuery] = useState('')
  const [recipient, setRecipient] = useState<XW365Contact | null>(null)
  const [ccQuery, setCcQuery] = useState('')
  const [ccContacts, setCcContacts] = useState<XW365Contact[]>([])
  const [ccRecipients, setCcRecipients] = useState<XW365Contact[]>([])
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [composing, setComposing] = useState(false)
  const [accountMenu, setAccountMenu] = useState(false)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(Boolean(getSession()))
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function loadAccount() {
    const profile = await getMyProfile()
    if (profile?.id) {
      setMyName(profile.display_name || 'WYRP Member')
      setMyAddress(profile.internal_email || `xw${String(profile.id).replace(/-/g, '').slice(0, 12)}@xw365.internal`)
    }
    setSignedIn(Boolean(getSession()))
  }
  async function loadMessages(target: 'inbox' | 'sent' = mailbox) {
    setLoading(true)
    try { setMessages(await listXW365Mailbox(target)) }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not load your mailbox.') }
    finally { setLoading(false) }
  }
  useEffect(() => {
    if (getSession()) { void loadAccount().catch(() => undefined); void loadMessages('inbox') }
    else setLoading(false)
  }, [])
  async function login(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    try {
      await signIn(loginEmail.trim(), loginPassword)
      setLoginPassword(''); setSignedIn(true); setMailbox('inbox')
      await loadAccount(); await loadMessages('inbox')
    } catch (e) { setError(e instanceof Error ? e.message : 'Sign-in failed. Check your WYRP account details.') }
    finally { setBusy(false) }
  }
  async function switchAccount() {
    setBusy(true); setError('')
    try {
      await signOut()
      setSignedIn(false); setMessages([]); setSelected(null); setMyAddress(''); setMyName('')
      setMailbox('inbox'); setComposing(false); setAccountMenu(false)
      setNotice('Signed out. Sign in with another WYRP account to switch mailboxes.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not sign out.') }
    finally { setBusy(false) }
  }
  async function changeMailbox(target: 'inbox' | 'sent') {
    setMailbox(target); setSelected(null); setComposing(false); setError('')
    await loadMessages(target)
  }
  async function openMessage(message: XW365Message) {
    setSelected(message); setComposing(false)
    if (mailbox === 'inbox' && !message.read_at) {
      try {
        await markXW365MessageRead(message.id)
        setMessages(current => current.map(item => item.id === message.id ? { ...item, read_at: new Date().toISOString() } : item))
      } catch { /* Message remains readable if its receipt cannot be saved. */ }
    }
  }
  async function searchRecipients() {
    setBusy(true); setError('')
    try { setContacts(await searchXW365Directory(recipientQuery.trim())) }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not search the XW365 directory.') }
    finally { setBusy(false) }
  }
  async function searchCcRecipients() {
    setBusy(true); setError('')
    try { setCcContacts(await searchXW365Directory(ccQuery.trim())) }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not search the XW365 directory.') }
    finally { setBusy(false) }
  }
  async function submitMessage(event: FormEvent) {
    event.preventDefault()
    if (!recipient) { setError('Choose a recipient from the XW365 directory.'); return }
    if (ccRecipients.some(contact => contact.profile_id === recipient.profile_id)) { setError('The To recipient cannot also be copied.'); return }
    setBusy(true); setError(''); setNotice('')
    try {
      await sendXW365Message(recipient.profile_id, ccRecipients.map(contact => contact.profile_id), subject, body)
      setNotice('Your message has been sent within XW365.')
      setRecipient(null); setRecipientQuery(''); setContacts([]); setCcQuery(''); setCcContacts([]); setCcRecipients([]); setSubject(''); setBody(''); setComposing(false)
      await changeMailbox('sent')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not send your message.') }
    finally { setBusy(false) }
  }
  const unread = messages.filter(item => mailbox === 'inbox' && !item.read_at).length

  return <div className="wyrp-page page-enter xw365-page"><main id="main-content" className="wyrp-main xw365-main">
    <nav className="wyrp-breadcrumb"><a href="/">Home</a> / <a href="/xw">My WYRP</a> / XW365</nav>
    {!signedIn ? <section className="xw365-login-card">
      <div className="xw365-login-brand"><span className="xw365-brand-mark">X</span><div><strong>XW365</strong><span>Internal mail</span></div></div>
      <h1>Sign in</h1><p>Use your WYRP website account to open your internal mailbox.</p>
      {error && <p className="wyrp-alert" role="alert">{error}</p>}{notice && <p className="wyrp-alert" role="status">{notice}</p>}
      <form onSubmit={login} className="xw365-login-form">
        <label htmlFor="xw365-login-email">Email address</label><input id="xw365-login-email" type="email" autoComplete="username" required value={loginEmail} onChange={e => setLoginEmail(e.target.value)}/>
        <label htmlFor="xw365-login-password">Password</label><input id="xw365-login-password" type="password" autoComplete="current-password" required value={loginPassword} onChange={e => setLoginPassword(e.target.value)}/>
        <button className="wyrp-button" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
      <p className="text-sm">Need a WYRP account? <a href="/profile">Go to your profile</a>.</p>
      <p className="xw365-privacy-note">XW365 is fictional and website-only. No external email is sent or received.</p>
    </section> : <div className="xw365-app">
      <header className="xw365-appbar">
        <div className="xw365-appbrand"><span className="xw365-brand-mark">X</span><strong>XW365</strong><span className="xw365-appbrand-divider">Mail</span></div>
        <div className="xw365-appbar-account">
          <span className="xw365-account-name">{myName || 'WYRP Member'}</span>
          <button type="button" className="xw365-avatar" aria-label="Account options" aria-expanded={accountMenu} onClick={() => setAccountMenu(v => !v)}>{(myName || 'M').trim().charAt(0).toUpperCase()}</button>
          {accountMenu && <div className="xw365-account-menu"><p><strong>{myName}</strong><br/><span>{myAddress}</span></p><button type="button" disabled={busy} onClick={() => void switchAccount()}>Sign out and switch account</button><a href="/profile">WYRP profile settings</a></div>}
        </div>
      </header>
      <div className="xw365-toolbar">
        <button type="button" className="xw365-compose-button" onClick={() => { setComposing(true); setSelected(null); setError(''); setNotice(''); setRecipient(null); setContacts([]); setCcQuery(''); setCcContacts([]); setCcRecipients([]) }}><span aria-hidden="true">✎</span> New message</button>
        <div className="xw365-toolbar-address"><span>Signed in as</span><strong>{myAddress || 'Loading address…'}</strong></div>
      </div>
      {error && <p className="wyrp-alert" role="alert">{error}</p>}{notice && <p className="wyrp-alert wyrp-alert--success" role="status">{notice}</p>}
      <div className="xw365-workspace">
        <aside className="xw365-sidebar" aria-label="Mail folders">
          <p className="xw365-sidebar-heading">FOLDERS</p>
          <button type="button" className={mailbox === 'inbox' && !composing ? 'xw365-folder is-active' : 'xw365-folder'} onClick={() => void changeMailbox('inbox')}><span aria-hidden="true">▣</span> Inbox{mailbox === 'inbox' && unread > 0 && <b>{unread}</b>}</button>
          <button type="button" className={mailbox === 'sent' && !composing ? 'xw365-folder is-active' : 'xw365-folder'} onClick={() => void changeMailbox('sent')}><span aria-hidden="true">↗</span> Sent items</button>
          <div className="xw365-sidebar-account"><span>MAILBOX ACCOUNT</span><strong>{myName || 'WYRP Member'}</strong><small>{myAddress}</small></div>
          <p className="xw365-sidebar-footnote">Internal WYRP mail only</p>
        </aside>
        <section className="xw365-message-list" aria-label={mailbox === 'inbox' ? 'Inbox messages' : 'Sent messages'}>
          <div className="xw365-list-heading"><div><h2>{composing ? 'New message' : mailbox === 'inbox' ? 'Inbox' : 'Sent items'}</h2><span>{composing ? 'Compose an internal email' : messages.length + (messages.length === 1 ? ' message' : ' messages')}</span></div><button type="button" title="Refresh folder" aria-label="Refresh folder" onClick={() => void loadMessages()}>↻</button></div>
          {loading && !composing ? <p className="xw365-empty">Loading messages…</p> : !composing && messages.length ? <ul className="xw365-message-items">{messages.map(message => <li key={message.id}><button type="button" className={selected?.id === message.id ? 'xw365-message-row is-selected' : 'xw365-message-row'} onClick={() => void openMessage(message)}><span className="xw365-message-row-top"><strong>{mailbox === 'inbox' ? message.sender_name : 'To: ' + message.recipient_name}</strong><time>{new Date(message.sent_at).toLocaleDateString()}</time></span><span className="xw365-message-subject">{message.subject || '(no subject)'}</span><span className="xw365-message-preview">{message.body}</span>{mailbox === 'inbox' && !message.read_at && <span className="xw365-unread-dot" aria-label="Unread"/>}</button></li>)}</ul> : !composing ? <div className="xw365-empty"><span aria-hidden="true">✉</span><strong>Your folder is empty</strong><p>Messages sent to this mailbox will appear here.</p></div> : <div className="xw365-empty xw365-compose-hint"><span aria-hidden="true">✎</span><strong>New internal message</strong><p>Choose a recipient and write your message.</p></div>}
        </section>
        <section className="xw365-reading-pane" aria-label="Message content">
          {composing ? <div className="xw365-compose-view"><div className="xw365-reading-heading"><div><span>NEW MESSAGE</span><h2>Compose</h2></div><button type="button" aria-label="Close compose" onClick={() => setComposing(false)}>×</button></div>
            <form onSubmit={submitMessage} className="xw365-compose-form">
              <div className="xw365-compose-field"><label htmlFor="xw365-recipient">To</label><div className="xw365-recipient-search"><input id="xw365-recipient" value={recipientQuery} onChange={e => setRecipientQuery(e.target.value)} placeholder="Search name or internal email"/><button type="button" disabled={busy} onClick={() => void searchRecipients()}>Find</button></div>
                {recipient && <div className="xw365-recipient-chip"><span>{recipient.display_name} · {recipient.internal_email}</span><button type="button" onClick={() => setRecipient(null)}>Change</button></div>}
                {contacts.length > 0 && !recipient && <ul className="xw365-contact-results">{contacts.map(contact => <li key={contact.profile_id}><button type="button" onClick={() => { setRecipient(contact); setContacts([]) }}><strong>{contact.display_name}</strong><span>{contact.internal_email}</span></button></li>)}</ul>}
              </div>
              <div className="xw365-compose-field"><label htmlFor="xw365-cc">Cc</label><div className="xw365-recipient-search"><input id="xw365-cc" value={ccQuery} onChange={e => setCcQuery(e.target.value)} placeholder="Search people to copy"/><button type="button" disabled={busy} onClick={() => void searchCcRecipients()}>Add</button></div>
                {ccRecipients.length > 0 && <div className="xw365-recipient-chip xw365-cc-chips">{ccRecipients.map(contact => <span key={contact.profile_id}>{contact.display_name} · {contact.internal_email} <button type="button" aria-label={'Remove '+contact.display_name+' from Cc'} onClick={() => setCcRecipients(current => current.filter(item => item.profile_id !== contact.profile_id))}>×</button></span>)}</div>}
                {ccContacts.length > 0 && <ul className="xw365-contact-results">{ccContacts.filter(contact => contact.profile_id !== recipient?.profile_id && !ccRecipients.some(item => item.profile_id === contact.profile_id)).map(contact => <li key={contact.profile_id}><button type="button" onClick={() => { setCcRecipients(current => [...current, contact]); setCcContacts([]); setCcQuery('') }}><strong>{contact.display_name}</strong><span>{contact.internal_email}</span></button></li>)}</ul>}
              </div>
              <div className="xw365-compose-field"><label htmlFor="xw365-subject">Subject</label><input id="xw365-subject" required maxLength={180} value={subject} onChange={e => setSubject(e.target.value)} placeholder="Add a subject"/></div>
              <div className="xw365-compose-field xw365-compose-body"><label htmlFor="xw365-body">Message</label><textarea id="xw365-body" required maxLength={20000} rows={12} value={body} onChange={e => setBody(e.target.value)} placeholder="Write your message…"/></div>
              <div className="xw365-compose-actions"><button className="xw365-send-button" disabled={busy || !recipient}>{busy ? 'Sending…' : 'Send'}</button><button type="button" className="xw365-cancel-button" onClick={() => setComposing(false)}>Discard</button></div>
              <p className="xw365-privacy-note">Recipients must be selected from the internal XW365 directory. External email is not supported.</p>
            </form>
          </div> : selected ? <article className="xw365-reading-view"><div className="xw365-reading-heading"><div><span>MESSAGE</span><h2>{selected.subject || '(no subject)'}</h2></div><button type="button" aria-label="Back to message list" onClick={() => setSelected(null)}>×</button></div><div className="xw365-message-meta"><div className="xw365-sender-avatar">{(selected.sender_name || '?').charAt(0).toUpperCase()}</div><div className="xw365-message-meta-details"><strong>{selected.sender_name}</strong><span>{selected.sender_email}</span><span>To: {selected.recipient_name} · {selected.recipient_email}</span>{selected.is_cc && <span>Copied (Cc) recipient</span>}</div><time>{new Date(selected.sent_at).toLocaleString()}</time></div><div className="xw365-message-body">{selected.body}</div></article> : <div className="xw365-no-selection"><span aria-hidden="true">✉</span><h2>Select a message</h2><p>Choose an email from the list to read it here.</p></div>}
        </section>
      </div>
    </div>}
  </main><SiteFooter/></div>
}
