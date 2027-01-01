import { useEffect, useState, type FormEvent } from 'react'
import { AppWindow, FileText, Folder, Mail, NotebookPen, Power, Search, Settings, Wifi, Volume2 } from 'lucide-react'
import XW365Page from './XW365Page'
import FormsDocumentsPage from './FormsDocumentsPage'
import DesktopFileExplorer from './DesktopFileExplorer'
import EPNBApp from './EPNBApp'
import { getMyProfile, getSession, hasXW365DesktopPassword, loginXW365Desktop, setXW365DesktopPassword } from '../lib/supabase'

type AppId = 'xw365' | 'files' | 'forms' | 'epnb' | 'settings'
type DesktopWindow = { id: AppId; title: string; minimized: boolean; maximized: boolean }
const appDetails: Record<AppId,{title:string;description:string}> = {
  xw365: { title:'XW365 Mail', description:'Internal community email' },
  files: { title:'File Explorer', description:'Your WYRPC workspace' },
  forms: { title:'Forms & Documents', description:'Community forms and documents' },
  epnb: { title:'ePNB', description:'Electronic Pocket Notebook' },
  settings: { title:'Settings', description:'Desktop preferences' },
}
export default function DesktopPage({ initialApp }: { initialApp?: AppId }) {
  const [windows,setWindows]=useState<DesktopWindow[]>([])
  const [unlocked,setUnlocked]=useState(false)
  const [authChecking,setAuthChecking]=useState(true)
  const [hasDesktopPassword,setHasDesktopPassword]=useState(false)
  const [internalEmail,setInternalEmail]=useState('')
  const [desktopPassword,setDesktopPassword]=useState('')
  const [confirmPassword,setConfirmPassword]=useState('')
  const [setupMode,setSetupMode]=useState(false)
  const [authBusy,setAuthBusy]=useState(false)
  const [authError,setAuthError]=useState('')
  const [startOpen,setStartOpen]=useState(false)
  const [clock,setClock]=useState(new Date())
  const [selected,setSelected]=useState<AppId|null>(null)
  useEffect(()=>{const timer=window.setInterval(()=>setClock(new Date()),30000);return()=>window.clearInterval(timer)},[])
  useEffect(()=>{let live=true;(async()=>{try{if(getSession()){const [profile,configured]=await Promise.all([getMyProfile(),hasXW365DesktopPassword()]);if(!live)return;setInternalEmail(profile?.internal_email||'');setHasDesktopPassword(configured);setSetupMode(!configured)}}catch{}finally{if(live)setAuthChecking(false)}})();return()=>{live=false}},[])
  useEffect(()=>{if(unlocked&&initialApp)setWindows([{id:initialApp,title:appDetails[initialApp].title,minimized:false,maximized:true}])},[unlocked,initialApp])
  useEffect(()=>{const handler=(event:Event)=>{const id=(event as CustomEvent<AppId>).detail;if(id in appDetails)launch(id)};window.addEventListener('wyrpc-open-desktop-app',handler);return()=>window.removeEventListener('wyrpc-open-desktop-app',handler)},[])
  async function submitDesktopAuth(e:FormEvent){e.preventDefault();setAuthBusy(true);setAuthError('');try{if(setupMode){if(desktopPassword!==confirmPassword)throw new Error('The passwords do not match.');await setXW365DesktopPassword(desktopPassword);setHasDesktopPassword(true);setSetupMode(false);setDesktopPassword('');setConfirmPassword('');setUnlocked(true)}else{const ok=await loginXW365Desktop(internalEmail,desktopPassword);if(!ok)throw new Error('That internal email or desktop password is incorrect. Please try again.');setUnlocked(true);setDesktopPassword('')}}catch(error){setAuthError(error instanceof Error?error.message:'Desktop sign-in failed.')}finally{setAuthBusy(false)}}
  function lockDesktop(){setUnlocked(false);setWindows([]);setStartOpen(false);setDesktopPassword('');setAuthError('')}
  function launch(id:AppId){setWindows(current=>current.some(w=>w.id===id)?current.map(w=>w.id===id?{...w,minimized:false}:w):[...current,{id,title:appDetails[id].title,minimized:false,maximized:true}]);setStartOpen(false);setSelected(null)}
  function close(id:AppId){setWindows(current=>current.filter(w=>w.id!==id))}
  function minimize(id:AppId){setWindows(current=>current.map(w=>w.id===id?{...w,minimized:true}:w))}
  function toggleMax(id:AppId){setWindows(current=>current.map(w=>w.id===id?{...w,maximized:!w.maximized}:w))}
  const active=windows.filter(w=>!w.minimized)[windows.filter(w=>!w.minimized).length-1]
  return <div className="wy-desktop-host">{!unlocked?<div className="wy-desktop-lockscreen"><div className="wy-lockscreen-brand"><span className="wy-lockscreen-mark">W</span><strong>WYRPC Desktop</strong></div><div className="wy-lockscreen-card"><div className="wy-lockscreen-avatar">{(internalEmail||"W").charAt(0).toUpperCase()}</div><span className="wy-lockscreen-eyebrow">SECURE WORKSPACE</span><h1>{authChecking?"Starting your laptop…":setupMode?"Set up your desktop account":"Welcome back"}</h1><p>{setupMode?"Create a password for your internal email account. This password is separate from your main WYRPC website account.":"Sign in with your XW365 internal email and your separate desktop password."}</p>{!authChecking&&<form onSubmit={submitDesktopAuth} className="wy-lockscreen-form"><label htmlFor="wy-internal-email">Internal email</label><input id="wy-internal-email" type="email" autoComplete="username" required value={internalEmail} onChange={e=>setInternalEmail(e.target.value)} placeholder="name@xw365.internal"/><label htmlFor="wy-desktop-password">Desktop password</label><input id="wy-desktop-password" type="password" autoComplete={setupMode?"new-password":"current-password"} minLength={setupMode?10:1} required value={desktopPassword} onChange={e=>setDesktopPassword(e.target.value)} placeholder={setupMode?"At least 10 characters":"Enter your desktop password"}/>{setupMode&&<><label htmlFor="wy-confirm-password">Confirm desktop password</label><input id="wy-confirm-password" type="password" autoComplete="new-password" required value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)}/></>}{authError&&<p className="wy-lockscreen-error" role="alert">{authError}</p>}<button type="submit" disabled={authBusy||!internalEmail.trim()}>{authBusy?(setupMode?"Creating account…":"Signing in…"):(setupMode?"Create desktop account":"Sign in to desktop")}</button></form>}{!authChecking&&getSession()&&!hasDesktopPassword&&<p className="wy-lockscreen-note">Your internal email is issued through your WYRPC profile. Your desktop password is created separately and does not change your main account password.</p>}{!authChecking&&!getSession()&&<p className="wy-lockscreen-note">First-time setup requires you to sign in to your main WYRPC website account first. <a href="/profile">Open your WYRPC profile</a>. Your desktop password will be different.</p>}</div><div className="wy-lockscreen-footer">WYRPC · XW365 · Private community workspace</div></div>:<div className="wy-desktop" onClick={()=>{if(startOpen)setStartOpen(false)}}>
    <div className="wy-desktop-wallpaper" aria-hidden="true"><div className="wy-wallpaper-glow"/><div className="wy-wallpaper-ribbon"/></div>
    <div className="wy-desktop-shortcuts" aria-label="Desktop apps">
      <button className={selected==='xw365'?'wy-desktop-shortcut is-selected':'wy-desktop-shortcut'} onClick={e=>{e.stopPropagation();setSelected('xw365')}} onDoubleClick={e=>{e.stopPropagation();launch('xw365')}}><span className="wy-shortcut-icon wy-shortcut-mail"><Mail/></span><span>XW365 Mail</span></button>
      <button className="wy-desktop-shortcut" onClick={e=>{e.stopPropagation();launch('files')}}><span className="wy-shortcut-icon"><Folder/></span><span>File Explorer</span></button>
      <button className="wy-desktop-shortcut" onClick={e=>{e.stopPropagation();launch('forms')}}><span className="wy-shortcut-icon wy-shortcut-forms"><FileText/></span><span>Forms &amp; Documents</span></button>
      <button className="wy-desktop-shortcut" onClick={e=>{e.stopPropagation();launch('epnb')}}><span className="wy-shortcut-icon wy-shortcut-epnb"><NotebookPen/></span><span>ePNB</span></button>
      <button className="wy-desktop-shortcut" onClick={e=>{e.stopPropagation();launch('settings')}}><span className="wy-shortcut-icon"><Settings/></span><span>Settings</span></button>
      <button className="wy-desktop-shortcut wy-desktop-shortcut--future" disabled><span className="wy-shortcut-icon"><AppWindow/></span><span>More apps soon</span></button>
    </div>
    <div className="wy-desktop-welcome"><span>WYRPC WORKSPACE</span><h1>Your community desktop</h1><p>One place for the tools and apps that support your work in WYRPC.</p><button onClick={e=>{e.stopPropagation();launch('xw365')}}><Mail size={17}/> Open XW365 Mail</button></div>
    {windows.map(win=>!win.minimized&&<section key={win.id} className={'wy-app-window'+(win.maximized?' is-maximized':'')} aria-label={win.title}>
      <header className="wy-app-titlebar"><div className="wy-app-title"><span className="wy-app-title-icon">{win.id==='xw365'?<Mail size={17}/>:win.id==='files'?<Folder size={17}/>:win.id==='forms'?<FileText size={17}/>:win.id==='epnb'?<NotebookPen size={17}/>:<Settings size={17}/>}</span><strong>{win.title}</strong></div><div className="wy-window-controls"><button aria-label="Minimise" onClick={()=>minimize(win.id)}>—</button><button aria-label={win.maximized?'Restore':'Maximise'} onClick={()=>toggleMax(win.id)}>{win.maximized?'▢':'□'}</button><button className="wy-window-close" aria-label="Close" onClick={()=>close(win.id)}>×</button></div></header>
      <div className="wy-app-window-content">{win.id==='xw365'?<XW365Page/>:win.id==='files'?<DesktopFileExplorer/>:win.id==='forms'?<FormsDocumentsPage/>:win.id==='epnb'?<EPNBApp/>:<div className="wy-placeholder-app"><Settings size={42}/><h2>Desktop Settings</h2><p>Desktop preferences will be added here.</p></div>}</div>
    </section>)}
    {startOpen&&<section className="wy-start-menu" onClick={e=>e.stopPropagation()}><div className="wy-start-search"><Search size={17}/><span>Search apps and settings</span></div><div className="wy-start-heading"><strong>Pinned</strong><span>All apps　›</span></div><div className="wy-start-pins"><button onClick={()=>launch('xw365')}><span className="wy-shortcut-icon wy-shortcut-mail"><Mail/></span>XW365</button><button onClick={()=>launch('files')}><span className="wy-shortcut-icon"><Folder/></span>File Explorer</button><button onClick={()=>launch('forms')}><span className="wy-shortcut-icon wy-shortcut-forms"><FileText/></span>Forms</button><button onClick={()=>launch('epnb')}><span className="wy-shortcut-icon wy-shortcut-epnb"><NotebookPen/></span>ePNB</button><button onClick={()=>launch('settings')}><span className="wy-shortcut-icon"><Settings/></span>Settings</button></div><div className="wy-start-footer"><span>WYRPC Desktop</span><button aria-label="Lock desktop" title="Lock desktop" onClick={lockDesktop}><Power size={18}/></button></div></section>}
    <footer className="wy-taskbar" onClick={e=>e.stopPropagation()}><button className={'wy-taskbar-start'+(startOpen?' is-active':'')} aria-label="Start" onClick={()=>setStartOpen(v=>!v)}><span className="wy-windows-mark"><i/><i/><i/><i/></span></button><button className="wy-taskbar-search" onClick={()=>setStartOpen(true)}><Search size={16}/><span>Search</span></button><div className="wy-taskbar-apps">{(['xw365','files','forms','epnb','settings'] as AppId[]).map(id=><button key={id} className={'wy-taskbar-app'+(active?.id===id?' is-active':'')+(windows.some(w=>w.id===id)?' is-running':'')} title={appDetails[id].title} onClick={()=>windows.some(w=>w.id===id&&!w.minimized)?minimize(id):launch(id)}>{id==='xw365'?<Mail/>:id==='files'?<Folder/>:id==='forms'?<FileText/>:id==='epnb'?<NotebookPen/>:<Settings/>}</button>)}</div><div className="wy-taskbar-tray"><Wifi/><Volume2/><div className="wy-taskbar-clock">{clock.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}<small>{clock.toLocaleDateString([], {day:'2-digit',month:'short'})}</small></div></div></footer>
  </div>}</div>
}
