import { FormEvent, useEffect, useState } from 'react'
import { getSession, getMyProfile, signIn, signOut, listXW365Mailbox, markXW365MessageRead, searchXW365Directory, sendXW365Message, type XW365Contact, type XW365Message } from '../lib/supabase'
import { SiteFooter } from '../components/SiteChrome'

export default function XW365Page() {
  const [myAddress, setMyAddress] = useState('')
  const [loginEmail, setLoginEmail] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [signedIn, setSignedIn] = useState(Boolean(getSession()))
  const [accountMenu, setAccountMenu] = useState(false)
  const [myName, setMyName] = useState('')
  const [mailbox, setMailbox] = useState<'inbox' | 'sent'>('inbox')
  const [messages, setMessages] = useState<XW365Message[]>([])
  const [selected, setSelected] = useState<XW365Message | null>(null)
  const [contacts, setContacts] = useState<XW365Contact[]>([])
  const [recipientQuery, setRecipientQuery] = useState('')
  const [recipient, setRecipient] = useState<XW365Contact | null>(null)
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [composing, setComposing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function loadMessages(target = mailbox) {
    setLoading(true)
    try { setMessages(await listXW365Mailbox(target)) }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not load your mailbox.') }
    finally { setLoading(false) }
  }
  useEffect(() => { if (getSession()) { void loadMessages('inbox'); void getMyProfile().then(profile => { if (profile?.id) { setMyAddress(profile.internal_email || `xw${String(profile.id).replace(/-/g, '').slice(0, 12)}@xw365.internal`); setMyName(profile.display_name || 'WYRP Member') } }).catch(() => undefined) } else setLoading(false) }, [])
  async function login(event: FormEvent) { event.preventDefault(); setBusy(true); setError(''); try { await signIn(loginEmail.trim(), loginPassword); setLoginPassword(''); setSignedIn(true); setMailbox('inbox'); await getMyProfile().then(profile => { if (profile?.id) { setMyName(profile.display_name || 'WYRP Member'); setMyAddress(profile.internal_email || `xw${String(profile.id).replace(/-/g, '').slice(0, 12)}@xw365.internal`) } }); await loadMessages('inbox') } catch (e) { setError(e instanceof Error ? e.message : 'Sign-in failed.') } finally { setBusy(false) } }
  async function switchAccount() { setBusy(true); try { await signOut(); setSignedIn(false); setMessages([]); setSelected(null); setMyAddress(''); setMyName(''); setAccountMenu(false); setNotice('Signed out. Sign in with another WYRP account to switch mailboxes.') } catch (e) { setError(e instanceof Error ? e.message : 'Could not sign out.') } finally { setBusy(false) } }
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
      } catch { /* The message remains readable if its receipt cannot be saved. */ }
    }
  }
  async function searchRecipients() {
    setBusy(true); setError('')
    try { setContacts(await searchXW365Directory(recipientQuery.trim())) }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not search the XW365 directory.') }
    finally { setBusy(false) }
  }
  async function submitMessage(event: FormEvent) {
    event.preventDefault()
    if (!recipient) { setError('Choose a recipient from the XW365 directory.'); return }
    setBusy(true); setError(''); setNotice('')
    try {
      await sendXW365Message(recipient.profile_id, subject, body)
      setNotice('Your message has been sent within XW365.')
      setRecipient(null); setRecipientQuery(''); setContacts([]); setSubject(''); setBody(''); setComposing(false)
      await changeMailbox('sent')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not send your message.') }
    finally { setBusy(false) }
  }
  const unread = messages.filter(item => mailbox === 'inbox' && !item.read_at).length

  return <div className="wyrp-page page-enter xw365-page"><main id="main-content" className="wyrp-main">
    <nav className="wyrp-breadcrumb"><a href="/">Home</a> / <a href="/xw">My WYRP</a> / XW365</nav>
    <header className="profile-hero"><p className="wyrp-caption">WEST YORKSHIRE ROLEPLAY · INTERNAL SERVICES</p><h1>XW365</h1><p className="wyrp-lead">Your private internal mailbox. Messages stay inside the WYRP website and can only be sent to registered XW365 addresses.</p></header>
    {!signedIn ? <section className="xw365-login-card"><p className="wyrp-caption">XW365 INTERNAL MAIL</p><h2>Sign in to your mailbox</h2><p>Use your WYRP website account. Your fictional XW365 address is assigned automatically.</p>{error && <p className="wyrp-alert" role="alert">{error}</p>}{notice && <p className="wyrp-alert" role="status">{notice}</p>}<form onSubmit={login} className="xw365-login-form"><label htmlFor="xw365-login-email">WYRP sign-in email</label><input id="xw365-login-email" type="email" autoComplete="username" required value={loginEmail} onChange={e => setLoginEmail(e.target.value)}/><label htmlFor="xw365-login-password">Password</label><input id="xw365-login-password" type="password" autoComplete="current-password" required value={loginPassword} onChange={e => setLoginPassword(e.target.value)}/><button className="wyrp-button" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button></form><p className="text-sm">Need a WYRP account? <a href="/profile">Go to your profile</a>.</p><p className="text-xs text-slate-500">XW365 is fictional and website-only. No external email is sent or received.</p></section> : <>
      {error && <p className="wyrp-alert" role="alert">{error}</p>}
      {notice && <p className="wyrp-alert wyrp-alert--success" role="status">{notice}</p>}
      <section className="wyrp-panel">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="wyrp-caption">YOUR MAILBOX</p><h2 className="text-2xl font-bold">XW365 Mail</h2><p className="text-sm text-slate-600">Fictional address: <strong>{myAddress || 'Loading address…'}</strong></p><p className="text-sm">Signed in as <strong>{myName || 'WYRP Member'}</strong></p></div><div className="flex gap-2"><button className="wyrp-button wyrp-button--secondary" type="button" onClick={() => setAccountMenu(v => !v)}>Account ▾</button><button className="wyrp-button" type="button" onClick={() => { setComposing(true); setSelected(null); setError(''); setNotice(''); setRecipient(null); setContacts([]) }}>import { FormEvent, useEffect, useState } from 'react'
import { getSession, getMyProfile, signIn, signOut, listXW365Mailbox, markXW365MessageRead, searchXW365Directory, sendXW365Message, type XW365Contact, type XW365Message } from '../lib/supabase'
import { SiteFooter } from '../components/SiteChrome'

export default function XW365Page() {
  const [myAddress, setMyAddress] = useState('')
  const [loginEmail, setLoginEmail] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [signedIn, setSignedIn] = useState(Boolean(getSession()))
  const [accountMenu, setAccountMenu] = useState(false)
  const [myName, setMyName] = useState('')
  const [mailbox, setMailbox] = useState<'inbox' | 'sent'>('inbox')
  const [messages, setMessages] = useState<XW365Message[]>([])
  const [selected, setSelected] = useState<XW365Message | null>(null)
  const [contacts, setContacts] = useState<XW365Contact[]>([])
  const [recipientQuery, setRecipientQuery] = useState('')
  const [recipient, setRecipient] = useState<XW365Contact | null>(null)
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [composing, setComposing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function loadMessages(target = mailbox) {
    setLoading(true)
    try { setMessages(await listXW365Mailbox(target)) }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not load your mailbox.') }
    finally { setLoading(false) }
  }
  useEffect(() => { if (getSession()) { void loadMessages('inbox'); void getMyProfile().then(profile => { if (profile?.id) { setMyAddress(profile.internal_email || `xw${String(profile.id).replace(/-/g, '').slice(0, 12)}@xw365.internal`); setMyName(profile.display_name || 'WYRP Member') } }).catch(() => undefined) } else setLoading(false) }, [])
  async function login(event: FormEvent) { event.preventDefault(); setBusy(true); setError(''); try { await signIn(loginEmail.trim(), loginPassword); setLoginPassword(''); setSignedIn(true); setMailbox('inbox'); await getMyProfile().then(profile => { if (profile?.id) { setMyName(profile.display_name || 'WYRP Member'); setMyAddress(profile.internal_email || `xw${String(profile.id).replace(/-/g, '').slice(0, 12)}@xw365.internal`) } }); await loadMessages('inbox') } catch (e) { setError(e instanceof Error ? e.message : 'Sign-in failed.') } finally { setBusy(false) } }
  async function switchAccount() { setBusy(true); try { await signOut(); setSignedIn(false); setMessages([]); setSelected(null); setMyAddress(''); setMyName(''); setAccountMenu(false); setNotice('Signed out. Sign in with another WYRP account to switch mailboxes.') } catch (e) { setError(e instanceof Error ? e.message : 'Could not sign out.') } finally { setBusy(false) } }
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
      } catch { /* The message remains readable if its receipt cannot be saved. */ }
    }
  }
  async function searchRecipients() {
    setBusy(true); setError('')
    try { setContacts(await searchXW365Directory(recipientQuery.trim())) }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not search the XW365 directory.') }
    finally { setBusy(false) }
  }
  async function submitMessage(event: FormEvent) {
    event.preventDefault()
    if (!recipient) { setError('Choose a recipient from the XW365 directory.'); return }
    setBusy(true); setError(''); setNotice('')
    try {
      await sendXW365Message(recipient.profile_id, subject, body)
      setNotice('Your message has been sent within XW365.')
      setRecipient(null); setRecipientQuery(''); setContacts([]); setSubject(''); setBody(''); setComposing(false)
      await changeMailbox('sent')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not send your message.') }
    finally { setBusy(false) }
  }
  const unread = messages.filter(item => mailbox === 'inbox' && !item.read_at).length

  return <div className="wyrp-page page-enter"><main id="main-content" className="wyrp-main">
    <nav className="wyrp-breadcrumb"><a href="/">Home</a> / <a href="/xw">My WYRP</a> / XW365</nav>
    <header className="profile-hero"><p className="wyrp-caption">WEST YORKSHIRE ROLEPLAY · INTERNAL SERVICES</p><h1>XW365</h1><p className="wyrp-lead">Your private internal mailbox. Messages stay inside the WYRP website and can only be sent to registered XW365 addresses.</p></header>
    {!signedIn ? <section className="xw365-login-card"><p className="wyrp-caption">XW365 INTERNAL MAIL</p><h2>Sign in to your mailbox</h2><p>Use your WYRP website account. Your fictional XW365 address is assigned automatically.</p>{error && <p className="wyrp-alert" role="alert">{error}</p>}{notice && <p className="wyrp-alert" role="status">{notice}</p>}<form onSubmit={login} className="xw365-login-form"><label htmlFor="xw365-login-email">WYRP sign-in email</label><input id="xw365-login-email" type="email" autoComplete="username" required value={loginEmail} onChange={e => setLoginEmail(e.target.value)}/><label htmlFor="xw365-login-password">Password</label><input id="xw365-login-password" type="password" autoComplete="current-password" required value={loginPassword} onChange={e => setLoginPassword(e.target.value)}/><button className="wyrp-button" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button></form><p className="text-sm">Need a WYRP account? <a href="/profile">Go to your profile</a>.</p><p className="text-xs text-slate-500">XW365 is fictional and website-only. No external email is sent or received.</p></section> : <>
      {error && <p className="wyrp-alert" role="alert">{error}</p>}
      {notice && <p className="wyrp-alert wyrp-alert--success" role="status">{notice}</p>}
      <section className="wyrp-panel">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="wyrp-caption">YOUR MAILBOX</p><h2 className="text-2xl font-bold">XW365 Mail</h2><p className="text-sm text-slate-600">Fictional address: <strong>{myAddress || 'Loading address…'}</strong></p><p className="text-sm">Signed in as <strong>{myName || 'WYRP Member'}</strong></p></div><div className="flex gap-2"><button className="wyrp-button wyrp-button--secondary" type="button" onClick={() => setAccountMenu(v => !v)}>Account ▾</button><button className="wyrp-button" type="button" onClick={() => { setComposing(true); setSelected(null); setError(''); setNotice(''); setRecipient(null); setContacts([]) }}>Compose message</button></div></div>{accountMenu && <div className="xw365-account-menu"><p><strong>{myName}</strong><br/><span>{myAddress}</span></p><button type="button" disabled={busy} onClick={() => void switchAccount()}>Sign out and switch account</button><a href="/profile">WYRP profile settings</a></div>}
        <div className="wyrp-button-row mt-5"><button type="button" className={mailbox === 'inbox' ? 'wyrp-button' : 'wyrp-button wyrp-button--secondary'} onClick={() => void changeMailbox('inbox')}>Inbox{mailbox === 'inbox' && unread ? ` (${unread} unread)` : ''}</button><button type="button" className={mailbox === 'sent' ? 'wyrp-button' : 'wyrp-button wyrp-button--secondary'} onClick={() => void changeMailbox('sent')}>Sent</button></div>
      </section>
      {composing ? <section className="wyrp-panel"><h2>New internal message</h2><p className="wyrp-hint">Recipients must be selected from the XW365 directory. External email addresses cannot be used.</p>
        <form onSubmit={submitMessage}>
          <div className="wyrp-form-group"><label className="wyrp-label" htmlFor="xw365-recipient">Find recipient by name or XW365 address</label><div className="flex flex-wrap gap-2"><input id="xw365-recipient" className="wyrp-input min-w-0 flex-1" value={recipientQuery} onChange={e => setRecipientQuery(e.target.value)} placeholder="Search the internal directory" /><button type="button" className="wyrp-button wyrp-button--secondary" disabled={busy} onClick={() => void searchRecipients()}>Search</button></div>
            {recipient && <p className="mt-2 text-sm">To: <strong>{recipient.display_name}</strong> · {recipient.internal_email} <button type="button" className="underline" onClick={() => setRecipient(null)}>Change</button></p>}
            {contacts.length > 0 && !recipient && <ul className="mt-2 divide-y border border-slate-200">{contacts.map(contact => <li key={contact.profile_id}><button type="button" className="w-full p-3 text-left hover:bg-slate-50" onClick={() => { setRecipient(contact); setContacts([]) }}><strong className="block">{contact.display_name}</strong><span className="text-sm text-slate-600">{contact.internal_email}</span></button></li>)}</ul>}
          </div>
          <div className="wyrp-form-group"><label className="wyrp-label" htmlFor="xw365-subject">Subject</label><input id="xw365-subject" className="wyrp-input" required maxLength={180} value={subject} onChange={e => setSubject(e.target.value)} /></div>
          <div className="wyrp-form-group"><label className="wyrp-label" htmlFor="xw365-body">Message</label><textarea id="xw365-body" className="wyrp-textarea" required maxLength={20000} rows={9} value={body} onChange={e => setBody(e.target.value)} /></div>
          <div className="wyrp-button-row"><button className="wyrp-button" disabled={busy || !recipient}>{busy ? 'Sending…' : 'Send message'}</button><button type="button" className="wyrp-button wyrp-button--secondary" onClick={() => setComposing(false)}>Cancel</button></div>
        </form>
      </section> : selected ? <section className="wyrp-panel"><button type="button" className="mb-4 underline" onClick={() => setSelected(null)}>← Back to {mailbox}</button><h2 className="text-2xl font-bold">{selected.subject}</h2><dl className="my-4 grid gap-2 text-sm"><div><dt className="inline font-bold">From: </dt><dd className="inline">{selected.sender_name} · {selected.sender_email}</dd></div><div><dt className="inline font-bold">To: </dt><dd className="inline">{selected.recipient_name} · {selected.recipient_email}</dd></div><div><dt className="inline font-bold">Sent: </dt><dd className="inline">{new Date(selected.sent_at).toLocaleString()}</dd></div></dl><div className="whitespace-pre-wrap border-t border-slate-200 pt-5">{selected.body}</div></section> : <section className="wyrp-panel"><h2>{mailbox === 'inbox' ? 'Inbox' : 'Sent messages'}</h2>{loading ? <p>Loading messages…</p> : messages.length ? <ul className="divide-y divide-slate-200">{messages.map(message => <li key={message.id}><button type="button" className="w-full p-4 text-left hover:bg-slate-50" onClick={() => void openMessage(message)}><div className="flex flex-wrap justify-between gap-2"><strong>{mailbox === 'inbox' ? message.sender_name : `To: ${message.recipient_name}`}</strong><span className="text-xs text-slate-500">{new Date(message.sent_at).toLocaleString()}</span></div><span className="mt-1 block text-sm">{message.subject}</span><span className="mt-1 block truncate text-xs text-slate-500">{message.body}</span>{mailbox === 'inbox' && !message.read_at && <span className="mt-2 inline-block text-xs font-bold">Unread</span>}</button></li>)}</ul> : <p className="py-6 text-slate-600">No messages in this folder yet.</p>}</section>}
    </>}
  </main><SiteFooter /></div>
}
